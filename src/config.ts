// Turns whatever the user typed as their ECP address into ecp-go's API base
// URL. People know the panel they log into, not the API behind it, so all of
// these work:
//   example.com                         (the primary domain: port 2324)
//   https://example.com:2324            (the panel itself)
//   https://example.com:2324/dashboard  (a copied panel link)
//   https://example.com:2324/api        (the API)
//   https://example.com:2323            (the old panel port, now retired)
//   https://cp.example.com              (an access hostname, on 443)
// ecp-go serves the panel at the root and the API under /api, on port 2324 of
// the primary domain. An access hostname (ehm-api docs/ACCESS_HOSTNAMES.md)
// serves the same two on 443 of its own name. An address without a port could
// be either, so resolveApiBaseUrl asks <host>/api before falling back to 2324.

const PORT = 2324;
const RETIRED_PORT = "2323";
const EXAMPLE = "https://example.com:2324";

function parseAddress(input: string): URL {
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
  return url;
}

/**
 * The API base URLs an address can mean, most specific first. One entry when
 * the address settles it (an explicit port, or a path ending in /api); two
 * when it has no port: <host>/api (an access hostname on 443) and then
 * <host>:2324/api (the primary domain).
 */
export function apiBaseCandidates(input: string): string[] {
  const url = parseAddress(input);
  const path = url.pathname.replace(/\/+$/, "");
  const standardPort = `${url.protocol}//${url.hostname}:${PORT}/api`;
  if (url.port === RETIRED_PORT) return [standardPort];
  // An explicit API URL is kept as given (an access hostname, a proxied or dev setup).
  if (/\/api$/.test(path)) return [`${url.origin}${path}`];
  if (url.port) return [`${url.origin}/api`];
  return [`${url.origin}/api`, standardPort];
}

/**
 * The API base URL without asking the network: the last candidate, so an
 * address without a port is taken as the primary domain on 2324. Use
 * resolveApiBaseUrl where an access hostname must be recognised.
 */
export function normalizeApiBaseUrl(input: string): string {
  const all = apiBaseCandidates(input);
  return all[all.length - 1];
}

/**
 * Whether apiBaseUrl is an ecp-go API: without a session, GET /api answers
 * 401 {"error":"Unauthorized"} as JSON. Anything else (a website, a timeout,
 * a refused connection, a redirect) is a no.
 */
export async function looksLikeEcpApi(apiBaseUrl: string, timeoutMs = 5000): Promise<boolean> {
  try {
    const res = await fetch(apiBaseUrl, {
      method: "GET",
      redirect: "manual",
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (res.status !== 401 || !(res.headers.get("content-type") ?? "").includes("application/json")) return false;
    const body = (await res.json()) as { error?: unknown };
    return body?.error === "Unauthorized";
  } catch {
    return false;
  }
}

/**
 * The API base URL for an address, recognising access hostnames: when the
 * address has no port, the 443 candidate is used if it answers like ECP,
 * otherwise <host>:2324/api.
 */
export async function resolveApiBaseUrl(
  input: string,
  probe: (apiBaseUrl: string) => Promise<boolean> = looksLikeEcpApi,
): Promise<string> {
  const all = apiBaseCandidates(input);
  for (const candidate of all.slice(0, -1)) {
    if (await probe(candidate)) return candidate;
  }
  return all[all.length - 1];
}

/** The panel URL to send users to for anything this server can't do: the API's origin. */
export function panelUrlFromApiBase(apiBaseUrl: string): string {
  return apiBaseUrl.replace(/\/api\/?$/, "");
}

/** The panel for an address, without asking the network: as given when it has no port, since that may be an access hostname. */
export function panelUrlFromAddress(input: string): string {
  const all = apiBaseCandidates(input);
  return panelUrlFromApiBase(all[0]);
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
