// Réunit les mesures de mesurer-massifs.mjs et écrit src/massifs.js. node scripts/ecrire-massifs.mjs <dossier de réserve>
import fs from 'node:fs'; import path from 'node:path'; import candidats from './massifs-candidats.mjs';
const [,, reserve = '/tmp/massifs'] = process.argv, faits = Object.assign({}, ...fs.readdirSync(reserve).filter(f => /^mesures.*\.json$/.test(f)).map(f => JSON.parse(fs.readFileSync(path.join(reserve, f)))));
// Une note ne compte que si des séjours respectent vraiment les critères : ni variante, ni résultat unique.
// Un massif dont la nouvelle mesure a échoué garde celle d'avant.
const avant = new Map((fs.existsSync('src/massifs.js') ? fs.readFileSync('src/massifs.js', 'utf8') : '').split('\n').map(x => [x.match(/lieu: ("[^"]*")/)?.[1], x]));
const note = x => (x?.n && x.nb >= 2 && !x.variante ? [x.n, x.beaute, x.calme, x.haut, x.refuges] : null), l = [], non = [];
for (const c of candidats) { const o = faits[`${c.pays}|${c.lieu}`], n = o?.essais ? Object.fromEntries(['e2', 'e4', 'e7', 'd3', 'h3'].map(k => [k, note(o.essais[k])])) : {}; if (!o?.clim || !Object.values(n).some(Boolean)) { const v = !o?.clim && avant.get(JSON.stringify(c.lieu)); if (v) { l.push(v); continue; } non.push(`${c.pays} ${c.lieu} : ${o?.erreur || (o ? 'aucun séjour' : 'pas mesuré')}`); continue; } l.push(`  { pays: ${JSON.stringify(c.pays)}, nom: ${JSON.stringify(c.massif)}, lieu: ${JSON.stringify(c.lieu)}, coord: ${JSON.stringify(c.coord)}, alt: ${o.alt}, notes: ${JSON.stringify(n)}, clim: ${JSON.stringify(o.clim)} },`); }
fs.writeFileSync('src/massifs.js', `// Écrit par scripts/ecrire-massifs.mjs : ne pas modifier à la main.
// notes : [ensemble, beauté, calme, % en hauteur, refuges sur 10] pour 2, 4 et 7 jours l'été (e2, e4, e7), 3 jours tranquilles (d3), 3 jours l'hiver (h3). null : rien de satisfaisant sur place.
// clim : par dizaine de jours depuis le 1er janvier, [% de jours au sec et sans vent fort, minimum, maximum], à l'altitude \`alt\`. Données Open-Meteo, CC BY 4.0.
export const MASSIFS = [\n${l.join('\n')}\n];\n`); console.log(`${l.length} massifs gardés, ${non.length} écartés\n${non.join('\n')}`);
