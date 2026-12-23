---
name: ecp-launch-website
description: Puts a new website or web app online on the user's ECP hosting account. Use when the user says things like "make me a WordPress site", "start a blog/shop", "put my site online", "deploy my app", "host my GitHub repo", "upload my website", "move my site from cPanel", "set up a Node/Python/PHP/Laravel app", or "install n8n".
---

# Launch a website on ECP

Read the **ecp-assistant** skill first if it isn't loaded: plain language, connection check, safety rules.

## 1. Work out what they're launching

Ask at most one question if it isn't clear:
- **"I just want a website / blog / shop"** with no code of their own → **WordPress** (section 2). This is the right default for non-technical users.
- **They have code** (a GitHub link, a zip, "my developer gave me…") → **app from code** (section 3).
- **An app already runs here from an upload and they want it deployed from Git** ("so pushes update it") → **move to Git** (section 6).
- **They have a site on another host running cPanel** → **cPanel import** (section 4).
- **They want n8n** (workflow automation) → **n8n** (section 5).

Then pick the web address. Call `ecp_domains_list_all`. If the domain they want isn't there, add it first (`ecp_domains_add_domain`, or `ecp_domains_add_subdomain` for something like `shop.example.com`) and follow the **ecp-domains-https** skill for pointing the domain at the hosting.

## 2. WordPress

1. Collect only: site title, admin email. Choose everything else yourself:
   - `admin_user`: something not guessable (not "admin"), e.g. based on their name.
   - `admin_password`, `db_password`: strong random (20+ chars, letters, digits, symbols safe for shells: avoid quotes, `$`, backticks, spaces).
   - `app_name` / `app_dir`: short lowercase from the domain, e.g. `myshop`.
   - `db_name` / `db_username`: short lowercase, e.g. `myshop` / `myshop` (ECP adds the account prefix).
2. Call `ecp_managed_wordpress_install`.
3. Follow progress with `ecp_managed_wordpress_status` and `ecp_managed_wordpress_events` until it's ready or a step failed. If one failed, read the event's detail, explain it simply and fix the cause (often: domain not pointed yet, disk full).
4. Turn on HTTPS for the domain (**ecp-domains-https**).
5. Tell the user: the site address, the admin username, the password **once**, and offer a one-click login with `ecp_managed_wordpress_sso_login` (the link works once and expires in about a minute, so they should open it right away). Suggest they save the password in a password manager.

Afterwards these help: `ecp_managed_wordpress_purge_cache` (changes not showing), `ecp_managed_wordpress_reset_admin_password` (locked out; needs their OK), `ecp_managed_wordpress_security` (security check).

## 3. App from code

1. **Get the code onto the account**:
   - GitHub/GitLab/Bitbucket: check `ecp_git_list_connections`. If connected, find the repo with `ecp_git_list_repos` and use `ecp_apps_create_from_git` with `provider` + `repo_full_name`. If not connected and the repo is private, either give them the link from `ecp_git_authorize_url` to approve in the browser, or use `repo_url` with a username + access token they create. Public repo: `repo_url` alone.
   - A zip or folder on their computer: `ecp_files_upload` the zip into `apps/<folder>` (zip a folder first), `ecp_files_extract` it there, then register it with `ecp_apps_create_from_upload`.
2. **Find out what it is**: `ecp_apps_detect` on the app folder. It tells you the stack, runtime, web root, whether it needs a database, and suggested install/build/start commands. If `root_ambiguous`, pick the right candidate and call again.
3. **Runtime**: if detect gave no exact version, `ecp_asdf_recommend` with its `runtime_constraints`; install with `ecp_asdf_install` if missing (it takes minutes; poll `ecp_asdf_list_installed_versions`), then `ecp_apps_deploy_step` action `configure` with `stack_version` + `asdf_key`.
4. **Database** if needed: create one (**ecp-databases**) and put the connection details in the app's settings file (usually `.env`) with `ecp_files_write`, after showing the user what you'll write. Get host/port from `ecp_db_connection_info`.
5. **Install, build, start**: `ecp_apps_deploy_step` with `install`, then `build` (if any), then `start`. Install/build show no output, and `ecp_apps_tail_logs` only shows the started program, not them. Tell they're done by what they make: `ecp_files_list` on `node_modules`/`vendor`, then on the build output (`dist`, `build`, `.next`) and its times. Only then go to the next step. After `start`, `ecp_apps_tail_logs` shows whether it came up. For a plain static site or PHP app there's nothing to start.
6. **Connect the address**: static site → `ecp_apps_update_static_domain`; PHP → `ecp_apps_update_domain` (with `php_version` from `ecp_lsphp_installed_versions` if needed); a program listening on a port (Node, Python, Go…) → `ecp_apps_update_domain` then `ecp_network_update_port_maps` with the app's port and `app_id`.
7. **HTTPS** (**ecp-domains-https**), then open the site address and check it loads. If not, use **ecp-fix-my-site**. If you check from your own machine and see a default "Welcome to nginx" page or a certificate for another name, first ask the domain's own nameservers for its address (`dig @<ns> <domain>`) and test against that address (`curl --resolve <domain>:443:<ip>`): a stale DNS cache can show you another server.
8. Offer automatic deploys on every push (`ecp_git_webhook_create`), explaining the commands it will run and getting a yes. Use the recipe in `references/git-deploys.md`: the order of commands and what happens when one fails matter.

## 4. Moving from cPanel

1. Ask for the old server's SSH address, username and password or key (that's the cPanel login for most hosts; SSH must be enabled there).
2. `ecp_cpanel_discover`: shows the sites found and the server's fingerprint. Show the list in plain words and ask which to move. Mention the fingerprint so they can compare it if their old host shows one.
3. `ecp_cpanel_import_start` with the chosen sites (needs their OK), then poll `ecp_cpanel_import_status`. Relay any warnings in plain language (e.g. PHP version changed).
4. When done: point the domain here (**ecp-domains-https**), turn on HTTPS, check the site.

## 5. n8n

1. `ecp_n8n_status`. If `preflight` says blocked (not enough memory, or the installer is off), explain it and stop: their host has to raise the memory or turn the installer on. A warning means it works but may be tight.
2. Pick an address that no other site uses, usually a subdomain like `n8n.example.com` (add it with `ecp_domains_add_subdomain`). All its traffic goes to n8n.
3. Ask for the email, first and last name and password they want for logging into n8n (8–64 characters, a number and a capital letter). Don't make up the password unless they ask; if you do, give it to them once.
4. `ecp_n8n_install` with the domain. It runs 5–10 minutes: poll `ecp_n8n_status` every minute or so until `job.state` is `prepared` (or `failed`: explain `job.error`; call install again to retry).
5. `ecp_n8n_activate`, then poll status until `running` is true (about a minute), then `ecp_n8n_create_owner`. Only now does the domain reach n8n, so nobody else can claim it first. If it says n8n already has an owner ECP didn't create, stop and tell the user.
6. Turn on HTTPS for the domain (**ecp-domains-https**), then `ecp_n8n_restart` so n8n switches to https.
7. Tell them the address and their login, and to download the **encryption key** from the n8n page in ECP and keep it safe: without it a restored backup can't decrypt their saved credentials. You can't fetch it for them. Mention that Code nodes run JavaScript only (Python is turned off on this hosting).

Later: `ecp_n8n_update` then `ecp_n8n_activate` (it backs up first; `ecp_n8n_rollback` undoes it, after their OK), `ecp_n8n_restart`, `ecp_n8n_uninstall` (keeps their data unless they explicitly want it deleted).

## 6. Moving an existing app to Git

For an app that was uploaded and should now update from its repository. Deleting the old app removes its whole folder, so build the new one alongside it and switch over; the site is down only between stopping the old program and starting the new one.

1. `ecp_apps_get` the old app: note its commands, runtime, domain and port map. Find the files git doesn't carry (usually `.env`, sometimes uploads or a local database) with `ecp_files_list` (`hidden_files: true`). Copy them out of the app folder with `ecp_files_copy` (e.g. to `~/<app>-data`). Data the app writes, such as uploads, is best kept outside the app folder for good, with the app's settings pointing there.
2. Make sure the account's git connection can see the repo (`ecp_git_list_repos`), then `ecp_apps_create_from_git` into a **new** folder. `ecp_apps_git_info` shows when the clone is done and which commit it has.
3. Copy the saved files into the new folder, pin the same runtime (`configure`), and run `install` and `build` with the old app's commands (section 3 step 5 for how to tell they finished). Migrations against the same database normally find nothing to do.
4. Switch: `stop` the old app, `start` the new one, `ecp_apps_update_domain` to the domain, then `ecp_network_update_port_maps` for each port map the old app used, with the new `app_id` and `force: true`. Check the site (section 3 step 7).
5. Only when it works: `ecp_apps_delete` the old app, with their OK. Until then the old one can be started again.
6. Set up the deploy webhook (`references/git-deploys.md`) and test it with a real push.

