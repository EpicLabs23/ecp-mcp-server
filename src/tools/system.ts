import { z } from "zod";
import type { ToolDef } from "./types.js";

// Maps to router/ssl.go, router/system.go, router/lsphp.go,
// router/supervisor.go, router/crontab.go, router/cleanup.go.
//
// PHP-FPM management (install/uninstall/ini) was removed along with
// router/php.go and handler/php/*.go - every ecp-docker image is
// OpenLiteSpeed + lsphp now (see ehm-api/docs/MANAGED_WORDPRESS.md), and
// lsphp versions are baked into the image at build time, not installed
// per-account.
//
// crontab/supervisor commands route through ecp-cli's buildArgs, which
// base64-encodes the JSON body into a single --body= flag before shelling
// out (ecp-cli.service.ts:38-54) - safe from shell injection regardless of
// content, unlike custom-command/execute's raw string. Crontab entries are
// a real, intentional ECP self-service feature (ecp-ui exposes it too), not
// a way around the Phase 7 command-execution block - but scheduling a
// command that runs repeatedly and unattended is still meaningfully
// different from a one-shot action, so it gets `confirm: true` too.

export const systemTools: ToolDef[] = [
  // SSL
  {
    name: "ecp_ssl_available_certificates",
    description: "Get the certificate of one kind stored for a domain (certificate_name: 'lets_encrypt', 'self_signed' or 'upload'), with its subject/issuer/expiry/covered-domains metadata. Returns false if none exists.",
    inputSchema: { domain: z.string(), certificate_name: z.enum(["lets_encrypt", "self_signed", "upload"]) },
    handler: async (args, client) => client.request("GET", "ssl/available-certificates", { query: args }),
  },
  {
    name: "ecp_ssl_request_lets_encrypt",
    description: "Issue a new Let's Encrypt certificate for a domain and apply it (same as ecp_ssl_update_lets_encrypt - both issue then apply). Can break HTTPS for that domain if it fails partway.",
    inputSchema: { domain: z.string(), confirm: z.literal(true) },
    handler: async (args, client) =>
      client.request("POST", "ssl/request-lets-encrypt-certificate", { body: { domain: args.domain, certificate_name: "lets_encrypt" } }),
  },
  {
    name: "ecp_ssl_update_lets_encrypt",
    description: "Issue and apply a Let's Encrypt certificate to a domain's nginx config. Can break HTTPS for that domain if it fails partway.",
    inputSchema: { domain: z.string(), confirm: z.literal(true) },
    handler: async (args, client) =>
      client.request("POST", "ssl/update-lets-encrypt-certificate", { body: { domain: args.domain, certificate_name: "lets_encrypt" } }),
  },
  {
    name: "ecp_ssl_request_self_signed",
    description: "Generate a new self-signed certificate for a domain (does not apply it to nginx).",
    inputSchema: { domain: z.string() },
    handler: async (args, client) => client.request("POST", "ssl/request-self-signed-certificate", { body: { domain: args.domain } }),
  },
  {
    name: "ecp_ssl_update_self_signed",
    description: "Generate and apply a self-signed certificate to a domain's nginx config. Can break HTTPS for that domain if it fails partway.",
    inputSchema: { domain: z.string(), confirm: z.literal(true) },
    handler: async (args, client) =>
      client.request("POST", "ssl/update-self-signed-certificate", { body: { domain: args.domain, certificate_name: "self_signed" } }),
  },
  {
    name: "ecp_ssl_apply_certificate",
    description: "Apply an already-generated certificate to a domain's nginx config, without regenerating it. Can break HTTPS for that domain if misapplied.",
    inputSchema: { domain: z.string(), certificate_name: z.enum(["lets_encrypt", "self_signed", "upload"]), confirm: z.literal(true) },
    handler: async (args, client) =>
      client.request("POST", "ssl/apply-certificate", { body: { domain: args.domain, certificate_name: args.certificate_name } }),
  },
  {
    name: "ecp_ssl_upload_certificate",
    description:
      "Install a certificate the user already has (e.g. bought from a CA): validates it (PEM format, key matches cert, not expired, covers the domain), saves it, and applies it to the domain in one step. " +
      "PEM text, not file paths. ca_bundle is the intermediate chain, if the CA provided one. The private key is redacted from this server's audit log.",
    inputSchema: {
      domain: z.string(),
      certificate: z.string(),
      private_key: z.string(),
      ca_bundle: z.string().optional(),
      confirm: z.literal(true),
    },
    handler: async (args, client) =>
      client.request("POST", "ssl/upload-certificate", {
        body: { domain: args.domain, certificate: args.certificate, private_key: args.private_key, ca_bundle: args.ca_bundle },
      }),
  },

  // System
  {
    name: "ecp_system_disk_usage",
    description: "Get disk, container-temp-file, and database usage/quota for this account.",
    inputSchema: {},
    handler: async (_args, client) => client.request("GET", "system/quota/disk-usage"),
  },
  {
    name: "ecp_system_check_for_update",
    description: "Check whether an ECP/system update is available.",
    inputSchema: {},
    handler: async (_args, client) => client.request("GET", "system/update/check-for-update"),
  },
  {
    name: "ecp_system_update",
    description:
      "Apply an ECP/hosting update (what ECP's own Update button does): EHM rebuilds this account's container on the latest or given version of its current hosting type (only the hosting provider can change the type), then restores logins, settings and site configs. Files and databases are kept, but every site restarts and is briefly offline. Check ecp_system_check_for_update first. It does not change any password.",
    inputSchema: {
      ecp_password: z.string().optional().describe("Not used by ECP; accepted for compatibility with older clients."),
      hosting_version: z.string().optional().describe("Version to move to. Leave out for the latest."),
      confirm: z.literal(true),
    },
    handler: async (args, client) => client.request("POST", "system/update", { body: args }),
  },
  {
    name: "ecp_system_get_config",
    description: "Get this account's ECP config key/values.",
    inputSchema: {},
    handler: async (_args, client) => client.request("GET", "system/config"),
  },
  {
    name: "ecp_system_set_config",
    description: "Update ECP config key/values for this account.",
    inputSchema: { config: z.record(z.string(), z.unknown()), confirm: z.literal(true) },
    handler: async (args, client) => client.request("POST", "system/config", { body: args.config }),
  },
  {
    name: "ecp_system_set_waf",
    description: "Turn the account's web application firewall (OpenLiteSpeed ModSecurity) on or off for every site it serves. Disabling it removes request filtering for all sites on this account.",
    inputSchema: { enabled: z.boolean(), confirm: z.literal(true) },
    handler: async (args, client) => client.request("POST", "system/waf", { body: { enabled: args.enabled } }),
  },

  // lsphp
  {
    name: "ecp_lsphp_installed_versions",
    description: "List the PHP (lsphp) versions available in this account's container - the valid values for a PHP app's php_version.",
    inputSchema: {},
    handler: async (_args, client) => client.request("GET", "lsphp/installed-versions"),
  },

  // Supervisor (process management)
  {
    name: "ecp_supervisor_list_processes",
    description: "List all supervised processes on this account.",
    inputSchema: {},
    handler: async (_args, client) => client.request("GET", "supervisor/processes"),
  },
  {
    name: "ecp_supervisor_process_info",
    description: "Get status/info for one supervised process.",
    inputSchema: { app_name: z.string() },
    handler: async (args, client) => client.request("GET", `supervisor/process-info/${args.app_name}`),
  },
  {
    name: "ecp_supervisor_add_process",
    description: "Register a new supervised (auto-restarting) process.",
    inputSchema: {
      name: z.string(),
      command: z.string(),
      directory: z.string(),
      autostart: z.boolean().optional(),
      environment: z.record(z.string(), z.string()).optional(),
    },
    handler: async (args, client) => client.request("POST", "supervisor/add-process", { body: args }),
  },
  {
    name: "ecp_supervisor_remove_process",
    description: "Remove a supervised process. Irreversible (config is deleted, not just stopped).",
    inputSchema: { app_name: z.string(), confirm: z.literal(true) },
    handler: async (args, client) => client.request("POST", `supervisor/remove-process/${args.app_name}`),
  },
  {
    name: "ecp_supervisor_start_process",
    description: "Start a supervised process.",
    inputSchema: { app_name: z.string() },
    handler: async (args, client) => client.request("POST", `supervisor/start-process/${args.app_name}`),
  },
  {
    name: "ecp_supervisor_stop_process",
    description: "Stop a supervised process.",
    inputSchema: { app_name: z.string() },
    handler: async (args, client) => client.request("POST", `supervisor/stop-process/${args.app_name}`),
  },
  {
    name: "ecp_supervisor_restart_process",
    description: "Restart a supervised process.",
    inputSchema: { app_name: z.string() },
    handler: async (args, client) => client.request("POST", `supervisor/restart-process/${args.app_name}`),
  },

  // Crontab
  {
    name: "ecp_crontab_list",
    description: "List this account's scheduled cron jobs.",
    inputSchema: {},
    handler: async (_args, client) => client.request("GET", "crontab/list"),
  },
  {
    name: "ecp_crontab_add",
    description: "Schedule a cron job. cron_expression is a standard 5-field schedule (e.g. '0 3 * * *'). The command runs unattended, repeatedly, as this account's own system user - review carefully before confirming.",
    inputSchema: { cron_expression: z.string(), command: z.string(), confirm: z.literal(true) },
    handler: async (args, client) =>
      client.request("POST", "crontab/add", { body: { cronExpression: args.cron_expression, command: args.command } }),
  },
  {
    name: "ecp_crontab_remove",
    description: "Remove a scheduled cron job. Must match an existing entry's cron_expression and command exactly (see ecp_crontab_list).",
    inputSchema: { cron_expression: z.string(), command: z.string(), confirm: z.literal(true) },
    handler: async (args, client) =>
      client.request("DELETE", "crontab/remove", { body: { cronExpression: args.cron_expression, command: args.command } }),
  },

  // Log cleanup
  {
    name: "ecp_cleanup_log_report",
    description:
      "Dry run: list this account's log files that can be cleared (supervisord app logs, supervisord's own log, OpenLiteSpeed per-site access/error logs), each with an id and size. Changes nothing.",
    inputSchema: {},
    handler: async (_args, client) => client.request("GET", "cleanup/report"),
  },
  {
    name: "ecp_cleanup_log_run",
    description:
      "Empty the given log files (ids from ecp_cleanup_log_report). Their contents are discarded permanently. Ids that are no longer eligible are reported in 'failed'.",
    // ecp-cli treats an empty ids list as "clear everything eligible" - so
    // ids is required and non-empty here, making every cleared log an
    // explicit choice rather than a default.
    inputSchema: { ids: z.array(z.string()).min(1), confirm: z.literal(true) },
    handler: async (args, client) => client.request("POST", "cleanup/run", { body: { ids: args.ids } }),
  },
];
