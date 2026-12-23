# ecp-mcp-server

An [MCP](https://modelcontextprotocol.io) server for [ECP](https://github.com/EpicLabs23) (Epic Control Panel) — manage a hosting account's apps, domains, databases, files, PHP, SSL, and more conversationally through Claude Code, Claude Desktop, or any other MCP-compatible client.

It talks to ECP's own API (the same one ECP's web UI uses) as the hosting account you configure it with — nothing about this project modifies EHM or ECP themselves.

## What it can do

~200 tools across:

- **Apps** — detect an app's stack/runtime/commands, deploy, create from git/upload, pull the latest commits for git apps (and manage their saved git login), manage domains and PHP version, tail logs, custom commands
- **Domains / DNS** — add/remove domains and subdomains, DNS records, claim a domain's DNS zone held by another install (TXT challenge), redirects, port maps
- **Files** — browse, read/write, move/copy/rename/delete, compress/extract
- **Databases** — MySQL, MongoDB, MSSQL, and PostgreSQL: create/delete DBs and users, privileges, browse/edit rows or documents, backups
- **PHP / SSL / System** — available PHP (lsphp) versions, Let's Encrypt/self-signed/uploaded certificates, WAF on/off, disk usage, log cleanup, account settings
- **Supervisor / Crontab** — manage long-running processes and scheduled jobs
- **asdf** — language runtime version management
- **Git integrations** — connect GitHub/GitLab/Bitbucket, browse repos, manage per-app deploy webhooks
- **Managed WordPress** — full install, status/event history, cache mode and purge, security status, XML-RPC toggle, admin password reset, one-time wp-admin login
- **n8n** — one-click install of n8n (workflow automation) on one of the account's domains, owner account setup, update with rollback, restart, uninstall
- **Resource monitoring / notifications** — resource status, current-cycle bandwidth use
- **storage.bd** — backup config and job status
- **cPanel import** — discover and import sites from a cPanel server over SSH
- **Shell** — run a command in the account's container and get its exit code and output, with your approval for every command (see Security notes)

**What it deliberately does *not* do:** start a local file backup or restore. Those need a live browser connection for progress; use ECP's own web UI. It also doesn't hand out n8n's encryption key, which decrypts every credential saved in n8n and would end up in the chat transcript; download it from ECP's n8n page.

## Easiest: the ECP plugin for Claude

For people who just want to run their hosting from chat, without editing config files: install the **ECP plugin**, which bundles this server with step-by-step guides for websites, domains, HTTPS, databases, files and troubleshooting. In Claude Code:

```
/plugin marketplace add EpicLabs23/ecp-mcp-server
/plugin install ecp@epiclabs23
```

It can ask for your ECP panel address. You then connect your account by approving the app in your ECP panel in the browser; no ECP password is given to Claude or saved on your computer. See [`plugin/README.md`](./plugin/README.md).

hosting23.com customers: install the **hosting23** plugin from the same marketplace instead (`/plugin install hosting23@epiclabs23`). It includes these ECP tools for the hosting you buy there, and you sign in on hosting23 in your browser, so no panel password is needed. See [`hosting23-plugin/README.md`](./hosting23-plugin/README.md).

For ChatGPT desktop, build the [Hosting23 plugin](./hosting23-chatgpt/README.md). It bundles the same Hosting23 MCP server and ECP tools.

The rest of this page is for using the server directly with any MCP client.

## Requirements

- Node.js 18+
- An ECP hosting account, on ECP and EHM versions that have Connected Apps (the panel's System › Connected Apps page)
- A browser on the same computer, to approve the connection once per account
- Some tools need a recent ECP: `ecp_shell_exec` and cPanel import need ECP 2.0.3+, DNS claim needs 2.0.4+, and the `ecp_apps_git_*` tools, `ecp_files_upload_limit` and `ecp_resource_bandwidth_usage` need 2.0.5+ (bandwidth also needs EHM 2.0.8+). On an older ECP these tools return a 404 error.
- For `ecp_shell_exec`: an MCP client that supports elicitation (form mode)

## Install

```bash
npx ecp-mcp-server
```

or install globally:

```bash
npm install -g ecp-mcp-server
```

You don't need to do either manually if you're adding it to an MCP client below — the client runs it for you.

## Configure

### Connecting accounts

No username or password is configured. Ask the assistant to connect your account (or call `ecp_accounts_connect` with the panel address): your ECP panel opens in the browser, you log in there if needed and press **Approve**. The server can hold several accounts; the ECP tools work on the one in use.

| Tool | What it does |
|---|---|
| `ecp_accounts_connect` | Opens the panel's approval page and waits for Approve (up to 90 s a call; call again to keep waiting). The new account becomes the one in use. |
| `ecp_accounts_list` | Connected accounts and which one is in use. |
| `ecp_accounts_switch` | Use another connected account, by username or panel address. |
| `ecp_accounts_disconnect` | End the connection in the panel and forget it here. |

What is kept on your computer, per account: a refresh token that works for this app's connection only. It changes on every use, and if an old copy is ever used again ECP ends the connection, so a stolen copy is cut off. It ends when you remove the app in the panel (System › Connected Apps), when the account password changes, or after 90 days unused. Files are in `ECP_MCP_STATE_DIR` (default `~/.config/ecp-mcp-server`, `%APPDATA%\ecp-mcp-server` on Windows), readable only by you. The account in use is per chat window: switching in one window doesn't move another.

### Settings

All optional, through environment variables. See [`.env.sample`](./.env.sample).

| Variable | Description |
|---|---|
| `ECP_URL` | The panel `ecp_accounts_connect` uses when none is named: `yourdomain.com`, `https://yourdomain.com:2324`, `https://yourdomain.com:2324/api`, or an access hostname with its port, `https://cp.yourdomain.com:443` (an address without a port always means 2324). (`ECP_API_BASE_URL` is the older name.) |
| `ECP_MCP_STATE_DIR` | Where connected accounts are kept (see above). |
| `ECP_MCP_NO_BROWSER` | `1` to only return the approval link instead of opening the browser (e.g. over SSH). |
| `ECP_UPLOAD_DIRS` | no | Folders on this computer that `ecp_files_upload` and the `sql_file_path` imports may read from without asking, separated by `:` (`;` on Windows). Your MCP client's own working folders (MCP roots, e.g. Claude Code's project folder) are always allowed. |
| `ECP_TLS_INSECURE` | no | Dev-only escape hatch for a self-signed ECP instance. Never set this for a real account — see the comment in `.env.sample`. |

The ECP plugin passes its options as `CLAUDE_PLUGIN_OPTION_PANEL_URL` and `_UPLOAD_FOLDER` (the names the Claude plugin directory accepts). They take precedence over the `ECP_*` names above.

`ECP_ACCOUNT_USERNAME`, `ECP_ACCOUNT_PASSWORD` and `ECP_REMEMBER` are no longer read (since 0.8.0). If they're still set, the server logs a reminder to delete them.

## Use it

### Claude Code

```bash
claude mcp add ecp-mcp-server \
  --scope user \
  -e ECP_URL=https://yourdomain.com:2324 \
  -- npx ecp-mcp-server
```

Restart Claude Code (MCP servers load at session start), ask it to connect your ECP account and approve in the browser, then just ask — "list my apps," "check disk usage," "show me the last few notifications."

### Claude Desktop

Add to your `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "ecp": {
      "command": "npx",
      "args": ["ecp-mcp-server"],
      "env": {
        "ECP_URL": "https://yourdomain.com:2324"
      }
    }
  }
}
```

### Other MCP clients

This is a standard stdio MCP server (`@modelcontextprotocol/sdk`) — any compliant client can spawn `npx ecp-mcp-server` with the env vars above and use it.

### Inside another MCP server (library)

A hosting provider's own MCP server can mount the same tools. Importing the package starts nothing:

```ts
import { EcpClient, createToolContext, ecpToolInstructions, registerEcpTools } from "ecp-mcp-server";

// Sign in with a one-time code minted by EHM for this account (fetched again whenever the
// session runs out), with your own tokenSource ({ getAccessToken, renewAccessToken }),
// or with { username, password }.
const client = new EcpClient({ baseUrl: "https://example.com:2324/api", getSignInCode });
registerEcpTools(server, {
  getClient: () => client, // called on every tool call, so it can switch accounts
  context: createToolContext(server, "https://example.com:2324"),
});
```

Fetch the code inside your server and pass it straight to `EcpClient`. Never route it through the chat: it signs in as the account for 60 seconds.

## Security notes

Worth understanding before you point this at an account you care about:

- **Scope**: one server instance = one hosting account, authenticated exactly as that account (same permissions, same rate limits as logging into ECP's web UI yourself). It cannot reach any other account.
- **Destructive/security-sensitive actions require `confirm: true`** as an explicit tool argument (dropping a table, deleting a file, granting privileges, etc.) — this makes the intent unambiguous in both your MCP client's approval prompt and the audit log below. Don't run this with your client's "auto-approve all tools" setting on.
- **Local audit log**: every tool call is appended to a local file (`ECP_MCP_AUDIT_LOG_PATH`, defaults to `audit.log` next to the installed package) with secrets redacted — since ECP itself doesn't currently keep a durable record of actions taken this way.
- **Uploads read files from your computer, so they're limited to folders you chose.** `ecp_files_upload` and the `sql_file_path` option of the import tools stream a local file straight to ECP (it never goes through the chat). They read without asking only inside your MCP client's working folders and `ECP_UPLOAD_DIRS`, checked after resolving symlinks. Any other file needs your yes in an elicitation prompt that names the file, and the upload is refused if your client can't show one. This keeps an AI that was steered by text it read from sending something like `~/.ssh` to your hosting account.
- **Credentials** live only in the environment variables you provide and in-process memory — never written to disk beyond what you configure.
- **Shell commands need your approval for each command.** `ecp_shell_exec` runs a command as the account user, with the same reach as ECP's browser terminal. Before anything runs, the server shows you the exact command through an MCP elicitation prompt. Declining runs nothing. The `confirm: true` pattern above isn't enough here, because the AI fills in that argument itself and could be steered by text it reads. If your client can't show elicitation prompts, the tool refuses to run. Commands are non-interactive and are killed after their timeout (max 300s). Every command is recorded in the audit log.

## Development

```bash
git clone https://github.com/EpicLabs23/ecp-mcp-server.git
cd ecp-mcp-server
npm install
cp .env.sample .env   # fill in your own values
npm run build
npm run inspect        # opens the MCP Inspector to test tools manually
```

Releasing the server and the plugin: see [`docs/RELEASE.md`](./docs/RELEASE.md).

## License

MIT

## Privacy

See [PRIVACY.md](PRIVACY.md). In short: the server runs on your computer, talks only to your ECP account, and sends nothing to Epic Labs 23.
