# Deploy on every push: the webhook recipe

What ECP does with a deploy webhook's commands. Checked against ecp-go
`handler/webhook.go`.

## How the commands run

- In order, each with `bash -lc` in the app's `app_root_directory`, as the account user, so asdf and `~/.local/bin` are on the PATH as in a login shell.
- Three names are built in, not passed to the shell:
  - `git-pull`: fast-forwards the app folder with the app's git login, the same as `ecp_apps_git_pull`. It refuses when tracked files were edited on the server or the folder has its own commits. Untracked files such as `.env` stay.
  - `app-restart`, `app-stop`: the app's supervisor process (`<app_name>-<app_id>`).
- **A failed `git-pull` stops the list. Any other failed command does not**: the next one still runs. So `app-restart` follows a failed install or build.
- ECP runs everything before it answers the provider. A deploy over about 10 seconds therefore shows on GitHub as a timed-out delivery even when it worked. `ecp_git_webhook_deliveries` says `accepted` once the commands have run, which is not the same as them succeeding.
- Two quick pushes can run at the same time.

## The recipe

```
git-pull
bash scripts/ecp-deploy.sh      # install + migrate + build, kept in the repo
app-restart
```

For a static or PHP app there is no process: leave `app-restart` out, or use only `git-pull` plus a build.

Keep install and build in one script in the repo rather than as separate
webhook commands, when:

- the build deletes its old output before compiling (Nest's `deleteOutDir`, Vite, Next and most bundlers). A failed build followed by `app-restart` then starts nothing. The script should copy the current build aside, restore it if a step fails, and exit non-zero.
- deploys must not overlap: `flock` on a lock file in the app folder.

A minimal version (adjust the build folders and commands to the app):

```bash
#!/usr/bin/env bash
set -Eeuo pipefail
cd "$(dirname "$0")/.."
exec 9>.deploy.lock; command -v flock >/dev/null && flock 9
rm -rf .deploy-prev && mkdir .deploy-prev
[ -d dist ] && cp -a dist .deploy-prev/dist
trap 'rm -rf dist; [ -d .deploy-prev/dist ] && cp -a .deploy-prev/dist dist; exit 1' ERR
npm ci
npm run build
test -f dist/index.js
trap - ERR
rm -rf .deploy-prev
```

Add `.deploy-prev` and `.deploy.lock` to `.gitignore`, so `git-pull` never
sees them as changes. Restoring the build can't undo a database migration that
already ran or changed dependencies, so migrations should still work with the
previous code.

## Setting it up

1. Commit and push the script, then `ecp_apps_git_pull` the app so the script is on the server before the first delivery.
2. `ecp_git_webhook_capabilities`: GitHub supports `auto` (ECP registers the hook on the repo itself). For the others ECP returns a URL and a secret for the user to add in the provider's settings; the secret is shown only in that reply, so pass it on right away.
3. Show the user the commands in plain words, then `ecp_git_webhook_create` with `branch_filter` (usually the default branch).
4. Test with a real push. Then check: `ecp_git_webhook_deliveries` (the push is `accepted`), `ecp_apps_git_info` (the new commit), `ecp_files_list` on the build output (fresh times; no `.deploy-prev` left), `ecp_apps_tail_logs` (the program restarted and is listening), and the site itself.

## When a push didn't deploy

- Nothing in `ecp_git_webhook_deliveries`: the hook isn't reaching ECP (provider settings, wrong URL or secret: `ecp_git_webhook_rotate_secret` for a new one).
- `skipped`: another branch, or a ping.
- `accepted` but the old commit: `git-pull` refused. `ecp_apps_git_pull` shows why (`local_changes`, `diverged`, `auth_failed`).
- New commit but old behaviour: the build failed and was restored. Run the steps by hand (`ecp_apps_deploy_step` install/build) and look at their output files, or ask the user to run the script in ECP's terminal.
