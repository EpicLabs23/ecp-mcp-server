import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export async function verifyBundle(plugin, requireFromApp) {
  const { Client } = requireFromApp('@modelcontextprotocol/sdk/client/index.js');
  const { StdioClientTransport } = requireFromApp('@modelcontextprotocol/sdk/client/stdio.js');
  const { mcpServers } = JSON.parse(await readFile(join(plugin, 'mcp.json'), 'utf8'));
  const spec = mcpServers.hosting23;
  const data = await mkdtemp(join(tmpdir(), 'hosting23-chatgpt-test-'));
  const expand = (value) => value.replaceAll('${PLUGIN_ROOT}', plugin).replaceAll('${PLUGIN_DATA}', data);
  const transport = new StdioClientTransport({
    command: spec.command,
    args: spec.args.map(expand),
    cwd: expand(spec.cwd),
    env: Object.fromEntries(Object.entries(spec.env).map(([key, value]) => [key, expand(value)])),
    stderr: 'inherit',
  });
  const client = new Client({ name: 'hosting23-plugin-smoke-test', version: '1.0.0' });
  client.onerror = (error) => console.error('MCP smoke test:', error.message);
  try {
    await client.connect(transport, { timeout: 10_000 });
    assert.equal(client.getServerVersion()?.name, 'hosting23-mcp');
    const tools = [];
    let cursor;
    do {
      const page = await client.listTools(cursor ? { cursor } : undefined);
      tools.push(...page.tools);
      cursor = page.nextCursor;
    } while (cursor);
    for (const name of ['hosting23_sign_in', 'hosting23_list_services', 'hosting23_use_hosting', 'ecp_whoami', 'ecp_apps_deploy_step']) {
      assert.ok(tools.some((tool) => tool.name === name), `Missing ${name}`);
    }
    const hosting = await client.callTool({ name: 'hosting23_whoami', arguments: {} });
    assert.match(hosting.content[0].text, /not (signed in|connected)/i);
    const panel = await client.callTool({ name: 'ecp_whoami', arguments: {} });
    assert.equal(panel.isError, true);
    assert.match(panel.content[0].text, /No hosting service is open/);
    console.log(`MCP smoke test passed (${tools.length} tools).`);
  } finally {
    await transport.close();
    await rm(data, { recursive: true, force: true });
  }
}
