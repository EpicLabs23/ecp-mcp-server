// Turns whatever the user typed as their ECP address into ecp-go's API base
// URL. People know the panel they log into, not the API behind it, so all of
// these work:
//   example.com                         (the primary domain: port 2324)
//   https://example.com:2324            (the panel itself)
//   https://example.com:2324/dashboard  (a copied panel link)
//   https://example.com:2324/api        (the API)
//   https://example.com:2323            (the old panel port, now retired)
//   https://cp.example.com:443          (an access hostname, port given)
//   https://cp.example.com/api          (an access hostname's API)
// ecp-go serves the panel at the root and the API under /api, on port 2324 of
// the primary domain. An access hostname (ehm-api docs/ACCESS_HOSTNAMES.md)
// serves the same two on 443 of its own name.
//
// An address without a port always means 2324. It is never switched to 443 on
// the strength of what <host>/api answers: on the primary domain, 443 is the
// customer's website, and anyone who controls it (a bad plugin, an XSS) could
// fake ECP's reply and receive the approval flow, the customer's password on
// a look-alike page, and every later tool call. Nothing here asks the network
// which endpoint to use, and no error offers another address to try (the model
// reading it could take that as the answer). An access hostname is used only
// when the customer names it with its port or /api.

const PORT = 2324;
const RETIRED_PORT = "2323";
const EXAMPLE = "https://example.com:2324";

function parseAddress(input: string): { url: URL; explicitPort: string } {
  let raw = input.trim();
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(raw)) raw = `https://${raw}`;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error(`"${input}" isn't a web address. Use your ECP panel address, e.g. ${EXAMPLE}`);
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`"${input}" isn't a web address. Use your ECP panel address, e.g. ${EXAMPLE}`);
  }
  // URL drops a scheme's default port (https://x:443 -> port ""), but a port
  // the customer typed is a deliberate choice, so read it from the text.
  const typed = /^[a-z][a-z0-9+.-]*:\/\/(?:[^@/?#]*@)?(?:\[[^\]]*\]|[^/:?#]*):(\d+)/i.exec(raw);
  return { url, explicitPort: typed ? String(Number(typed[1])) : "" };
}

/** The API base URL for an address. No network: an address without a port is the primary domain on 2324. */
export function normalizeApiBaseUrl(input: string): string {
  const { url, explicitPort } = parseAddress(input);
  const path = url.pathname.replace(/\/+$/, "");
  const standardPort = `${url.protocol}//${url.hostname}:${PORT}/api`;
  if (explicitPort === RETIRED_PORT) return standardPort;
  // An explicit API URL is kept as given (an access hostname, a proxied or dev setup).
  if (/\/api$/.test(path)) return `${url.origin}${path}`;
  if (explicitPort) return `${url.origin}/api`;
  return standardPort;
}

/** The panel URL to send users to for anything this server can't do: the API's origin. */
export function panelUrlFromApiBase(apiBaseUrl: string): string {
  return apiBaseUrl.replace(/\/api\/?$/, "");
}

/** The panel for an address, without asking the network. */
export function panelUrlFromAddress(input: string): string {
  return panelUrlFromApiBase(normalizeApiBaseUrl(input));
}

const read = (name: string): string => process.env[name]?.trim() ?? "";

// Unexpanded "${...}" placeholders (a plugin option that was never filled in)
// count as empty.
const value = (name: string): string => {
  const v = read(name);
  return /^\$\{[^}]*\}$/.test(v) ? "" : v;
};

// The ECP plugin passes its options under the names the Claude plugin
// directory accepts: CLAUDE_PLUGIN_OPTION_<option key>, from the userConfig
// in plugin/.claude-plugin/plugin.json. They win over the ECP_* names, which
// stay for .env and hand-written MCP configs.
export const pluginOption = (key: string): string => value(`CLAUDE_PLUGIN_OPTION_${key.toUpperCase()}`);

export interface ServerSettings {
  /** The panel ecp_accounts_connect uses when none is named (ECP_URL or the plugin's panel_url). */
  defaultPanel: string | null;
  /** A setting that is wrong, to report; the server still starts. */
  problem: string | null;
  /** An ECP username or password was set. They're no longer used (accounts are approved in the panel). */
  passwordIgnored: boolean;
}

// ECP_URL is the friendly name; ECP_API_BASE_URL is kept for existing setups.
export function loadSettings(): ServerSettings {
  const address = pluginOption("panel_url") || value("ECP_URL") || value("ECP_API_BASE_URL");
  const passwordIgnored = Boolean(
    pluginOption("password") || value("ECP_ACCOUNT_PASSWORD") || pluginOption("username") || value("ECP_ACCOUNT_USERNAME"),
  );
  if (!address) return { defaultPanel: null, problem: null, passwordIgnored };
  try {
    normalizeApiBaseUrl(address);
    return { defaultPanel: address, problem: null, passwordIgnored };
  } catch (err) {
    return { defaultPanel: null, problem: (err as Error).message, passwordIgnored };
  }
}
