import { execFileSync } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { verifyBundle } from './verify.mjs';

const source = fileURLToPath(new URL('.', import.meta.url));
const hostingRepo = resolve(process.argv[2] ?? join(source, '../../../../hosting23.com'));
const workspace = join(hostingRepo, 'src');
const app = join(workspace, 'apps/mcp');
const outputRoot = resolve(process.argv[3] ?? join(source, '../dist'));
const pnpm = process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm';

execFileSync(pnpm, ['--dir', workspace, '--filter', 'hosting23-mcp', 'build'], { stdio: 'inherit' });

const requireFromApp = createRequire(join(app, 'package.json'));
// Reuse the bundler already installed and pinned by the Hosting23 workspace's Vite toolchain.
const requireFromVitest = createRequire(requireFromApp.resolve('vitest/package.json'));
const requireFromVite = createRequire(requireFromVitest.resolve('vite/package.json'));
const { build } = requireFromVite('esbuild');
const manifest = JSON.parse(await readFile(join(source, 'plugin.json'), 'utf8'));

await mkdir(outputRoot, { recursive: true });
const output = await mkdtemp(join(outputRoot, 'hosting23-chatgpt-'));
const plugin = join(output, 'plugins', manifest.name);
const server = join(plugin, 'server');
const marketplace = join(output, '.agents/plugins');

try {
  await mkdir(join(plugin, 'assets'), { recursive: true });
  for (const file of ['plugin.json', 'mcp.json', 'PRIVACY.md', 'skills']) {
    await cp(join(source, file), join(plugin, file), { recursive: true });
  }
  await cp(join(source, '../hosting23-plugin/.claude-plugin/icon.png'), join(plugin, 'assets/icon.png'));
  await cp(join(source, '../LICENSE'), join(plugin, 'LICENSE'));

  const { metafile } = await build({
    absWorkingDir: app,
    entryPoints: ['dist/index.js'],
    outfile: join(server, 'dist/index.js'),
    bundle: true,
    platform: 'node',
    target: 'node20',
    format: 'esm',
    banner: { js: 'import { createRequire as bundleRequire } from "node:module";\nconst require = bundleRequire(import.meta.url);' },
    legalComments: 'eof',
    metafile: true,
  });
  const { name, version } = requireFromApp('./package.json');
  await writeFile(join(server, 'package.json'), JSON.stringify({ name, version, type: 'module' }, null, 2) + '\n');
  await copyNotices(metafile.inputs);

  await verifyBundle(plugin, requireFromApp);

  await mkdir(marketplace, { recursive: true });
  await writeFile(join(marketplace, 'marketplace.json'), JSON.stringify({
    name: 'hosting23-local',
    interface: { displayName: 'Hosting23' },
    plugins: [{
      name: manifest.name,
      source: { source: 'local', path: `./plugins/${manifest.name}` },
      policy: { installation: 'AVAILABLE', authentication: 'ON_USE' },
      category: 'Productivity',
    }],
  }, null, 2) + '\n');

  const archive = join(output, `${manifest.name}-${manifest.version}.zip`);
  execFileSync('zip', ['-qr', archive, '.'], { cwd: plugin });
  console.log(`Plugin: ${plugin}\nMarketplace: ${output}\nZIP: ${archive}`);
} catch (error) {
  await rm(output, { recursive: true, force: true });
  throw error;
}

async function copyNotices(inputs) {
  const packages = new Set();
  for (const input of Object.keys(inputs)) {
    // esbuild reports the real path behind each pnpm link. Use the innermost package root.
    const match = resolve(app, input).match(/^(.*[\\/]node_modules[\\/](?:@[^\\/]+[\\/])?[^\\/]+)[\\/]/);
    if (match) packages.add(match[1]);
  }
  for (const folder of packages) {
    const { name, version } = JSON.parse(await readFile(join(folder, 'package.json'), 'utf8'));
    const files = (await readdir(folder, { withFileTypes: true }))
      .filter((entry) => entry.isFile() && /^(licen[cs]es?|notice|copying)([._-]|$)/i.test(entry.name));
    for (const file of files) {
      const destination = join(server, 'notices', `${name}@${version}`);
      await mkdir(destination, { recursive: true });
      await cp(join(folder, file.name), join(destination, file.name));
    }
  }
}
