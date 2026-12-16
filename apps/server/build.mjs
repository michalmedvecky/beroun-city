// Bundles the server into dist/main.js. Workspace packages (@beroun/*) are
// bundled in, because they ship TypeScript sources; npm dependencies stay external.
import { readFileSync, rmSync } from 'node:fs';
import { build } from 'esbuild';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
rmSync(new URL('./dist', import.meta.url), { recursive: true, force: true });
const external = Object.keys(pkg.dependencies ?? {}).filter((name) => !name.startsWith('@beroun/'));

await build({
  entryPoints: ['src/main.ts'],
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  outfile: 'dist/main.js',
  sourcemap: true,
  external,
  logLevel: 'warning',
});
