// Prépare les circuits connus à l'avance : l'app lit de petits fichiers sur le site, sans attendre un serveur public saturé.
// Appelé par .github/workflows/circuits.yml, une fois par mois. S'arrête sans rien changer si le résultat est douteux. Entrées : extraits d'OpenStreetMap filtrés par osmium.
import { execFileSync } from 'node:child_process'; import { createHash } from 'node:crypto'; import { createReadStream, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'; import { createInterface } from 'node:readline';
import { caseDe, casesAutour, PAS, plier } from '../src/circuits.js'; import { cumul } from '../src/geo.js'; import { coder, simplifier } from '../src/groupe.js'; import { MASSIFS } from '../src/massifs.js'; import { enchainer } from '../src/parcours.js';
const clair = s => s.replace(/%([0-9a-f]+)%/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)));
// Une ligne OPL : une lettre et un numéro, puis des champs repérés par leur première lettre.
export function lireOpl(ligne) {
  const [tete, ...champs] = ligne.split(' '), x = { type: tete[0], id: +tete.slice(1), tags: {} };
  for (const c of champs) { const v = c.slice(1); if (!v) continue; if (c[0] === 'T') for (const p of v.split(',')) { const i = p.indexOf('='); x.tags[clair(p.slice(0, i))] = clair(p.slice(i + 1)); }
    else if (c[0] === 'N') x.pts = v.split(',').map(n => n.match(/x(-?[\d.]+)y(-?[\d.]+)$/)).filter(Boolean).map(m => [+m[1], +m[2]]);
    else if (c[0] === 'M') x.membres = v.split(',').map(m => { const i = m.indexOf('@'); return { type: m[0], id: +m.slice(1, i), role: clair(m.slice(i + 1)) }; });
    else if (c[0] === 'x' && x.type === 'n') x.lon = +v; else if (c[0] === 'y' && x.type === 'n') x.lat = +v; }
  return x;
}
const GENRES = t => (/^(peak|volcano)$/.test(t.natural) ? 'sommet' : t.natural === 'saddle' || t.mountain_pass === 'yes' ? 'col' : t.natural === 'water' ? 'lac' : /^(alpine_hut|wilderness_hut)$/.test(t.tourism) ? 'refuge' : /^(village|hamlet)$/.test(t.place) ? 'village' : null);
export async function lire(lignes) {
  const voies = new Map(), relations = [], lieux = [];
  for await (const l of lignes) { if (!l) continue; const x = lireOpl(l); if (x.type === 'r') { if (/^(hiking|foot|running|walking)$/.test(x.tags.route)) relations.push(x); continue; } if (x.type === 'w' && x.pts?.length > 1) voies.set(x.id, x.pts);
    const g = x.tags.name && GENRES(x.tags), p = x.type === 'n' ? [x.lon, x.lat] : x.pts?.[0]; if (g && p) lieux.push([x.tags.name.slice(0, 60), g, +p[0].toFixed(4), +p[1].toFixed(4)]); }
  const circuits = [];
  for (const { id, tags: t, membres = [] } of relations) {
    const m = membres.filter(m => m.type === 'w' && !/^(alternat|excursion|approach|connection)/.test(m.role)); if (!(t.name || t.ref) || !m.length || m.some(x => !voies.has(x.id))) continue; // incomplet : pas de demi-tracé
    let lignes = m.map(x => simplifier(voies.get(x.id), 6)); const p = lignes.flat(), X = p.map(q => q[0]), Y = p.map(q => q[1]), bas = Math.min, haut = Math.max, a = X.reduce((r, v) => bas(r, v)), b = X.reduce((r, v) => haut(r, v)), c = Y.reduce((r, v) => bas(r, v)), d = Y.reduce((r, v) => haut(r, v)), t2 = haut((d - c) * 111, (b - a) * 111 * Math.cos(c * Math.PI / 180));
    const total = lignes.reduce((s, l) => s + cumul(l).at(-1), 0); if (t2 < .3 || t2 > 25 || total < 1000) continue; // liaison ou grande traversée
    const suite = enchainer(lignes); if (cumul(suite).at(-1) > .98 * total) lignes = [simplifier(suite, 6)]; else { const i = lignes.findIndex(l => [l[0], l.at(-1)].some(q => String(q) === String(suite[0]))); lignes.unshift(...lignes.splice(i, 1)); }
    circuits.push(plier({ id, nom: (t.name || t.ref).slice(0, 120), ref: t.ref || null, km: parseFloat(String(t.distance || '').replace(',', '.')) || null, gestion: t.operator || null, course: t.route === 'running', de: t.from || null, vers: t.to || null, depart: suite[0], trace: lignes.map(coder).join(' ') }));
  }
  return { circuits, lieux };
}
// Les cases à préparer : toute la France, et les alentours de chaque massif proposé par l'app. Une case de plus tout autour, marquée « bord » : elle complète, sans prétendre être entière.
export function cases(france, massifs = MASSIFS) {
  const c = new Set(france), tout = new Set(); for (const m of massifs) for (const k of casesAutour(m.coord, 25)) c.add(k); for (const k of c) { const [x, y] = k.split('_').map(Number); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) tout.add(`${x + a}_${y + b}`); }
  return { coeur: c, tout };
}
// Des blocs de 3 degrés au plus : chacun tient en mémoire.
export const blocs = tout => { const l = new Map(); for (const k of tout) { const [x, y] = k.split('_').map(Number), b = `${Math.floor(x / 12)}_${Math.floor(y / 12)}`, v = l.get(b) || [Infinity, Infinity, -Infinity, -Infinity]; l.set(b, [Math.min(v[0], x), Math.min(v[1], y), Math.max(v[2], x + 1), Math.max(v[3], y + 1)]); } return [...l].map(([nom, v]) => ({ nom, bbox: v.map(n => n * PAS) })); };
// Range dans `tas` ce qui part des cases voulues et du bloc.
export function verser(tas, { circuits, lieux }, tout, bloc = null) {
  const la = (x, y) => { const k = caseDe(x, y); if (!tout.has(k) || (bloc && k.split('_').map(n => Math.floor(n / 12)).join('_') !== bloc)) return null; return (tas[k] ||= { c: [], l: [] }); };
  for (const c of circuits) la(c[8], c[9])?.c.push(c); for (const l of lieux) la(l[2], l[3])?.l.push(l);
}
export function ranger(tas, { coeur, tout }, le) {
  // Toujours le même ordre : un fichier qui n'a pas changé garde son empreinte, et personne ne le retélécharge. Empreinte vide : rien ici, et c'est normal.
  const fichiers = {}, tuiles = {}; for (const k of [...tout].sort()) { const c = tas[k]; if (!c) { tuiles[k] = ''; continue; } c.c.sort((a, b) => a[0] - b[0]); c.l = [...new Map(c.l.map(l => [l.join(), l])).entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(x => x[1]); fichiers[k] = JSON.stringify(c); tuiles[k] = createHash('sha1').update(fichiers[k]).digest('hex').slice(0, 8); }
  return { index: { le, nb: Object.values(tas).reduce((t, c) => t + c.c.length, 0), bords: [...tout].filter(k => !coeur.has(k)).sort(), tuiles }, fichiers };
}
// Le résultat remplace l'ancien seulement s'il est crédible : ni vide, ni coupé, ni amputé d'un pays.
const TEMOINS = [[6.07, 45.09, 'Alpe d’Huez'], [6.87, 45.92, 'Chamonix'], [0, 42.74, 'Gavarnie'], [2.35, 48.85, 'Paris'], [11.76, 46.56, 'Val Gardena'], [-3.36, 36.96, 'Sierra Nevada'], [8.8, 61.5, 'Jotunheimen'], [20.2, 49.14, 'Tatras'], [24.7, 45.6, 'Făgăraș'], [23.45, 42.2, 'Rila'], [-5.1, 56.7, 'Lochaber'], [137.6, 36.2, 'Alpes japonaises']];
export function souci(neuf, avant, temoins = TEMOINS) {
  const pleines = x => Object.values(x.tuiles).filter(Boolean).length; if (neuf.nb < 300) return `seulement ${neuf.nb} circuits`; if (avant && neuf.nb < .85 * avant.nb) return `${neuf.nb} circuits au lieu de ${avant.nb}`;
  if (avant && pleines(neuf) < .95 * pleines(avant)) return 'des secteurs entiers ont disparu'; const vide = temoins.find(([x, y]) => !neuf.tuiles[caseDe(x, y)]); return vide ? `rien autour de ${vide[2]}` : null;
}
const lignesDe = f => createInterface({ input: createReadStream(f), crlfDelay: Infinity });
if (import.meta.url === `file://${process.argv[1]}`) {
  const [, , quoi, source, travail] = process.argv;
  // 1. Les cases habitées d'un extrait de la France, d'après ses villages.
  if (quoi === 'cases') { const l = new Set(); for await (const x of lignesDe(source)) { const n = lireOpl(x); if (n.type === 'n' && n.lon != null) l.add(caseDe(n.lon, n.lat)); } writeFileSync(travail, JSON.stringify([...l])); }
  // 2. Tout ranger. `source` : l'extrait filtré et réuni ; `travail` : le dossier des cases-*.json, où l'on découpe aussi.
  if (quoi === 'ranger') {
    const c = cases(readdirSync(travail).filter(f => /^cases-.*\.json$/.test(f)).flatMap(f => JSON.parse(readFileSync(`${travail}/${f}`, 'utf8')))), l = blocs(c.tout), tas = {}, osmium = (...a) => execFileSync('osmium', a, { stdio: ['ignore', 'ignore', 'inherit'] });
    // Des numéros de points et de chemins serrés, et vingt blocs à la fois : sinon la mémoire de la machine ne suffit pas. Les relations gardent leur numéro.
    const serre = `${travail}/serre.pbf`; osmium('renumber', '-t', 'node', '-t', 'way', source, '-o', serre, '--overwrite'); rmSync(source);
    for (let i = 0; i < l.length; i += 20) {
      writeFileSync(`${travail}/blocs.json`, JSON.stringify({ directory: travail, extracts: l.slice(i, i + 20).map(b => ({ output: `bloc-${b.nom}.pbf`, bbox: b.bbox })) })); osmium('extract', '-c', `${travail}/blocs.json`, '-s', 'smart', '-S', 'types=any', '--overwrite', serre);
      for (const { nom } of l.slice(i, i + 20)) { const f = `${travail}/bloc-${nom}`; osmium('add-locations-to-ways', `${f}.pbf`, '-f', 'opl,add_metadata=false', '-o', `${f}.opl`, '--overwrite'); verser(tas, await lire(lignesDe(`${f}.opl`)), c.tout, nom); for (const x of ['.pbf', '.opl']) rmSync(f + x); }
      console.log(`${Math.min(l.length, i + 20)} blocs sur ${l.length}`);
    }
    const avant = existsSync('circuits/index.json') ? JSON.parse(readFileSync('circuits/index.json', 'utf8')) : null, r = ranger(tas, c, new Date().toISOString().slice(0, 10)), non = souci(r.index, avant); console.log(`${r.index.nb} circuits, ${Object.keys(r.fichiers).length} fichiers, ${Math.round(Object.values(r.fichiers).reduce((t, x) => t + x.length, 0) / 1000)} ko`);
    if (non) { console.error(`Résultat douteux, les anciens circuits restent : ${non}`); process.exit(1); }
    rmSync('circuits', { recursive: true, force: true }); mkdirSync('circuits'); for (const [k, t] of Object.entries(r.fichiers)) writeFileSync(`circuits/${k}.json`, t); writeFileSync('circuits/index.json', JSON.stringify(r.index));
  }
}
