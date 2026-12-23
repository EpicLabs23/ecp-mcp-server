import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { auditLog } from "../audit-log.js";
import { openBrowser } from "./connect-flow.js";
import type { ConnectOutcome } from "./connect-flow.js";
import type { AccountManager } from "./manager.js";
import type { StoredAccount } from "./store.js";

function waitPerCallMs(): number {
  const raw = Number(process.env.ECP_MCP_CONNECT_WAIT_SECONDS ?? "90");
  return Number.isFinite(raw) && raw >= 0 && raw <= 300 ? raw * 1000 : 90_000;
}

/** The name the customer sees on the approval page and in Connected Apps. */
function clientNameOf(server: McpServer): string {
  const name = server.server.getClientVersion()?.name ?? "";
  if (/claude/i.test(name)) return "Claude (ECP tools)";
  return name === "" ? "AI assistant (ECP tools)" : `${name.replace(/[^\w .-]/g, "").slice(0, 40)} (ECP tools)`;
}

const text = (t: string) => ({ content: [{ type: "text" as const, text: t }] });
const failure = (tool: string, err: unknown) => ({
  content: [{ type: "text" as const, text: `Error calling ${tool}: ${err instanceof Error ? err.message : String(err)}` }],
  isError: true,
});

const describe = (a: StoredAccount, active: string | null) => ({
  username: a.username,
  panel: a.panelUrl,
  in_use: a.apiBaseUrl === active,
  connected_at: a.connectedAt,
  ends_if_unused_after: a.refreshExpiresAt,
});

/**
 * Tools for the ECP accounts themselves: connect one (approved in its own
 * panel in the browser), list, switch between them, disconnect. No password
 * or token ever goes through the chat.
 */
export function registerAccountTools(
  server: McpServer,
  accounts: AccountManager,
  opts: { defaultPanel: () => string | null },
): void {
  const audited = async <T>(tool: string, args: Record<string, unknown>, run: () => Promise<T>) => {
    try {
      const result = await run();
      await auditLog({ tool, args, result: "success" });
      return result;
    } catch (err) {
      await auditLog({ tool, args, result: "error", detail: err instanceof Error ? err.message : String(err) });
      return failure(tool, err);
    }
  };

  server.registerTool(
    "ecp_accounts_connect",
    {
      description:
        "Connect an ECP hosting account. Opens that account's ECP panel in the browser, where the customer logs in (if needed) and presses Approve; waits up to 90 seconds. If it's still waiting, call it again after they approve. The new account becomes the one the ECP tools use. Never ask for the ECP password in the chat.",
      inputSchema: {
        panel_url: z
          .string()
          .max(300)
          .optional()
          .describe("The ECP panel address, e.g. https://example.com:2324, example.com, or an access hostname with its port, such as https://cp.example.com:443 (without a port the address means port 2324). Use only an address the customer gave: if connecting fails, ask them for the right one, never try another port or host on your own. Defaults to the address in this server's settings."),
      },
    },
    async ({ panel_url }) =>
      audited("ecp_accounts_connect", { panel_url }, async () => {
        const address = panel_url?.trim() || opts.defaultPanel();
        if (!address) {
          throw new Error("Which ECP panel? Ask the customer for the address they log into ECP at, e.g. https://example.com:2324.");
        }
        const flow = await accounts.startConnect(address, clientNameOf(server));
        let opened = true;
        if (flow.firstShow()) {
          // ECP_MCP_NO_BROWSER=1: only hand back the link (SSH sessions, automated checks).
          opened = process.env.ECP_MCP_NO_BROWSER === "1" ? false : openBrowser(flow.url);
        }
        let outcome: ConnectOutcome | "waiting";
        try {
          outcome = await Promise.race<ConnectOutcome | "waiting">([
            flow.done,
            new Promise<"waiting">((resolve) => setTimeout(() => resolve("waiting"), waitPerCallMs()).unref()),
          ]);
        } catch (err) {
          accounts.endConnect(flow);
          throw err;
        }
        if (outcome !== "waiting") accounts.endConnect(flow);
        if (outcome === "waiting") {
          return text(
            `${opened ? "The ECP approval page is open in the browser." : "Open this page in the browser:"} ${flow.url}\n` +
              "Waiting for the customer to approve. Call ecp_accounts_connect again once they have.",
          );
        }
        if (outcome.status === "denied") return text("The customer chose not to connect this app.");
        if (outcome.status === "expired") return text("The approval page wasn't used in time. Call ecp_accounts_connect to start again.");
        return text(`Connected ECP account ${outcome.username}. The ECP tools now work on it. Call ecp_whoami to see it.`);
      }),
  );

  server.registerTool(
    "ecp_accounts_list",
    {
      description: "List the ECP accounts this server is connected to, and which one the ECP tools are using.",
      inputSchema: {},
    },
    async () =>
      audited("ecp_accounts_list", {}, async () => {
        const { accounts: all, active } = await accounts.list();
        return text(JSON.stringify(all.map((a) => describe(a, active)), null, 2));
      }),
  );

  server.registerTool(
    "ecp_accounts_switch",
    {
      description:
        "Make another connected ECP account the one the ECP tools use, by its username or panel address. Say which account you switched to before changing anything on it.",
      inputSchema: {
        account: z.string().min(1).max(300).describe("Username or panel address of a connected account (see ecp_accounts_list)."),
      },
    },
    async ({ account }) =>
      audited("ecp_accounts_switch", { account }, async () => {
        const a = await accounts.switchTo(account);
        return text(`The ECP tools now work on ${a.username} (${a.panelUrl}).`);
      }),
  );

  server.registerTool(
    "ecp_accounts_disconnect",
    {
      description:
        "Disconnect an ECP account: ends this app's connection in that panel (it leaves the panel's Connected Apps) and forgets it on this computer. Defaults to the account in use.",
      inputSchema: {
        account: z.string().max(300).optional().describe("Username or panel address. Defaults to the account in use."),
      },
    },
    async ({ account }) =>
      audited("ecp_accounts_disconnect", { account }, async () => {
        const target = account?.trim() ? await accounts.find(account) : await accounts.activeAccount();
        if (!target) throw new Error("No ECP account is in use. Say which one to disconnect (see ecp_accounts_list).");
        const told = await accounts.disconnect(target);
        return text(
          told
            ? `Disconnected ${target.username} (${target.panelUrl}).`
            : `Forgot ${target.username} on this computer, but couldn't reach the panel to end the connection. The customer can remove it in ${target.panelUrl} under System › Connected Apps.`,
        );
      }),
  );
}
