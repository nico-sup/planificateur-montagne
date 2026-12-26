import { build } from 'esbuild'; import { copyFileSync, readFileSync, rmSync, mkdirSync, writeFileSync } from 'node:fs';
import { NOM } from './src/nom.js';
rmSync('docs', { recursive: true, force: true }); mkdirSync('docs');
await build({ entryPoints: { app: 'src/main.js' }, bundle: true, minify: true, format: 'esm', target: 'safari16', outdir: 'docs', legalComments: 'linked' });
await build({ entryPoints: { app: 'src/style.css' }, bundle: true, minify: true, outdir: 'docs', loader: { '.woff2': 'file', '.woff': 'empty', '.png': 'dataurl' } });
// Silhouette réelle du Grand Paradis, calculée depuis le relief (voir src/cretes.json).
const cretes = JSON.parse(readFileSync('src/cretes.json')).map((d, i) => `<path class="c${i + 1}" d="${d}"/>`).join('');
writeFileSync('docs/index.html', readFileSync('src/index.html', 'utf8').replaceAll('__NOM__', NOM).replace('__CRETES__', cretes));
for (const f of ['icone.svg', 'icone-180.png', 'icone-512.png', 'sw.js']) copyFileSync(`src/${f}`, `docs/${f}`);
writeFileSync('docs/app.webmanifest', JSON.stringify({ name: NOM, short_name: NOM, description: 'Des séjours en montagne qui restent là-haut.', lang: 'fr', start_url: './', scope: './', display: 'standalone', background_color: '#f4f6fd', theme_color: '#ff7a4d', icons: [{ src: 'icone-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' }, { src: 'icone.svg', sizes: 'any', type: 'image/svg+xml' }] }));
writeFileSync('docs/.nojekyll', '');
