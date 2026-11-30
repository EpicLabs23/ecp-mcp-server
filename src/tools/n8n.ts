import { z } from "zod";
import type { ToolDef } from "./types.js";

// Maps to router.N8n's routes (ecp-go) - ECP's one-click n8n installer, see
// ecp-go/docs/N8N_ONE_CLICK.md. Install and update only *prepare* a version in
// the background (Node + npm install, several minutes); activate is a separate
// short call that switches to it. The public domain is only pointed at n8n
// once its owner account exists (ecp_n8n_create_owner), so nobody else can
// claim a fresh instance.
//
// GET /n8n/encryption-key is deliberately not exposed: the key decrypts every
// credential saved in n8n, and a tool would put it in the chat transcript.
// The ECP n8n page has a download button for it.
export const n8nTools: ToolDef[] = [
  {
    name: "ecp_n8n_status",
    description:
      "Get the account's n8n install state: installed version, latest on npm and whether an update is available, running, URL, the background job (install/update: state running|prepared|failed, step, error), " +
      "needs_owner (domain not connected yet - call ecp_n8n_create_owner), existing_data (kept ~/.n8n from an earlier install), and while not installed EHM's preflight (whether the account has enough memory and the installer is on). " +
      "Call it first, and poll it while a job is running.",
    inputSchema: {},
    handler: async (_args, client) => client.request("GET", "n8n/status"),
  },
  {
    name: "ecp_n8n_install",
    description:
      "Start installing n8n (workflow automation) on one of the account's domains. Use a domain or subdomain that isn't used by another site - its traffic will go to n8n. " +
      "Runs in the background for about 5-10 minutes (Node.js + npm install). Poll ecp_n8n_status until job.state is 'prepared', then call ecp_n8n_activate, wait for running, then ecp_n8n_create_owner. " +
      "Omit version for the latest release. After a failed install, call it again to retry (the domain is reused). Needs ECP with the n8n installer.",
    inputSchema: { domain: z.string(), version: z.string().optional() },
    handler: async (args, client) =>
      client.request("POST", "n8n/install", { body: { domain: args.domain, version: args.version } }),
  },
  {
    name: "ecp_n8n_update",
    description:
      "Start preparing a newer n8n version next to the running one (n8n keeps running meanwhile). Omit version for the latest. Poll ecp_n8n_status until job.state is 'prepared', then call ecp_n8n_activate to switch - " +
      "that stops n8n briefly and backs up its database first, so ecp_n8n_rollback can undo it.",
    inputSchema: { version: z.string().optional() },
    handler: async (args, client) => client.request("POST", "n8n/update", { body: { version: args.version } }),
  },
  {
    name: "ecp_n8n_activate",
    description:
      "Switch to the version prepared by ecp_n8n_install or ecp_n8n_update (only once ecp_n8n_status shows job.state 'prepared'). " +
      "After an install it starts n8n but doesn't connect the domain yet: wait until ecp_n8n_status shows running, then call ecp_n8n_create_owner. " +
      "After an update it restarts n8n on the new version, and puts the old one back if that fails.",
    inputSchema: {},
    handler: async (_args, client) => client.request("POST", "n8n/activate"),
  },
  {
    name: "ecp_n8n_create_owner",
    description:
      "Create n8n's owner (admin) account, then connect the domain to n8n. Call it once ecp_n8n_status shows running and needs_owner. Until then the domain doesn't reach n8n, so nobody else can claim the instance. " +
      "Ask the user for the email, name and password they want for n8n's login - don't make up a password unless they ask you to, and then tell them what it is. n8n requires 8-64 characters with at least one number and one capital letter. " +
      "The password goes straight to n8n and isn't stored by ECP. email, first_name and password are required for a new owner. Over kept data that already has an owner (existing_data), call it without fields: it only connects the domain. " +
      "A 409 saying n8n already has an owner ECP didn't create means someone may have reached n8n first - the domain stays unconnected; tell the user (the fix is to uninstall with delete_data and install again) rather than retrying.",
    inputSchema: {
      email: z.string().optional(),
      first_name: z.string().optional(),
      last_name: z.string().optional(),
      password: z.string().optional(),
    },
    handler: async (args, client) =>
      client.request("POST", "n8n/owner", {
        body: { email: args.email, first_name: args.first_name, last_name: args.last_name, password: args.password },
      }),
  },
  {
    name: "ecp_n8n_rollback",
    description:
      "Go back to the n8n version that ran before the last update, together with the copy of n8n's database taken just before it. Anything changed in n8n since that update (workflows, executions, credentials) is lost.",
    inputSchema: { confirm: z.literal(true) },
    handler: async (_args, client) => client.request("POST", "n8n/rollback"),
  },
  {
    name: "ecp_n8n_restart",
    description:
      "Restart n8n. It also picks up the domain's current SSL state, so call it after adding a certificate to switch n8n to https.",
    inputSchema: {},
    handler: async (_args, client) => client.request("POST", "n8n/restart"),
  },
  {
    name: "ecp_n8n_uninstall",
    description:
      "Uninstall n8n: removes the app and its process, and the domain goes back to the account's default site. n8n's data in ~/.n8n (workflows, credentials, encryption key) is kept, so a later install picks it up again, " +
      "unless delete_data is true - that deletes it for good, so only do it when the user has explicitly asked to delete their n8n data, and make sure they have downloaded the encryption key from the ECP n8n page if they might need it.",
    inputSchema: { delete_data: z.boolean().optional(), confirm: z.literal(true) },
    handler: async (args, client) =>
      client.request("POST", "n8n/uninstall", { body: { delete_data: args.delete_data ?? false } }),
  },
];
