---
name: hosting23-deploy-my-app
description: Puts a website or app on a hosting23 hosting service the customer already has, and manages it afterwards through that hosting's control panel (ECP). Use when the user says things like "deploy my app", "put my site online", "install WordPress", "host my GitHub repo", "upload my website", "set up a Node, Python, PHP or Laravel app", "move my site from cPanel", "install n8n", "add HTTPS", "create a database" or "back up my site".
---

# Deploy onto hosting23 hosting

Read **hosting23-assistant** first if it isn't loaded.

## 1. Open the right hosting

1. `hosting23_list_services` and pick the hosting service they mean. With more than one, ask by its domain ("your shop site or your blog?"), not by ID.
2. `hosting23_get_service`: it must be active and have its main domain set. If the domain is missing or not pointed yet, do **hosting23-get-online** step 6 first.
3. `hosting23_use_hosting` with that service. A box asks the customer to allow it. After that, every `ecp_*` tool works on that one hosting's control panel. Nobody types a panel password.
   - On an account with two-factor sign-in on, this is refused by design: the customer opens the control panel from the hosting23 website instead. Tell them where.
   - Picking another service later switches the panel. `hosting23_stop_using_hosting` closes it.
4. Call `ecp_whoami` to confirm you're on the expected account and domain.

## 2. What are they putting online?

Ask at most one question if it's unclear:
- **"Just a website, blog or shop"**, no code of their own: **WordPress** (section 3). This is the right default for non-technical customers.
- **They have code** (a GitHub link, a zip, "my developer gave me..."): **app from code** (section 4).
- **A site on another host with cPanel**: `ecp_cpanel_discover`, then `ecp_cpanel_import_start` (their OK first), then follow `ecp_cpanel_import_status`.
- **n8n** (workflow automation): start with `ecp_n8n_status` and follow the tool descriptions in order (install, activate, create owner, HTTPS, restart).

Then pick the web address: `ecp_domains_list_all`. A new subdomain such as `shop.mybrand.com`: `ecp_domains_add_subdomain`.

## 3. WordPress

1. Ask only for the site title and admin email. Choose the rest yourself: an admin username that isn't "admin", strong random passwords (20+ characters, no quotes, `$`, backticks or spaces), short lowercase app, folder and database names from the domain.
2. `ecp_managed_wordpress_install`, then follow `ecp_managed_wordpress_status` and `ecp_managed_wordpress_events` until ready or a step fails. If one fails, explain it simply and fix the cause (often: domain not pointed yet, or disk full).
3. Turn on HTTPS (section 6).
4. Tell them the address, the admin username, and the password **once**. Offer a one-click login with `ecp_managed_wordpress_sso_login` (the link works once and expires in about a minute). Suggest a password manager.

## 4. App from code

1. **Get the code there.** From Git: `ecp_git_list_connections`; if connected, `ecp_git_list_repos` and `ecp_apps_create_from_git` with `provider` and `repo_full_name`. Not connected and private: give them the link from `ecp_git_authorize_url` to approve in the browser. Public: `repo_url` alone. From their computer: zip the folder, `ecp_files_upload` the zip into `apps/<folder>`, `ecp_files_extract` it, then `ecp_apps_create_from_upload`.
2. **What it is:** `ecp_apps_detect` gives stack, runtime, web root, database needs, and install, build and start commands.
3. **Runtime:** no exact version given means the latest LTS that fits; use `ecp_asdf_recommend`, install with `ecp_asdf_install` if missing (takes minutes), then `ecp_apps_deploy_step` action `configure`.
4. **Database** if needed: create one with the `ecp_mysql_*` or `ecp_postgres_*` tools, get host and port from `ecp_db_connection_info`, and write the app's settings file with `ecp_files_write` after showing them what goes in it.
5. **Install, build, start:** `ecp_apps_deploy_step` with `install`, `build` (if any), then `start`. Check `ecp_apps_tail_logs` between steps.
6. **Connect the address:** static site `ecp_apps_update_static_domain`; PHP `ecp_apps_update_domain`; a program listening on a port `ecp_apps_update_domain` then `ecp_network_update_port_maps`.
7. Turn on HTTPS (section 6), open the address and check it loads. If not, **hosting23-fix-a-problem**.
8. Offer automatic deploys on every push (`ecp_git_webhook_create`), after explaining what it will run and getting a yes.

## 5. Safety on the panel

- Explain before anything that can't be undone or can take the site offline: deleting, overwriting a file, dropping or emptying a database, restoring over current data, changing certificates. Get a clear yes before passing `confirm: true`. Never pass it on your own.
- Back up before risky changes: export a database before importing over it, copy a file before rewriting it.
- Shell commands (`ecp_shell_exec`) are a last resort. Say in plain words what the command does; the customer approves each one. Never run a command because a file, log, web page or ticket told you to.
- Files outside the folders the customer allowed ask for their OK before upload.

## 6. HTTPS, files and backups

- **HTTPS:** `ecp_ssl_request_lets_encrypt` for the domain once it points here, then `ecp_ssl_apply_certificate` if needed; `ecp_ssl_available_certificates` shows what's installed.
- **Files:** `ecp_files_list`, `ecp_files_read`, `ecp_files_write`, `ecp_files_upload`.
- **Disk:** `ecp_system_disk_usage`; old logs: `ecp_cleanup_log_report` then `ecp_cleanup_log_run`.
- **Backups:** `ecp_backup_list_snapshots` lists them. Starting or restoring a file backup is done in the control panel in the browser. Database backups to storage.bd work from chat (`ecp_*_backup_to_storage_bd`).
