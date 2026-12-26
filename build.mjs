import { build } from 'esbuild'; import { copyFileSync, readdirSync, readFileSync, rmSync, mkdirSync, writeFileSync } from 'node:fs'; import { createHash } from 'node:crypto';
import { NOM } from './src/nom.js'; import { decors } from './src/decors.js';
rmSync('docs', { recursive: true, force: true }); mkdirSync('docs');
// La carte 3D et le PDF sont des morceaux à part, chargés à la demande : l'app s'ouvre aussi vite qu'avant.
await build({ entryPoints: { app: 'src/main.js' }, bundle: true, splitting: true, chunkNames: '[name]-[hash]', minify: true, format: 'esm', target: 'safari16', outdir: 'docs', legalComments: 'linked', external: ['html2canvas', 'dompurify', 'canvg'] });
// Petit script lu avant la page : l'univers choisi est là dès le premier affichage.
await build({ entryPoints: { avant: 'src/avant.js' }, bundle: true, minify: true, format: 'iife', target: 'safari16', outdir: 'docs' });
await build({ entryPoints: { '3d': 'src/carte3d.css' }, bundle: true, minify: true, outdir: 'docs' });
copyFileSync('node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs', 'docs/carte3d-worker.js');
for (const f of ['Inter_400Regular.ttf', 'Inter_700Bold.ttf']) copyFileSync(`src/polices/${f}`, `docs/${f}`);
await build({ entryPoints: { app: 'src/app.css' }, bundle: true, minify: true, outdir: 'docs', loader: { '.woff2': 'file', '.woff': 'empty', '.png': 'dataurl' } });
// Silhouette réelle du Grand Paradis, calculée depuis le relief (voir src/cretes.json).
const traces = JSON.parse(readFileSync('src/cretes.json')), hauteur = (k, x) => { const n = traces[k].match(/-?\d+\.?\d*/g).map(Number); let m = 0; for (let i = 2; i < n.length - 2; i += 2) if (Math.abs(n[i] - x) < Math.abs(n[m] - x) || !m) m = i; return n[m + 1]; };
const d = decors(hauteur), c = traces.map((t, i) => `<path class="c${i + 1}" d="${t}"/>`), cretes = d.ciel + c[0] + d.milieu + c[1] + c[2] + c[3] + d.avant + d.devant;
for (const f of ['icone.svg', 'icone-180.png', 'icone-512.png', 'icone-pleine-512.png']) copyFileSync(`src/${f}`, `docs/${f}`);
writeFileSync('docs/app.webmanifest', JSON.stringify({ name: NOM, short_name: NOM, description: 'Des séjours en montagne qui restent là-haut.', lang: 'fr', start_url: './', scope: './', display: 'standalone', background_color: '#f4f6fd', theme_color: '#ff7a4d', icons: [{ src: 'icone-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' }, { src: 'icone-pleine-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }, { src: 'icone.svg', sizes: 'any', type: 'image/svg+xml' }] }));
writeFileSync('docs/.nojekyll', '');
writeFileSync('docs/polices-licences.txt', ['almendra', 'fondamento', 'chakra-petch'].map(f => `${f}\n\n${readFileSync(`node_modules/@fontsource/${f}/LICENSE`, 'utf8')}`).join('\n\n----\n\n'));
// Tout ce qu'il faut pour marcher sans réseau, morceaux à la demande compris.
const hors = readdirSync('docs').filter(f => /\.(js|css|ttf|woff2)$/.test(f) && f !== 'app.js' && f !== 'app.css');
// Une marque par version, portée par la page et ses fichiers : jamais l'ancienne page avec le nouveau code.
const page = readFileSync('src/index.html', 'utf8').replaceAll('__NOM__', NOM).replace('__CRETES__', cretes), marque = createHash('sha1').update([...hors, page, ...['app.js', 'app.css', 'avant.js'].map(f => readFileSync(`docs/${f}`, 'utf8'))].join()).digest('hex').slice(0, 10);
writeFileSync('docs/index.html', page.replaceAll('__MARQUE__', marque));
writeFileSync('docs/sw.js', readFileSync('src/sw.js', 'utf8').replace("'__FICHIERS__'", JSON.stringify(hors).slice(1, -1)).replace('__MARQUE__', marque));
