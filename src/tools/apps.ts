import { z } from "zod";
import type { ToolDef } from "./types.js";

// Maps to router/apps.go. A few caveats worth carrying into the tool
// descriptions, discovered by reading the actual ecp-go handlers rather than
// assumed from the route list:
//
// - create-from-git's `git clone` step runs via ecp-go's fire-and-forget
//   ExecRto helper (same primitive as the blocked custom-command/execute,
//   see the plan's "Command execution" section) - the app row is created in
//   EHM immediately after the clone STARTS, not after it finishes. A large
//   repo may still be cloning when this tool returns success.
// - deploy's "install"/"build" actions use the same fire-and-forget ExecRto
//   path - there is no way to retrieve their command output via this API
//   (ecp-go only streams it to a live browser socket). "configure" runs
//   synchronously but also returns no output. Only "start"/"stop"/"restart"/
//   "remove" give a real synchronous result (they go through supervisor).

// ecp-go's deploy "start" registers the supervisor program as
// "<app_name>-<app_id>" (handler/apps/deploy.go), so a bare app_name never
// matches it. Given app_id, build that name instead of making callers know.
function processName(args: Record<string, unknown>): string {
  return args.app_id !== undefined ? `${args.app_name}-${args.app_id}` : String(args.app_name);
}

export const appsTools: ToolDef[] = [
  {
    name: "ecp_apps_list",
    description: "List all apps on this hosting account.",
    inputSchema: {},
    handler: async (_args, client) => client.request("GET", "apps/"),
  },
  {
    name: "ecp_apps_get",
    description: "Get one app's details by id.",
    inputSchema: { id: z.union([z.string(), z.number()]) },
    handler: async (args, client) => client.request("GET", `apps/${args.id}`),
  },
  {
    name: "ecp_apps_directory_tree",
    description: "Browse the account's directory tree (used to pick a location for a new app, or to sanity-check where a git clone landed).",
    inputSchema: { directory: z.string().optional() },
    handler: async (args, client) =>
      client.request("GET", "apps/directory-tree", { query: { directory: args.directory } }),
  },
  {
    name: "ecp_apps_detect",
    description:
      "Inspect an app directory and detect its app root, tech stack (deploy_type + framework_hint), web root, whether it needs a database, its runtime (asdf_key + version, or runtime_constraints when there's no exact pin - feed those to ecp_asdf_recommend), and suggested install/build/start commands. " +
      "Read-only: it runs no commands and changes nothing, so it's safe to call before creating or deploying an app. app_dir is a folder name under ~/apps or an absolute path inside it. " +
      "If root_ambiguous is true, pick one of root_candidates and call this again with it.",
    inputSchema: { app_dir: z.string() },
    handler: async (args, client) => client.request("POST", "apps/detect", { body: { app_dir: args.app_dir } }),
  },
  {
    name: "ecp_apps_create_from_upload",
    description: "Register an app whose files were already uploaded to ~/apps/<app_dir>. app_dir is that folder's name (e.g. 'my-app'); the full '/home/<user>/apps/my-app' form is also accepted.",
    inputSchema: {
      app_name: z.string(),
      app_dir: z.string(),
      deploy_type: z.string().optional(),
      domain: z.string().optional(),
    },
    handler: async (args, client) => client.request("POST", "apps/create-from-upload", { body: args }),
  },
  {
    name: "ecp_apps_create_from_git",
    description:
      "Create an app by cloning a git repo. Either set provider+repo_full_name (clone via a connected git account, see ecp_git_* tools) or repo_url (+ optional repo_username/repo_password for a private repo). " +
      "With repo_url + repo_username/repo_password, the login is saved (encrypted) for later ecp_apps_git_pull calls. " +
      "Note: the clone runs in the background - this tool returns once the clone STARTS, not once it finishes. For a large repo, check ecp_apps_directory_tree afterward before assuming the files are all there.",
    inputSchema: {
      app_name: z.string(),
      app_dir: z.string(),
      deploy_type: z.string().optional(),
      branch: z.string().optional(),
      provider: z.string().optional(),
      repo_full_name: z.string().optional(),
      repo_url: z.string().optional(),
      repo_username: z.string().optional(),
      repo_password: z.string().optional(),
    },
    handler: async (args, client) => client.request("POST", "apps/create-from-git", { body: args }),
  },
  {
    name: "ecp_apps_delete",
    description: "Delete an app: stops its supervisor process (if any) and removes its folder, including files git doesn't track (.env, uploads, local data). Irreversible. " +
      "Copy anything to keep out of the folder first (ecp_files_copy). To replace an app (e.g. an uploaded one with a git one), build the new app in another folder, switch the domain to it, check it, and only then delete the old one.",
    inputSchema: { id: z.union([z.string(), z.number()]), confirm: z.literal(true) },
    handler: async (args, client) => client.request("DELETE", `apps/${args.id}`),
  },
  {
    name: "ecp_apps_update_domain",
    description:
      "Point an app at a domain (routes the domain to the app and updates the app's domain record), and/or change a PHP app's php_version (the lsphp version its OpenLiteSpeed vhost serves it with). " +
      "At least one of domain or php_version is required. php_version alone keeps the current domain and reapplies the vhost if the app already has one.",
    inputSchema: {
      id: z.union([z.string(), z.number()]),
      domain: z.string().optional(),
      php_version: z.string().optional().describe("e.g. '8.3' - see ecp_lsphp_installed_versions."),
    },
    handler: async (args, client) => {
      if (!args.domain && !args.php_version) {
        throw new Error("Provide domain, php_version, or both.");
      }
      return client.request("PATCH", `apps/update-domain/${args.id}`, {
        body: { domain: args.domain, php_version: args.php_version },
      });
    },
  },
  {
    name: "ecp_apps_update_static_domain",
    description: "Point a static-site app at a domain: creates the nginx static block and updates the app's domain record.",
    inputSchema: { id: z.union([z.string(), z.number()]), domain: z.string() },
    handler: async (args, client) =>
      client.request("PATCH", `apps/update-static-domain/${args.id}`, { body: { domain: args.domain } }),
  },
  {
    name: "ecp_apps_deploy_step",
    description:
      "Run one step of an app's deploy lifecycle. action='start'|'stop'|'restart'|'remove' manage the app's supervisor process and return a real result. " +
      "action='install'|'build' run a command in the background via app_root_directory (install_command/build_command) but this tool CANNOT show you their output, and ecp_apps_tail_logs shows only the started process, not these steps. " +
      "Confirm they finished by what they produce: ecp_files_list on node_modules / vendor and on the build output (e.g. dist), and its modified times. Wait for install to finish before build, and build before start. " +
      "action='configure' pins an asdf runtime version for the app root (requires both stack_version and asdf_key - without asdf_key nothing is pinned) and also returns no output. " +
      "ecp_apps_detect gives you deploy_type, framework_hint, asdf_key, web_root_directory and suggested commands to fill these in.",
    inputSchema: {
      action: z.enum(["configure", "install", "build", "start", "stop", "restart", "remove"]),
      app_name: z.string(),
      app_id: z.number().optional(),
      app_root_directory: z.string(),
      deploy_type: z.string().optional(),
      framework_hint: z.string().optional().describe("Finer-grained stack than deploy_type, e.g. 'laravel' for a php app (from ecp_apps_detect)."),
      stack_version: z.string().optional(),
      asdf_key: z.string().optional().describe(
        "The asdf plugin stack_version is a version of (e.g. 'nodejs', 'python', 'golang'). Required for action='configure' to actually pin anything - several deploy types share one plugin, so it isn't derived from deploy_type.",
      ),
      web_root_directory: z.string().optional(),
      php_version: z.string().optional().describe(
        "For a PHP app's install/build step: the PHP CLI version to run composer/artisan under (matches the app's own php_version - the one its OpenLiteSpeed vhost serves it with). Omit for non-PHP apps.",
      ),
      install_command: z.string().optional(),
      build_command: z.string().optional(),
      start_command: z.string().optional(),
      env_file_path: z.string().optional(),
    },
    handler: async (args, client) => client.request("POST", "apps/deploy", { body: args }),
  },
  {
    name: "ecp_apps_tail_logs",
    description:
      "Tail an app's supervisor-managed process log (only meaningful after a 'start' deploy step). " +
      "The process is registered as '<app_name>-<app_id>' - pass app_id and it's built for you; app_name alone must already be that full process name.",
    inputSchema: { app_name: z.string(), app_id: z.number().optional(), byte_count: z.number().optional() },
    handler: async (args, client) =>
      client.request("GET", "apps/logs", {
        query: { app_name: processName(args), byte_count: args.byte_count },
      }),
  },
  {
    name: "ecp_apps_flush_logs",
    description: "Clear an app's supervisor-managed process log. Same naming as ecp_apps_tail_logs: pass app_id, or app_name as the full '<app_name>-<app_id>'.",
    inputSchema: { app_name: z.string(), app_id: z.number().optional() },
    handler: async (args, client) => client.request("GET", "apps/flush-logs", { query: { app_name: processName(args) } }),
  },
  {
    name: "ecp_apps_save_custom_command",
    description: "Save a named custom command for an app (does not run it - ECP's own 'run' streams output only to a browser socket; to run a command and see its output, use ecp_shell_exec).",
    inputSchema: { app_id: z.number(), commands: z.array(z.object({ title: z.string().optional(), command: z.string() })) },
    handler: async (args, client) => client.request("POST", "apps/custom-command", { body: args }),
  },

  // Git card (handler/apps/git.go) - for apps created from git. Pulls run
  // real git in ecp-go with output returned, unlike a custom command.
  {
    name: "ecp_apps_git_info",
    description:
      "Show a git-based app's repo URL, local branch, last commit and locally edited files, and which login a pull will use (connected provider or saved credential - the secret itself is never returned).",
    inputSchema: { id: z.union([z.string(), z.number()]) },
    handler: async (args, client) => client.request("GET", `apps/${args.id}/git`),
  },
  {
    name: "ecp_apps_git_pull",
    description:
      "Pull the latest commits into a git-based app's folder. Returns status: 'updated' | 'up_to_date' | 'local_changes' (edited tracked files conflict) | 'diverged' (folder has commits the remote doesn't) | 'auth_failed' | 'busy' | 'error', plus the commits and changed files. " +
      "Pulling doesn't rebuild or restart the app - follow with ecp_apps_deploy_step (install/build/restart) as the app needs. " +
      "discard_local_changes=true throws away edits to tracked files and local-only commits (git reset --hard to the remote branch; untracked files like .env are kept) and requires confirm: true.",
    inputSchema: {
      id: z.union([z.string(), z.number()]),
      discard_local_changes: z.boolean().optional(),
      confirm: z.literal(true).optional(),
    },
    handler: async (args, client) => {
      if (args.discard_local_changes && args.confirm !== true) {
        throw new Error("discard_local_changes=true deletes local edits - pass confirm: true to do it.");
      }
      return client.request("POST", `apps/${args.id}/git/pull`, {
        body: { discard_local_changes: args.discard_local_changes ?? false },
      });
    },
  },
  {
    name: "ecp_apps_git_save_credential",
    description:
      "Save (or replace) the username + password/token used to pull an app cloned from a pasted private repo URL. Stored encrypted by EHM, never returned. Not needed for apps cloned through a connected git provider.",
    inputSchema: { id: z.union([z.string(), z.number()]), username: z.string(), password: z.string() },
    handler: async (args, client) =>
      client.request("PUT", `apps/${args.id}/git/credential`, { body: { username: args.username, password: args.password } }),
  },
  {
    name: "ecp_apps_git_delete_credential",
    description: "Remove an app's saved git login. Pulls of a private repo will fail until a new one is saved.",
    inputSchema: { id: z.union([z.string(), z.number()]), confirm: z.literal(true) },
    handler: async (args, client) => client.request("DELETE", `apps/${args.id}/git/credential`),
  },
];
