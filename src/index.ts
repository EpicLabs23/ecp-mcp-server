#!/usr/bin/env node
import "dotenv/config";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { EcpClient } from "./ecp-client.js";
import { loadConfig, panelUrlFromApiBase } from "./config.js";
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

// A missing or bad setting doesn't stop the server: it still starts, and every
// tool answers with what's wrong. In a chat client a server that exits at
// launch just shows up as "failed", which tells a non-technical user nothing.
const configResult = loadConfig();
const client = configResult.ok
  ? new EcpClient({
      baseUrl: configResult.config.apiBaseUrl,
      username: configResult.config.username,
      password: configResult.config.password,
      remember: configResult.config.remember,
    })
  : null;
const setupProblem = configResult.ok
  ? null
  : `${configResult.problem} Add the missing details in this MCP server's settings (in the ECP plugin: its options; otherwise the ECP_URL, ECP_ACCOUNT_USERNAME and ECP_ACCOUNT_PASSWORD environment variables), then restart the chat app.`;
if (setupProblem) console.error(`[ecp-mcp-server] ${setupProblem}`);

// ecp-go serves its browser UI on port 2323 and its API (what this server
// talks to) on 2324, same host - derived here so the "go do this in ecp-ui"
// guidance below points at a real, clickable URL instead of a vague
// pointer.
const apiBaseUrl = configResult.ok ? configResult.config.apiBaseUrl : configResult.apiBaseUrl;
const ecpUiUrl = apiBaseUrl ? panelUrlFromApiBase(apiBaseUrl) : "your ECP panel (port 2323 of your domain)";

const server = new McpServer(
  { name: "ecp-mcp-server", version },
  {
    instructions: `This server manages one ECP hosting account's apps, domains, databases, files, PHP, SSL, and related settings.

${ecpToolInstructions(ecpUiUrl)}`,
  },
);

registerEcpTools(server, {
  getClient: () => {
    if (!client) throw new Error(setupProblem ?? "ECP isn't set up yet.");
    return client;
  },
  context: createToolContext(server, ecpUiUrl),
});

async function main(): Promise<void> {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error("Fatal error starting ecp-mcp-server:", err);
  process.exit(1);
});
