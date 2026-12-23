import { createHash, randomBytes } from "node:crypto";
import { chmod, mkdir, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";

/**
 * What this computer keeps for one connected ECP account. Never a password:
 * the customer approved this app in their own panel, and what's kept is a
 * refresh token that works for this one connection only, rotates on every
 * use, and is cut off if an old copy is ever used again. See ehm-api
 * docs/ACCOUNT_CONNECTIONS.md.
 */
export interface StoredAccount {
  /** ecp-go's API base, e.g. https://example.com:2324/api. One panel = one account. */
  apiBaseUrl: string;
  /** Where the customer opens the panel, e.g. https://example.com:2324. */
  panelUrl: string;
  username: string;
  connectionId: string;
  accessToken: string;
  /** ms since epoch */
  accessExpiresAt: number;
  /** Rotates on every refresh. Losing the newest one means approving again. */
  refreshToken: string;
  /** ISO time the connection ends if it isn't used (pushed ahead on every refresh). */
  refreshExpiresAt: string;
  /** ISO time it was approved. */
  connectedAt: string;
}

const isText = (v: unknown): v is string => typeof v === "string" && v !== "";

function parseAccount(text: string): StoredAccount | null {
  try {
    const d = JSON.parse(text) as Partial<StoredAccount>;
    if (
      isText(d.apiBaseUrl) &&
      isText(d.panelUrl) &&
      isText(d.username) &&
      isText(d.connectionId) &&
      isText(d.accessToken) &&
      typeof d.accessExpiresAt === "number" &&
      isText(d.refreshToken) &&
      isText(d.refreshExpiresAt) &&
      isText(d.connectedAt)
    ) {
      return d as StoredAccount;
    }
  } catch {
    // fall through
  }
  return null;
}

/**
 * Where connected accounts live: ECP_MCP_STATE_DIR, else the user's config
 * folder (%APPDATA% on Windows, $XDG_CONFIG_HOME or ~/.config elsewhere).
 */
export function defaultStateDir(env: NodeJS.ProcessEnv = process.env): string {
  const set = env.ECP_MCP_STATE_DIR?.trim();
  if (set) return set;
  if (process.platform === "win32" && env.APPDATA) return join(env.APPDATA, "ecp-mcp-server");
  return join(env.XDG_CONFIG_HOME?.trim() || join(homedir(), ".config"), "ecp-mcp-server");
}

/**
 * One JSON file per account (keyed by its API address), readable only by
 * this user (0600 in a 0700 folder), plus active.json naming the account the
 * tools use. One file per account, so two chat windows refreshing different
 * accounts never overwrite each other's newest refresh token. Each write goes
 * to a temporary file that is renamed over the old one, so a crash never
 * leaves half a token.
 */
export class AccountStore {
  constructor(readonly dir: string) {}

  private fileFor(apiBaseUrl: string): string {
    const key = createHash("sha256").update(apiBaseUrl).digest("hex").slice(0, 16);
    return join(this.dir, `account-${key}.json`);
  }

  async load(apiBaseUrl: string): Promise<StoredAccount | null> {
    let text: string;
    try {
      text = await readFile(this.fileFor(apiBaseUrl), "utf8");
    } catch {
      return null;
    }
    const account = parseAccount(text);
    return account && account.apiBaseUrl === apiBaseUrl ? account : null;
  }

  async list(): Promise<StoredAccount[]> {
    let names: string[];
    try {
      names = await readdir(this.dir);
    } catch {
      return [];
    }
    const out: StoredAccount[] = [];
    for (const name of names.filter((n) => /^account-[0-9a-f]{16}\.json$/.test(n)).sort()) {
      const account = parseAccount(await readFile(join(this.dir, name), "utf8").catch(() => ""));
      if (account && join(this.dir, name) === this.fileFor(account.apiBaseUrl)) out.push(account);
    }
    return out;
  }

  async save(account: StoredAccount): Promise<void> {
    await this.write(this.fileFor(account.apiBaseUrl), account);
  }

  async remove(apiBaseUrl: string): Promise<void> {
    await rm(this.fileFor(apiBaseUrl), { force: true });
    if ((await this.getActive()) === apiBaseUrl) await this.setActive(null);
  }

  async getActive(): Promise<string | null> {
    try {
      const d = JSON.parse(await readFile(join(this.dir, "active.json"), "utf8")) as { apiBaseUrl?: unknown };
      return isText(d.apiBaseUrl) ? d.apiBaseUrl : null;
    } catch {
      return null;
    }
  }

  async setActive(apiBaseUrl: string | null): Promise<void> {
    const file = join(this.dir, "active.json");
    if (apiBaseUrl === null) {
      await rm(file, { force: true });
      return;
    }
    await this.write(file, { apiBaseUrl });
  }

  private async write(file: string, data: unknown): Promise<void> {
    await mkdir(this.dir, { recursive: true, mode: 0o700 });
    await chmod(this.dir, 0o700).catch(() => undefined);
    const tmp = `${file}.${randomBytes(6).toString("hex")}.tmp`;
    await writeFile(tmp, JSON.stringify(data, null, 2), { mode: 0o600 });
    await rename(tmp, file);
  }
}
