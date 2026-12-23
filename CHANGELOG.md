# Changelog

## 0.8.1 — 2026-12-23

### Fixed
- The approval page opened on port 2323, which ECP no longer serves. The panel is now the API's own address without `/api`: port 2324 of the primary domain. A 2323 address is still accepted and moved to 2324.

### Added
- Deploy guidance from moving a live Node app from an upload to Git: `ecp_git_webhook_create`/`_update` describe how commands run (built-in `git-pull`, `app-restart`, `app-stop`; only a failed `git-pull` stops the list, so a restart follows a failed build; GitHub shows long deploys as timed out). `ecp_apps_delete` warns that untracked files go with the folder, `ecp_apps_deploy_step` says how to tell install/build finished, `ecp_network_update_port_maps` that it doesn't set the app's domain, and `ecp_git_webhook_deliveries` that `accepted` isn't success.
- Skills: ecp-launch-website gains "Moving an existing app to Git" and `references/git-deploys.md` (webhook recipe, a build-restoring deploy script, troubleshooting); hosting23-deploy-my-app gets the same in short. Both warn that a stale DNS cache can make a working site look broken.
- Plugin versions: `plugin` 0.4.1, `hosting23-plugin` 0.1.1, so installed plugins pick up the skill changes.
- Access hostnames (ECP on 443 of its own name), given with their port or API path: `https://cp.example.com:443` or `https://cp.example.com/api`. An address without a port still always means 2324: what `<host>/api` answers on 443 never picks the endpoint, since on the primary domain that is the customer's website and anyone controlling it could fake ECP's reply. Nothing asks the network which endpoint to use. Library: `panelUrlFromAddress`.

## 0.8.0 — 2026-12-20

Plugin 0.4.0 uses this release. Needs EHM 2.1.2 and an ECP 2.1.2 image on the account.

### Changed (breaking)
- The standalone server no longer signs in with a username and password. Accounts are connected with `ecp_accounts_connect`: the customer approves the app in their own ECP panel in the browser (PKCE, answer to a 127.0.0.1 address), and the server keeps only a per-connection refresh token that rotates on every use (0600 file per account in `ECP_MCP_STATE_DIR`). `ECP_ACCOUNT_USERNAME`, `ECP_ACCOUNT_PASSWORD` and `ECP_REMEMBER` are ignored, with a reminder logged to delete them. Needs ECP and EHM with Connected Apps (T-ECPCONN).
- Plugin: the username and password options are gone; the panel address is optional.

### Changed
- `ecp_system_update` no longer takes `hosting_environment`: an account can choose only the version, the hosting type is changed by the provider in EHM.

### Added
- Several ECP accounts in one server: `ecp_accounts_connect`, `ecp_accounts_list`, `ecp_accounts_switch`, `ecp_accounts_disconnect`. The ECP tools work on the account in use, kept per server process so one chat window can't move another to a different account.
- Library: `EcpClient` takes a `tokenSource` (`getAccessToken`, `renewAccessToken`) as a third way to sign in.
- `ecp_dns_update_record`: change one DNS record in place (ECP's `POST /dns/update-record`). The new value is added before the old one is removed. Needs ecp-go and ehm-api with T-DNSCHK.

## 0.7.1 — 2026-12-04

First npm release of the library entry (0.7.0 was tagged but never published).

### Fixed
- Library: tool arguments are redacted (passwords, keys, file and SQL contents) before any audit sink sees them, including one passed as `audit` to `registerEcpTools`. Before, only the built-in log redacted.

### Changed
- Library: `createToolContext` documents that it trusts the client's folders (MCP roots) for uploads, so it's for servers on the user's own computer; a network-reachable server should pass its own `listRoots` or leave the local-file tools out.

## 0.7.0 — 2026-12-04 (not published)

### Added
- Library use: `import { EcpClient, registerEcpTools, createToolContext, ecpToolInstructions, allEcpTools } from "ecp-mcp-server"` mounts the ECP tools on another MCP server. The package's main entry is now the library (`dist/lib.js`, with type declarations); the `ecp-mcp-server` command still starts the standalone server.
- `EcpClient` can sign in with a one-time code instead of a password (`getSignInCode`), redeemed at ECP's `/auth/sso`. A new code is fetched whenever the session runs out.

### Changed
- The standalone server is built from the library; its tools, instructions and audit log are unchanged.

## Plugin 0.3.2 — 2026-11-30

Plugin-only release (server unchanged).

### Added
- Privacy policy ([PRIVACY.md](PRIVACY.md)), linked from the plugin manifest (`privacyPolicyUrl`) and both READMEs.

## 0.6.1 — 2026-11-30

Plugin 0.3.1 uses this release.

### Changed
- Reads the ECP plugin's options as `CLAUDE_PLUGIN_OPTION_PANEL_URL`, `CLAUDE_PLUGIN_OPTION_USERNAME`, `CLAUDE_PLUGIN_OPTION_PASSWORD` and `CLAUDE_PLUGIN_OPTION_UPLOAD_FOLDER`, the names the Claude plugin directory accepts. They take precedence over `ECP_URL`, `ECP_ACCOUNT_USERNAME`, `ECP_ACCOUNT_PASSWORD` and `ECP_UPLOAD_DIRS`, which keep working for `.env` and hand-written configs. When the plugin starts the server it gets the 30-day session by default (the plugin can no longer pass `ECP_REMEMBER=true`); an explicit `ECP_REMEMBER` still wins.
- Plugin: passes its options under those names and needs `ecp-mcp-server@^0.6.1`.

## 0.6.0 — 2026-11-30

Plugin 0.3.0 uses this release.

### Added
- n8n tools for ECP's one-click n8n installer: `ecp_n8n_status`, `ecp_n8n_install`, `ecp_n8n_activate`, `ecp_n8n_create_owner`, `ecp_n8n_update`, `ecp_n8n_rollback`, `ecp_n8n_restart`, `ecp_n8n_uninstall`. Install and update run in the background; the domain is connected only after the owner account is created. There's no tool for the encryption key, which stays on ECP's n8n page. n8n's Code node runs JavaScript only. Needs the ECP and EHM releases with the n8n installer; on older ECP these tools answer with an error.
- Plugin: the launch-website skill walks through installing n8n.

## 0.5.1 — 2026-11-26

### Fixed
- `ecp_files_upload` / `sql_file_path` only open regular files. A named pipe or device path is refused before it's opened, so it can't hang the tool call or trigger a device's side effects, including for files outside the allowed folders that weren't approved.

## 0.5.0 — 2026-11-26

Plugin 0.2.0 uses this release.

### Added
- `ecp_files_upload`: upload a file from this computer to the account, text or binary, any size up to `ecp_files_upload_limit`. It's streamed from disk to ECP's own upload route, so it never passes through the chat and isn't held in memory. Files outside the client's working folders and the new `ECP_UPLOAD_DIRS` need the user's approval in a prompt.
- `ecp_mysql_import_database` / `ecp_postgres_import_database` take `sql_file_path`, a .sql file on this computer, as well as `sql_content`. Pass one of the two.

### Fixed
- Uploading anything bigger than what fits in a chat message. The only way to put a file on the account was `ecp_files_write`, which sends the content through the chat as text (and ECP caps it at 32 MB), so big and binary files couldn't be uploaded at all.

## 0.4.0 — 2026-11-21

Ships with the ECP plugin for Claude (`plugin/`), which bundles this server.

### Added
- `ECP_URL`: your ECP address in any form people actually have it - `example.com`, the panel address `https://example.com:2323`, or the API URL. `ECP_API_BASE_URL` still works.
- `ecp_asdf_recommend`: picks a runtime version for an app that doesn't pin one exactly (newest LTS within its declared constraints).
- `ecp_files_compress` takes an optional `format` (zip, tar, tar.gz, tar.bz2, tar.xz). Older ECP ignores it and makes a zip.
- `ecp_files_change_permission` takes `recursive`. `false` changes only the folder itself, not its contents. Omitting it keeps the old behaviour (the folder and everything inside). Needs the ECP release after 2.0.6; older ECP ignores `false`.

### Changed
- Missing or invalid settings no longer stop the server at launch. It starts, and every tool replies with what's missing and where to set it, so the chat app shows a useful message instead of a failed server.
- Login errors say what went wrong in plain words: wrong username/password, or the ECP address can't be reached (with the cause).
- `ecp_system_update` is described as what it actually does: apply an ECP update by rebuilding the account's container (sites restart; files and databases kept). It never changed a password. `ecp_password` is now optional, as ECP doesn't use it.

## 0.3.0 — 2026-10-26

Matches ECP 2.0.5 / EHM 2.0.8.

### Added
- `ecp_resource_bandwidth_usage`: the account's bandwidth use for the current billing cycle and recent cycles. Needs ECP 2.0.5+ on EHM 2.0.8+.
- `ecp_files_upload_limit`: the largest upload ECP accepts (also the size cap for SQL imports). Needs ECP 2.0.5+.

### Changed
- `ecp_domains_add_domain` no longer takes `dns_server` (ECP dropped it).
- `ecp_domains_list_additional` says it includes subdomains, which it always did.
- `ecp_files_write` notes ECP 2.0.5's 32 MB cap on non-upload requests.
- The `ecp_apps_git_*` tools need ECP 2.0.5+ (was "the release after 2.0.4").

## 0.2.0 — 2026-10-22

### Added
- `ecp_shell_exec`: runs a shell command in the account's container and returns its exit code and stdout/stderr. You approve every command through an MCP elicitation prompt, and the tool refuses to run on clients without elicitation support. Needs ECP 2.0.3+.
- Git tools for apps created from git: `ecp_apps_git_info`, `ecp_apps_git_pull` (`discard_local_changes` also needs `confirm: true`), `ecp_apps_git_save_credential` and `ecp_apps_git_delete_credential`. Need the ECP release after 2.0.4.
- DNS zone claim tools: `ecp_dns_claim_status`, `ecp_dns_claim_request` and `ecp_dns_claim_verify`. Need ECP 2.0.4+.
- cPanel import: `ecp_cpanel_discover`, `ecp_cpanel_import_start` and `ecp_cpanel_import_status`.
- Managed WordPress tools, `ecp_apps_detect`, SSL certificate upload, WAF toggle, lsphp versions and log cleanup.

### Changed
- `ecp_apps_deploy_step`: the app's process now gets its `.env` as its environment. Pass `start_command` with `restart` to pick up `.env` changes.
- `ecp_apps_deploy_step` `configure` needs `asdf_key`. `ecp_ssl_request_lets_encrypt` sends `certificate_name`.
- storage.bd config tools describe the credentials as Space ID / access key.
- The server reports its version from package.json.

### Removed
- `ecp_nginx_*` and the PHP-FPM tools. Their ECP endpoints no longer exist.

## 0.1.0 — 2026-09-10

First public release.
