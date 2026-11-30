// Build the extension into dist/ (bundles the Firebase SDK; MV3 forbids remote code).
import { build } from 'esbuild';
import { cpSync, mkdirSync, rmSync } from 'node:fs';

rmSync('dist', { recursive: true, force: true });
mkdirSync('dist');
await build({
  entryPoints: ['src/sidepanel.js', 'src/content.js', 'src/background.js', 'src/permission.js'],
  bundle: true, format: 'iife', target: 'chrome139', outdir: 'dist', minify: false, logLevel: 'info',
});
for (const f of ['manifest.json', 'sidepanel.html', 'sidepanel.css', 'permission.html']) cpSync(`src/${f}`, `dist/${f}`);
console.log('built dist/');
