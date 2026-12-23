#!/usr/bin/env node
import "dotenv/config";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { loadSettings, panelUrlFromAddress, panelUrlFromApiBase } from "./config.js";
import { AccountManager } from "./connections/manager.js";
import { AccountStore, defaultStateDir } from "./connections/store.js";
import { registerAccountTools } from "./connections/tools.js";
import { createToolContext, ecpToolInstructions, registerEcpTools } from "./lib.js";
import { createRequire } from "node:module";

// Dev-only escape hatch for a self-signed target (see .env.sample). Process-
// wide and opt-in only - never the default, since it weakens every HTTPS
// request this process makes, not just ones to the configured ECP host.
if ((process.env.ECP_TLS_INSECURE ?? "false").toLowerCase() === "true") {
  process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";
  console.error(
    "[ecp-mcp-server] WARNING: ECP_TLS_INSECURE=true - TLS certificate verification is disabled for this process.",
  );
}

// Same relative path from src/ (tsx) and dist/ (built), and package.json
// always ships in the npm tarball - keeps the handshake version in step with
// the published one.
const { version } = createRequire(import.meta.url)("../package.json") as { version: string };

// Accounts are approved in their own ECP panel in the browser
// (ecp_accounts_connect); no ECP password is kept or read. A bad setting
// doesn't stop the server: in a chat client a server that exits at launch
// just shows up as "failed", which tells a non-technical user nothing.
const settings = loadSettings();
if (settings.problem) console.error(`[ecp-mcp-server] ${settings.problem}`);
if (settings.passwordIgnored) {
  console.error(
    "[ecp-mcp-server] An ECP username/password is set (ECP_ACCOUNT_USERNAME / ECP_ACCOUNT_PASSWORD or the plugin's options). They're no longer used: connect accounts with ecp_accounts_connect, then delete them from your settings.",
  );
}

const accounts = new AccountManager(new AccountStore(defaultStateDir()));

// Where to send the user for what the tools can't do: the panel of the
// account in use. ecp-go serves its browser UI and its API (/api) on 2324 of
// the primary domain, or on 443 of an access hostname.
let panelInUse: string | null = null;
const panelUrl = (): string =>
  panelInUse ??
  (settings.defaultPanel ? panelUrlFromAddress(settings.defaultPanel) : "your ECP panel (port 2324 of your domain)");

const server = new McpServer(
  { name: "ecp-mcp-server", version },
  {
    instructions: `This server manages ECP hosting accounts: apps, domains, databases, files, PHP, SSL, and related settings. It can hold several accounts; the ECP tools work on the one in use (ecp_accounts_list shows them, ecp_accounts_switch changes it). Before changing anything, make sure the account in use is the one the user means.

If no account is connected, call ecp_accounts_connect with the panel address: the customer approves this app in their ECP panel in the browser. Never ask for an ECP password in the chat.

${ecpToolInstructions("the panel of the account in use (ecp_accounts_list shows its address)")}`,
  },
);

registerAccountTools(server, accounts, { defaultPanel: () => settings.defaultPanel });

registerEcpTools(server, {
  getClient: async () => {
    const client = await accounts.activeClient();
    panelInUse = panelUrlFromApiBase(client.apiBaseUrl);
    return client;
  },
  context: createToolContext(server, panelUrl),
});

async function main(): Promise<void> {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error("Fatal error starting ecp-mcp-server:", err);
  process.exit(1);
});
