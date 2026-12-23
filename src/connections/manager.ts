import { EcpClient } from "../ecp-client.js";
import type { EcpTokenSource } from "../ecp-client.js";
import { normalizeApiBaseUrl, panelUrlFromApiBase, resolveApiBaseUrl } from "../config.js";
import { ConnectFlow } from "./connect-flow.js";
import type { AccountStore, StoredAccount } from "./store.js";

/** Refresh this long before the access token runs out. */
const REFRESH_EARLY_MS = 60_000;

const CONNECT_HINT = "Call ecp_accounts_connect to approve this app in the panel again.";

/** The account's connection is gone (removed in the panel, password changed, unused too long, or a copy was misused). */
export class ConnectionEndedError extends Error {}

interface TokenResponse {
  access_token: string;
  refresh_token: string;
  connection_id: string;
  expires_in: number;
  refresh_expires_at: string;
}

function isTokenResponse(d: unknown): d is TokenResponse {
  const t = d as Partial<TokenResponse> | null;
  return (
    !!t &&
    typeof t.access_token === "string" &&
    typeof t.refresh_token === "string" &&
    typeof t.connection_id === "string" &&
    typeof t.expires_in === "number" &&
    typeof t.refresh_expires_at === "string"
  );
}

function usernameFromJwt(token: string): string {
  try {
    const payload = JSON.parse(Buffer.from(token.split(".")[1] ?? "", "base64url").toString("utf8")) as {
      username?: unknown;
    };
    if (typeof payload.username === "string" && payload.username) return payload.username;
  } catch {
    // fall through
  }
  throw new Error("ECP sent a token without an account name.");
}

async function postJson(url: string, body: unknown): Promise<Response> {
  try {
    return await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch (err) {
    const cause = (err as { cause?: { code?: string; message?: string } }).cause;
    throw new Error(`Couldn't reach ECP at ${url} (${cause?.code ?? cause?.message ?? (err as Error).message}).`);
  }
}

const label = (a: StoredAccount): string => `${a.username} (${a.panelUrl})`;

/**
 * One connected account's tokens. Refreshes when needed; the refresh token
 * rotates every time, so the new pair is saved BEFORE it's used. If it were
 * lost, the next refresh would present the old one, which ECP treats as a
 * stolen copy and ends the connection.
 */
class ConnectedAccount implements EcpTokenSource {
  private refreshing: Promise<StoredAccount> | null = null;

  constructor(
    private readonly store: AccountStore,
    public account: StoredAccount,
    private readonly onEnded: (apiBaseUrl: string) => void,
  ) {}

  async getAccessToken(): Promise<string> {
    if (Date.now() < this.account.accessExpiresAt - REFRESH_EARLY_MS) return this.account.accessToken;
    return (await this.refresh(this.account.accessToken)).accessToken;
  }

  async renewAccessToken(): Promise<string> {
    return (await this.refresh(this.account.accessToken)).accessToken;
  }

  /** One refresh at a time: two at once would present the same refresh token twice. */
  private refresh(refused: string): Promise<StoredAccount> {
    this.refreshing ??= this.doRefresh(refused).finally(() => {
      this.refreshing = null;
    });
    return this.refreshing;
  }

  private async doRefresh(refused: string): Promise<StoredAccount> {
    // Another chat window may have refreshed this account since we last read
    // it: its newest tokens are on disk, and ours are now old.
    const onDisk = await this.store.load(this.account.apiBaseUrl);
    if (!onDisk || onDisk.connectionId !== this.account.connectionId) {
      if (onDisk) {
        this.account = onDisk; // reconnected from another window
        return onDisk;
      }
      this.onEnded(this.account.apiBaseUrl);
      throw new ConnectionEndedError(`${label(this.account)} was disconnected. ${CONNECT_HINT}`);
    }
    this.account = onDisk;
    if (onDisk.accessToken !== refused && Date.now() < onDisk.accessExpiresAt - REFRESH_EARLY_MS) return onDisk;

    const res = await postJson(`${onDisk.apiBaseUrl}/auth/connections/refresh`, {
      refresh_token: onDisk.refreshToken,
    });
    if (res.status === 400 || res.status === 401 || res.status === 403) {
      await this.store.remove(onDisk.apiBaseUrl);
      this.onEnded(onDisk.apiBaseUrl);
      throw new ConnectionEndedError(
        `The connection to ${label(onDisk)} has ended: it was removed in the panel, the account's password changed, or it wasn't used for 90 days. ${CONNECT_HINT}`,
      );
    }
    const data = await res.json().catch(() => null);
    if (!res.ok || !isTokenResponse(data)) {
      throw new Error(`ECP couldn't renew the sign-in for ${label(onDisk)} (${res.status}). Try again shortly.`);
    }
    const next: StoredAccount = {
      ...onDisk,
      accessToken: data.access_token,
      accessExpiresAt: Date.now() + data.expires_in * 1000,
      refreshToken: data.refresh_token,
      refreshExpiresAt: data.refresh_expires_at,
    };
    await this.store.save(next);
    this.account = next;
    return next;
  }
}

/**
 * The ECP accounts this server is connected to, and which one the tools use.
 * The account in use is kept per server process: switching in one chat
 * window doesn't move another window to a different account in the middle of
 * its work. It's also written to disk as the default for the next start.
 */
export class AccountManager {
  private readonly open = new Map<string, { conn: ConnectedAccount; client: EcpClient }>();
  private active: string | null | undefined;
  private flow: ConnectFlow | null = null;

  constructor(private readonly store: AccountStore) {}

  /** The client for the account in use. Throws with what to do when there isn't one. */
  async activeClient(): Promise<EcpClient> {
    const active = await this.activeAccount();
    if (!active) {
      const all = await this.store.list();
      throw new Error(
        all.length === 0
          ? "No ECP account is connected yet. Call ecp_accounts_connect with the panel address; the customer approves it in their browser, with no password given here."
          : `No ECP account is selected. Connected: ${all.map(label).join(", ")}. Call ecp_accounts_switch to pick one.`,
      );
    }
    return this.clientFor(active);
  }

  /** The account in use, or null. */
  async activeAccount(): Promise<StoredAccount | null> {
    if (this.active === undefined) {
      this.active = await this.store.getActive();
      if (this.active === null) {
        const all = await this.store.list();
        if (all.length === 1) this.active = all[0].apiBaseUrl;
      }
    }
    if (this.active === null) return null;
    const account = this.open.get(this.active)?.conn.account ?? (await this.store.load(this.active));
    if (!account) this.active = null;
    return account;
  }

  async list(): Promise<{ accounts: StoredAccount[]; active: string | null }> {
    const active = await this.activeAccount();
    return { accounts: await this.store.list(), active: active?.apiBaseUrl ?? null };
  }

  /** Finds a connected account by username or panel address. */
  async find(query: string): Promise<StoredAccount> {
    const all = await this.store.list();
    let byAddress: string | null = null;
    try {
      byAddress = normalizeApiBaseUrl(query);
    } catch {
      // not an address
    }
    const q = query.trim().toLowerCase();
    const hits = all.filter((a) => a.apiBaseUrl === byAddress || a.username.toLowerCase() === q);
    if (hits.length === 1) return hits[0];
    if (hits.length > 1) {
      throw new Error(`More than one connected account matches "${query}": ${hits.map(label).join(", ")}. Give the panel address.`);
    }
    throw new Error(
      all.length === 0
        ? "No ECP account is connected yet. Call ecp_accounts_connect."
        : `No connected account matches "${query}". Connected: ${all.map(label).join(", ")}.`,
    );
  }

  async switchTo(query: string): Promise<StoredAccount> {
    const account = await this.find(query);
    this.active = account.apiBaseUrl;
    await this.store.setActive(account.apiBaseUrl);
    return account;
  }

  /**
   * Ends the connection in ECP (it disappears from the panel's Connected
   * Apps) and forgets it here. Returns false if ECP couldn't be told; the
   * local copy is forgotten anyway, and the customer can remove it in the panel.
   */
  async disconnect(account: StoredAccount): Promise<boolean> {
    let told = false;
    try {
      const token = await this.tokenSourceFor(account).getAccessToken();
      const res = await fetch(`${account.apiBaseUrl}/auth/connections/${encodeURIComponent(account.connectionId)}`, {
        method: "DELETE",
        headers: { authorization: `Bearer ${token}` },
      });
      told = res.ok || res.status === 401 || res.status === 404;
    } catch (err) {
      told = err instanceof ConnectionEndedError;
    }
    await this.store.remove(account.apiBaseUrl);
    this.forget(account.apiBaseUrl);
    return told;
  }

  /**
   * Starts (or picks up) the browser approval for a panel. Only one at a
   * time: starting another drops the one waiting. A finished one is kept
   * until endConnect, so the call after the customer approves gets the result.
   */
  async startConnect(address: string, clientName: string): Promise<ConnectFlow> {
    const apiBaseUrl = await resolveApiBaseUrl(address);
    if (this.flow && this.flow.apiBaseUrl === apiBaseUrl) return this.flow;
    this.flow?.cancel();
    this.flow = null;
    const panelUrl = panelUrlFromApiBase(apiBaseUrl);
    const flow = await ConnectFlow.start({
      panelUrl,
      apiBaseUrl,
      clientName,
      exchange: (code, codeVerifier, redirectUri) =>
        this.exchange(apiBaseUrl, panelUrl, code, codeVerifier, redirectUri),
    });
    this.flow = flow;
    void flow.done.catch(() => undefined);
    return flow;
  }

  /** The result of `flow` was given to the chat: the next connect starts afresh. */
  endConnect(flow: ConnectFlow): void {
    flow.cancel();
    if (this.flow === flow) this.flow = null;
  }

  private async exchange(
    apiBaseUrl: string,
    panelUrl: string,
    code: string,
    codeVerifier: string,
    redirectUri: string,
  ): Promise<string> {
    const res = await postJson(`${apiBaseUrl}/auth/connections/token`, {
      code,
      code_verifier: codeVerifier,
      redirect_uri: redirectUri,
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !isTokenResponse(data)) {
      throw new Error(`ECP didn't accept the approval (${res.status}). Start again.`);
    }
    const previous = await this.store.load(apiBaseUrl);
    const account: StoredAccount = {
      apiBaseUrl,
      panelUrl,
      username: usernameFromJwt(data.access_token),
      connectionId: data.connection_id,
      accessToken: data.access_token,
      accessExpiresAt: Date.now() + data.expires_in * 1000,
      refreshToken: data.refresh_token,
      refreshExpiresAt: data.refresh_expires_at,
      connectedAt: new Date().toISOString(),
    };
    await this.store.save(account);
    this.forget(apiBaseUrl);
    this.active = apiBaseUrl;
    await this.store.setActive(apiBaseUrl);
    // Connected again to a panel it already had: end the old connection so
    // it doesn't linger in the panel's Connected Apps.
    if (previous && previous.connectionId !== account.connectionId) {
      await this.revokeQuietly(previous);
    }
    return account.username;
  }

  private async revokeQuietly(old: StoredAccount): Promise<void> {
    try {
      let token = old.accessToken;
      if (Date.now() >= old.accessExpiresAt - REFRESH_EARLY_MS) {
        // Renew once just to remove it; the new tokens aren't kept.
        const res = await postJson(`${old.apiBaseUrl}/auth/connections/refresh`, { refresh_token: old.refreshToken });
        const data = await res.json().catch(() => null);
        if (!res.ok || !isTokenResponse(data)) return;
        token = data.access_token;
      }
      await fetch(`${old.apiBaseUrl}/auth/connections/${encodeURIComponent(old.connectionId)}`, {
        method: "DELETE",
        headers: { authorization: `Bearer ${token}` },
      });
    } catch {
      // best effort
    }
  }

  private tokenSourceFor(account: StoredAccount): ConnectedAccount {
    return this.open.get(account.apiBaseUrl)?.conn ?? this.openAccount(account).conn;
  }

  private async clientFor(account: StoredAccount): Promise<EcpClient> {
    return (this.open.get(account.apiBaseUrl) ?? this.openAccount(account)).client;
  }

  private openAccount(account: StoredAccount): { conn: ConnectedAccount; client: EcpClient } {
    const conn = new ConnectedAccount(this.store, account, (apiBaseUrl) => this.forget(apiBaseUrl));
    const entry = { conn, client: new EcpClient({ baseUrl: account.apiBaseUrl, tokenSource: conn }) };
    this.open.set(account.apiBaseUrl, entry);
    return entry;
  }

  private forget(apiBaseUrl: string): void {
    this.open.delete(apiBaseUrl);
    if (this.active === apiBaseUrl) this.active = null;
  }
}
