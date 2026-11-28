// Bundles the interface into dist/ (app.js, app.css, fonts, pages, assets).
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.join(root, 'src');
const dist = path.join(root, 'dist');
const tabler = path.join(root, 'node_modules/@tabler/icons-webfont/dist');

// Icon font: keep the class rules, point @font-face at one local woff2 file.
let css = fs.readFileSync(path.join(tabler, 'tabler-icons.css'), 'utf8');
css = css.replace(/@font-face\s*{[^}]*}/g, '');
fs.mkdirSync(path.join(src, 'css/fonts'), { recursive: true });
fs.copyFileSync(path.join(tabler, 'fonts/tabler-icons.woff2'), path.join(src, 'css/fonts/tabler-icons.woff2'));
fs.writeFileSync(path.join(src, 'css/icons.css'),
  `@font-face{font-family:"tabler-icons";font-style:normal;font-weight:400;src:url("./fonts/tabler-icons.woff2") format("woff2");}\n${css}`);

fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });

await build({
  entryPoints: { app: path.join(src, 'js/main.js') },
  bundle: true, format: 'iife', target: 'chrome120', minify: true, outdir: dist, legalComments: 'none',
});
await build({
  entryPoints: { app: path.join(src, 'css/app.css') },
  bundle: true, minify: true, outdir: dist, loader: { '.woff2': 'file', '.woff': 'file', '.ttf': 'file' },
  assetNames: 'fonts/[name]-[hash]', legalComments: 'none',
});
for (const f of ['index.html', 'report.html']) fs.copyFileSync(path.join(src, f), path.join(dist, f));
fs.cpSync(path.join(root, 'assets'), path.join(dist, 'assets'), { recursive: true });
console.log('UI built ->', path.relative(root, dist));
