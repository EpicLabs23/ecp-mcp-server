import { spawn } from "node:child_process";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { createServer } from "node:http";
import type { Server, ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";

/** How long the approval page may stay open before the attempt is dropped. */
const FLOW_TTL_MS = 5 * 60_000;

export type ConnectOutcome =
  | { status: "connected"; username: string }
  | { status: "denied" }
  | { status: "expired" };

/** Trades the one-time code (with its verifier) for tokens and keeps them. Returns the account's username. */
export type ExchangeCode = (code: string, codeVerifier: string, redirectUri: string) => Promise<string>;

/**
 * One browser approval of this app in an ECP panel. Listens on 127.0.0.1
 * only, opens the panel's /connect page with a PKCE challenge, and waits for
 * the browser to come back with a one-time code. The code is useless without
 * the verifier, which never leaves this process, and it only ever reaches
 * this computer, so a phished link gets an attacker nothing. Nothing about
 * the code or the tokens goes back to the chat.
 */
export class ConnectFlow {
  private server: Server | null;

  private constructor(
    readonly url: string,
    readonly apiBaseUrl: string,
    readonly done: Promise<ConnectOutcome>,
    server: Server,
  ) {
    this.server = server;
  }

  static async start(opts: {
    panelUrl: string;
    apiBaseUrl: string;
    clientName: string;
    exchange: ExchangeCode;
  }): Promise<ConnectFlow> {
    const verifier = randomBytes(32).toString("base64url");
    const challenge = createHash("sha256").update(verifier).digest("base64url");
    const state = randomBytes(24).toString("base64url");

    let settle!: (o: ConnectOutcome) => void;
    let fail!: (e: Error) => void;
    const done = new Promise<ConnectOutcome>((resolve, reject) => {
      settle = resolve;
      fail = reject;
    });
    let finished = false;
    let redirectUri = "";

    const server = createServer((req, res) => {
      const reqUrl = new URL(req.url ?? "/", "http://127.0.0.1");
      if (req.method !== "GET" || reqUrl.pathname !== "/callback" || finished) {
        res.writeHead(404).end();
        return;
      }
      // Without our exact state it isn't our browser coming back: ignore it
      // and keep waiting.
      if (!sameText(reqUrl.searchParams.get("state") ?? "", state)) {
        res.writeHead(400, { "content-type": "text/plain" }).end("This link is not valid.");
        return;
      }
      finished = true;
      const code = reqUrl.searchParams.get("code");
      if (code === null) {
        page(res, "Not connected", "You chose not to connect. You can close this tab.");
        settle({ status: "denied" });
        return;
      }
      opts
        .exchange(code, verifier, redirectUri)
        .then((username) => {
          page(res, "Connected", "Your ECP account is connected. You can close this tab and go back to the chat.");
          settle({ status: "connected", username });
        })
        .catch((err: unknown) => {
          page(res, "Something went wrong", "The account was not connected. Start again from the chat.");
          fail(err instanceof Error ? err : new Error(String(err)));
        });
    });

    await new Promise<void>((resolve, reject) => {
      server.once("error", reject);
      server.listen(0, "127.0.0.1", () => resolve());
    });
    const { port } = server.address() as AddressInfo;
    redirectUri = `http://127.0.0.1:${port}/callback`;

    const timer = setTimeout(() => {
      if (!finished) {
        finished = true;
        settle({ status: "expired" });
      }
    }, FLOW_TTL_MS);
    timer.unref();
    void done
      .finally(() => {
        clearTimeout(timer);
        server.close();
      })
      .catch(() => undefined);

    const connect = new URL("/connect", opts.panelUrl);
    connect.searchParams.set("client_name", opts.clientName);
    connect.searchParams.set("code_challenge", challenge);
    connect.searchParams.set("code_challenge_method", "S256");
    connect.searchParams.set("redirect_uri", redirectUri);
    connect.searchParams.set("state", state);
    return new ConnectFlow(connect.toString(), opts.apiBaseUrl, done, server);
  }

  private shown = false;

  /** True the first time only: the page is opened once, later calls just wait. */
  firstShow(): boolean {
    const first = !this.shown;
    this.shown = true;
    return first;
  }

  cancel(): void {
    this.server?.close();
    this.server = null;
  }
}

function sameText(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

function page(res: ServerResponse, title: string, body: string): void {
  res
    .writeHead(200, {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      "referrer-policy": "no-referrer",
    })
    .end(
      `<!doctype html><meta charset="utf-8"><title>${title}</title>` +
        `<body style="font-family:system-ui,sans-serif;max-width:32rem;margin:4rem auto;padding:0 1rem">` +
        `<h1 style="font-size:1.4rem">${title}</h1><p>${body}</p></body>`,
    );
}

/**
 * Opens `url` in the default browser. The URL is built by this process
 * (never from chat text) and passed as one argument, not through a shell.
 * False when no browser could be started.
 */
export function openBrowser(url: string): boolean {
  const [cmd, args] =
    process.platform === "darwin"
      ? ["open", [url]]
      : process.platform === "win32"
        ? ["rundll32", ["url.dll,FileProtocolHandler", url]]
        : ["xdg-open", [url]];
  try {
    const child = spawn(cmd, args as string[], { detached: true, stdio: "ignore" });
    child.on("error", () => undefined);
    child.unref();
    return true;
  } catch {
    return false;
  }
}
