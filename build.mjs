import { build } from 'esbuild'; import { copyFileSync, cpSync, readdirSync, readFileSync, rmSync, mkdirSync, writeFileSync } from 'node:fs'; import { createHash } from 'node:crypto';
import { NOM } from './src/nom.js'; import { CONFIG } from './src/serveur-config.js'; import { MOT, NOM_DESSINE, SYMBOLE } from './src/logos.js'; import { voie } from './src/voie.js'; import { ecrirePages } from './src/pages.mjs';
// ESSAI=127.0.0.1 SORTIE=/tmp/x : version de test branchée sur le serveur local, jamais publiée.
const { ESSAI = '', SORTIE = 'docs' } = process.env, serveur = !!(CONFIG || ESSAI); if (ESSAI && SORTIE === 'docs') throw new Error('Une version de test ne va pas dans docs');
rmSync(SORTIE, { recursive: true, force: true }); mkdirSync(SORTIE, { recursive: true });
// La carte 3D et le PDF sont des morceaux à part, chargés à la demande : l'app s'ouvre aussi vite qu'avant.
const { metafile } = await build({ entryPoints: { app: 'src/main.js' }, metafile: true, bundle: true, splitting: true, chunkNames: '[name]-[hash]', minify: true, format: 'esm', target: 'safari16', outdir: SORTIE, loader: { '.webp': 'file' }, legalComments: 'linked', external: ['html2canvas', 'dompurify', 'canvg'], define: { 'process.env.NOM_ESSAI': JSON.stringify(process.env.NOM_ESSAI || ''), __ESSAI__: JSON.stringify(ESSAI), __SERVEUR__: String(serveur) } });
// Petit script lu avant la page : le thème choisi est là dès le premier affichage.
await build({ entryPoints: { avant: 'src/avant.js' }, define: { __SERVEUR__: String(serveur) }, bundle: true, minify: true, format: 'iife', target: 'safari16', outdir: SORTIE });
// Les textes anglais : un fichier à part, chargé seulement par qui a choisi l'anglais.
await build({ entryPoints: { en: 'src/anglais.js' }, bundle: true, minify: true, charset: 'utf8', format: 'iife', target: 'safari16', outdir: SORTIE });
await build({ entryPoints: { '3d': 'src/carte3d.css' }, bundle: true, minify: true, outdir: SORTIE });
copyFileSync('node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs', `${SORTIE}/carte3d-worker.js`);
for (const f of ['Inter_400Regular.ttf', 'Inter_700Bold.ttf']) copyFileSync(`src/polices/${f}`, `${SORTIE}/${f}`);
await build({ entryPoints: { app: 'src/app.css' }, bundle: true, minify: true, outdir: SORTIE, loader: { '.woff2': 'file', '.webp': 'file', '.svg': 'dataurl', '.woff': 'empty', '.png': 'dataurl' } });
for (const f of ['icone.svg', 'icone-180.png', 'icone-512.png', 'icone-pleine-512.png']) copyFileSync(`src/${f}`, `${SORTIE}/${f}`);
writeFileSync(`${SORTIE}/app.webmanifest`, JSON.stringify({ name: NOM, short_name: NOM, description: 'Des séjours en montagne qui restent là-haut.', lang: 'fr', start_url: './', scope: './', display: 'standalone', background_color: '#fbf7ee', theme_color: '#33564a', icons: [{ src: 'icone-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' }, { src: 'icone-pleine-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }, { src: 'icone.svg', sizes: 'any', type: 'image/svg+xml' }] }));
cpSync('circuits', `${SORTIE}/circuits`, { recursive: true }); // les circuits de la carte, relus chaque mois par .github/workflows/circuits.yml
writeFileSync(`${SORTIE}/.nojekyll`, ''); ecrirePages(SORTIE, NOM);
copyFileSync('src/polices/licences.txt', `${SORTIE}/polices-licences.txt`);
// Tout ce qu'il faut pour marcher sans réseau, morceaux à la demande compris.
const hors = readdirSync(SORTIE).filter(f => /\.(js|css|ttf|woff2|webp)$/.test(f) && f !== 'app.js' && f !== 'app.css' && f !== 'en.js');
// Les morceaux dont l'app a besoin tout de suite sont demandés avec la page, pas l'un après l'autre.
const besoin = new Set(), suivre = o => { for (const i of metafile.outputs[o]?.imports || []) if (i.kind === 'import-statement' && !i.external && !besoin.has(i.path)) { besoin.add(i.path); suivre(i.path); } }; suivre(Object.keys(metafile.outputs).find(o => o.endsWith('/app.js')));
const avance = [...besoin].map(o => `<link rel="modulepreload" href="${o.split('/').pop()}">`).join('');
// Une marque par version, portée par la page et ses fichiers : jamais l'ancienne page avec le nouveau code.
const page = readFileSync('src/index.html', 'utf8').replace('<link rel="stylesheet"', `${avance}<link rel="stylesheet"`).replaceAll('__NOM__', NOM).replace('__VOIE__', voie).replace('__MOT__', NOM === NOM_DESSINE ? MOT : `<span class="mot-texte">${NOM}</span>`).replace('__SYMBOLE__', SYMBOLE).replace('__SERVEUR_IMG__', serveur ? ' https://www.google.com/images/cleardot.gif' : '').replace('__SERVEUR_CSP__', serveur ? ' https://firestore.googleapis.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com' + (ESSAI ? ` http://${ESSAI}:9099 http://${ESSAI}:8085` : '') : ''), marque = createHash('sha1').update([...hors, page, ...['app.js', 'app.css', 'avant.js', 'en.js'].map(f => readFileSync(`${SORTIE}/${f}`, 'utf8'))].join()).digest('hex').slice(0, 10);
// Un repère oublié ou disparu affaiblirait les règles de sécurité de la page sans que rien ne se voie : on s'arrête.
for (const r of ['__SERVEUR_IMG__', '__SERVEUR_CSP__', '__MARQUE__', '__NOM__']) if (!readFileSync('src/index.html', 'utf8').includes(r)) throw new Error(`Repère ${r} absent de src/index.html`);
if (/__[A-Z_]+__/.test(page.replaceAll('__MARQUE__', marque))) throw new Error('Repère non rempli dans index.html');
writeFileSync(`${SORTIE}/index.html`, page.replaceAll('__MARQUE__', marque));
writeFileSync(`${SORTIE}/sw.js`, readFileSync('src/sw.js', 'utf8').replace("'__FICHIERS__'", JSON.stringify(hors).slice(1, -1)).replace("'__SIGNES__'", JSON.stringify(Object.fromEntries(hors.map(f => [f, createHash('sha1').update(readFileSync(`${SORTIE}/${f}`)).digest('hex').slice(0, 10)])))).replaceAll('__MARQUE__', marque));
