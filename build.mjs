import { build } from 'esbuild'; import { copyFileSync, rmSync, mkdirSync, writeFileSync } from 'node:fs';
rmSync('docs', { recursive: true, force: true }); mkdirSync('docs');
await build({ entryPoints: { app: 'src/main.js' }, bundle: true, minify: true, format: 'esm', target: 'safari16', outdir: 'docs', legalComments: 'linked' });
await build({ entryPoints: { app: 'src/style.css' }, bundle: true, minify: true, outdir: 'docs', loader: { '.woff2': 'file', '.woff': 'empty', '.png': 'dataurl' } });
for (const f of ['index.html', 'icone.svg']) copyFileSync(`src/${f}`, `docs/${f}`);
writeFileSync('docs/.nojekyll', '');
