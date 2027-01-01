// Prépare les circuits connus à l'avance : l'app lit de petits fichiers sur le site, sans attendre un serveur public saturé.
// Appelé par .github/workflows/circuits.yml, une fois par mois. S'arrête sans rien changer si le résultat est douteux. Entrées : extraits d'OpenStreetMap filtrés par osmium.
import { execFileSync } from 'node:child_process'; import { createHash } from 'node:crypto'; import { createReadStream, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'; import { createInterface } from 'node:readline';
import { caseDe, casesAutour, PAS, plier } from '../src/circuits.js'; import { cumul, distance } from '../src/geo.js'; import { coder, lireTrace, simplifier } from '../src/groupe.js'; import { MASSIFS } from '../src/massifs.js'; import { diteBoucle, enchainer, estBoucle } from '../src/parcours.js';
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
// Ce que l'app sait montrer : à pied, en via ferrata, à ski de randonnée, en raquettes, à ski de fond. Le vélo et le ski de piste restent dehors.
const genreDe = t => (t.highway === 'via_ferrata' || t.route === 'via_ferrata' ? 'ferrata' : /skitour/.test(t['piste:type']) ? 'skirando' : /nordic/.test(t['piste:type']) ? 'skifond' : /^(hike|snowshoe)$/.test(t['piste:type']) || t.route === 'snowshoe' ? 'raquettes' : /^(hiking|foot|running|walking)$/.test(t.route) ? '' : null);
const tailleDe = lignes => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const l of lignes) for (const [x, y] of l) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); } return Math.max((d - b) * 111, (c - a) * 111 * Math.cos(b * Math.PI / 180)); }, long = lignes => lignes.reduce((s, l) => s + cumul(l).at(-1), 0), net = s => String(s).slice(0, 120);
// Des centaines de tronçons mis bout à bout par leurs extrémités communes, sans tout comparer.
export function chaines(lignes) {
  const bouts = new Map(), pris = new Set(), cle = p => p.join(), noter = (k, i) => bouts.get(k)?.push(i) ?? bouts.set(k, [i]); lignes.forEach((l, i) => { noter(cle(l[0]), i); noter(cle(l.at(-1)), i); }); const out = [];
  const suivant = p => bouts.get(cle(p)).find(i => !pris.has(i));
  for (let i = 0; i < lignes.length; i++) { if (pris.has(i)) continue; pris.add(i); let l = [...lignes[i]]; for (const sens of [0, 1]) { for (let k; (k = suivant(l.at(-1))) != null;) { pris.add(k); const m = lignes[k]; l = l.concat((cle(m[0]) === cle(l.at(-1)) ? m : [...m].reverse()).slice(1)); } if (!sens) l.reverse(); } out.push(l); }
  return out;
}
// Un long tracé, rangé case par case : chaque morceau garde un point dans la case d'à côté, pour qu'aucun trou ne se voie.
export function decouper(lignes) {
  const out = {}; for (const l of lignes) { let m = [l[0]], k = caseDe(...l[0]); for (let i = 1; i < l.length; i++) { const n = caseDe(...l[i]); m.push(l[i]); if (n !== k) { (out[k] ||= []).push(m); m = [l[i - 1], l[i]]; k = n; } } if (m.length > 1) (out[k] ||= []).push(m); } return out;
}
// Les pistes de ski de fond sans nom : celles qui se touchent forment un seul domaine. Un très grand réseau est partagé par case.
export function domaines(voies) {
  const chef = voies.map((_, i) => i), tete = i => { while (chef[i] !== i) i = chef[i] = chef[chef[i]]; return i; }, vu = new Map(); voies.forEach((v, i) => { for (const p of v.pts) { const k = p.join(); if (vu.has(k)) chef[tete(i)] = tete(vu.get(k)); else vu.set(k, i); } });
  const par = (l, cle) => { const m = new Map(); l.forEach(v => { const k = cle(v); (m.get(k) || m.set(k, []).get(k)).push(v); }); return [...m.values()]; }, rang = new Map(voies.map((v, i) => [v, i]));
  return par(voies, v => tete(rang.get(v))).flatMap(l => (tailleDe(l.map(v => v.pts)) > 25 ? par(l, v => caseDe(...v.pts[0])) : [l])).map(l => ({ id: Math.min(...l.map(v => v.id)), genre: 'skifond', nom: '', tags: {}, pts: l.map(v => v.pts) }));
}
// Les parkings ouverts à tous, seulement ceux qui servent à un tracé : à quelques centaines de mètres au plus.
const garable = t => t.amenity === 'parking' && !/^(private|no|customers|permit|employees|residents)$/.test(t.access || '') && !/^(underground|multi-storey|street_side|lane|rooftop)$/.test(t.parking || '');
const MAILLE = .003, maille = (x, y) => `${Math.floor(x / MAILLE / 1.4)}_${Math.floor(y / MAILLE)}`;
export function parkingsUtiles(parkings, traces) {
  const pres = new Set(); for (const l of traces) l.forEach((p, i) => { const q = l[i - 1] || p, n = Math.ceil(distance(p, q) / 250) || 1; for (let k = 0; k < n; k++) { const x = p[0] + (q[0] - p[0]) * k / n, y = p[1] + (q[1] - p[1]) * k / n; pres.add(maille(x, y)); } });
  return parkings.filter(([x, y]) => [-1, 0, 1].some(a => [-1, 0, 1].some(b => pres.has(maille(x + a * MAILLE * 1.4, y + b * MAILLE)))));
}
export async function lire(lignes) {
  const garages = [];
  const voies = new Map(), relations = [], lieux = [], seules = [];
  for await (const l of lignes) { if (!l) continue; const x = lireOpl(l); if (x.tags.amenity === 'parking') { if (x.type === 'w' && x.pts?.length > 1) voies.set(x.id, x.pts); /* un circuit peut le traverser : sans lui, il passerait pour incomplet */ const q = x.type === 'n' ? [x.lon, x.lat] : x.pts?.length && x.pts.reduce((s, p) => [s[0] + p[0] / x.pts.length, s[1] + p[1] / x.pts.length], [0, 0]); if (q && q[0] != null && garable(x.tags)) garages.push([+q[0].toFixed(4), +q[1].toFixed(4), ...(x.tags.name ? [x.tags.name.slice(0, 60)] : [])]); continue; } if (x.type === 'r') { if (genreDe(x.tags) != null) relations.push(x); continue; } if (x.type === 'w' && x.pts?.length > 1) { voies.set(x.id, x.pts); if (genreDe(x.tags)) seules.push(x); }
    const g = x.tags.name && GENRES(x.tags), p = x.type === 'n' ? [x.lon, x.lat] : x.pts?.[0]; if (g && p) lieux.push([x.tags.name.slice(0, 60), g, +p[0].toFixed(4), +p[1].toFixed(4)]); }
  const circuits = [], grands = [], dedans = new Set();
  const ajouter = (id, t, genre, lignes, mini) => {
    const total = long(lignes); if (total < mini) return; const suite = enchainer(lignes); if (cumul(suite).at(-1) > .98 * total) lignes = [simplifier(suite, 6)]; else { const i = lignes.findIndex(l => [l[0], l.at(-1)].some(q => String(q) === String(suite[0]))); lignes.unshift(...lignes.splice(i, 1)); }
    circuits.push(plier({ id, nom: t.name || t.ref ? net(t.name || t.ref) : null, ref: t.ref || null, km: parseFloat(String(t.distance || '').replace(',', '.')) || +(total / 1000).toFixed(1), gestion: t.operator || null, course: t.route === 'running', de: t.from || null, vers: t.to || null, depart: suite[0], trace: lignes.map(coder).join(' '), genre }));
  };
  for (const { id, tags: t, membres = [] } of relations) {
    t.name ||= t['piste:name'];
    const m = membres.filter(m => m.type === 'w' && !/^(alternat|excursion|approach|connection)/.test(m.role)), la = m.filter(x => voies.has(x.id)), genre = genreDe(t); if (!(t.name || t.ref) || !la.length) continue; if (genre) for (const x of la) dedans.add(x.id);
    const brut = la.map(x => voies.get(x.id)), taille = tailleDe(brut); if (taille < .3) continue;
    if (taille <= 25) { if (la.length === m.length) ajouter(id, t, genre, brut.map(l => simplifier(l, 6)), 1000); continue; } // incomplet : pas de demi-tracé
    // Grande randonnée ou traversée : elle ne part pas d'ici, elle y passe. Seuls les morceaux des environs sont lus.
    const km = parseFloat(String(t.distance || '').replace(',', '.')) || Math.round(long(brut) / 1000), lignes = chaines([...new Set(la.map(x => x.id))].map(i => voies.get(i))).map(l => simplifier(l, 12));
    for (const [k, l] of Object.entries(decouper(lignes))) grands.push([k, [id, net(t.name || t.ref), t.ref || null, km, t.operator || null, genre, t.from || null, t.to || null, l.map(coder).join(' ')]]);
  }
  // Via ferrata et ski de randonnée dessinés sans relation : les voisins du même nom forment un seul tracé. Sans nom, seule une via ferrata compte.
  const tas = [], rangs = new Map(), fond = []; for (const x of seules) { if (dedans.has(x.id)) continue; const genre = genreDe(x.tags), nom = x.tags['piste:name'] || (genre === 'skifond' && x.tags.highway ? '' : x.tags.name) || ''; if (!nom && genre === 'skifond') fond.push(x); if (!nom && genre !== 'ferrata') continue; const cle = `${genre}|${nom}`, pareils = rangs.get(cle) || rangs.set(cle, []).get(cle), pres = t => t.bouts.some(a => [x.pts[0], x.pts.at(-1)].some(b => distance(a, b) < 400)), l = pareils.filter(pres), t = l[0] || { id: x.id, genre, nom, tags: x.tags, bouts: [], pts: [] }; if (!l.length) pareils.push(t); for (const u of l.slice(1)) { t.bouts.push(...u.bouts); t.pts.push(...u.pts); pareils.splice(pareils.indexOf(u), 1); } t.bouts.push(x.pts[0], x.pts.at(-1)); t.pts.push(x.pts); }
  tas.push(...[...rangs.values()].flat(), ...domaines(fond)); for (const t of tas) ajouter(-t.id, { ...t.tags, name: t.nom, ref: null }, t.genre, t.pts.map(l => simplifier(l, 4)), t.genre === 'ferrata' ? 60 : t.nom ? 1000 : 2000);
  return { circuits, grands, lieux, parkings: parkingsUtiles(garages, [...circuits.flatMap(c => lireTrace(c[10])), ...grands.flatMap(([, g]) => lireTrace(g[8]))]) };
}
// Les cases à préparer : tous les villages des pays de l'app, et les alentours de chacun de ses massifs. Une case de plus tout autour, marquée « bord » : elle complète, sans prétendre être entière.
export function cases(habitees, massifs = MASSIFS) {
  const c = new Set(habitees), tout = new Set(); for (const m of massifs) for (const k of casesAutour(m.coord, 25)) c.add(k); for (const k of c) { const [x, y] = k.split('_').map(Number); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) tout.add(`${x + a}_${y + b}`); }
  return { coeur: c, tout };
}
// Des blocs de 3 degrés au plus : chacun tient en mémoire.
export const blocs = tout => { const l = new Map(); for (const k of tout) { const [x, y] = k.split('_').map(Number), b = `${Math.floor(x / 12)}_${Math.floor(y / 12)}`, v = l.get(b) || [Infinity, Infinity, -Infinity, -Infinity]; l.set(b, [Math.min(v[0], x), Math.min(v[1], y), Math.max(v[2], x + 1), Math.max(v[3], y + 1)]); } return [...l].map(([nom, v]) => ({ nom, bbox: v.map(n => n * PAS) })); };
// Range dans `tas` ce qui part des cases voulues et du bloc.
export function verser(tas, { circuits, grands = [], lieux, parkings = [] }, tout, bloc = null) {
  const la = (x, y, k = caseDe(x, y)) => { if (!tout.has(k) || (bloc && k.split('_').map(n => Math.floor(n / 12)).join('_') !== bloc)) return null; return (tas[k] ||= { c: [], g: [], l: [] }); };
  for (const c of circuits) la(c[8], c[9])?.c.push(c); for (const [k, g] of grands) la(0, 0, k)?.g.push(g); for (const l of lieux) la(l[2], l[3])?.l.push(l); for (const p of parkings) { const t = la(p[0], p[1]); if (t) (t.p ||= []).push(p); }
}
// Les grands tracés qui font une boucle, d'après tous leurs morceaux : l'app, elle, n'en lit que les environs.
export function tours(tas) { const g = new Map(); for (const c of Object.values(tas)) for (const x of c.g) (g.get(x[0]) || g.set(x[0], { nom: x[1], de: x[6], vers: x[7], l: [] }).get(x[0])).l.push(...lireTrace(x[8])); return [...g].filter(([, c]) => estBoucle(c.l, diteBoucle(c))).map(([id]) => id).sort((a, b) => a - b); }
export function ranger(tas, { coeur, tout }, le) {
  // Toujours le même ordre : un fichier qui n'a pas changé garde son empreinte, et personne ne le retélécharge. Empreinte vide : rien ici, et c'est normal.
  // Le ski de fond est rangé à part (`f`) : les versions de l'app d'avant la 2.4 ne le connaissent pas et l'ignorent.
  const fichiers = {}, tuiles = {}; for (const k of [...tout].sort()) { const c = tas[k]; if (!c) { tuiles[k] = ''; continue; } for (const x of [c.c, c.g]) x.sort((a, b) => a[0] - b[0]); c.l = [...new Map(c.l.map(l => [l.join(), l])).entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(x => x[1]); if (c.p) { const m = new Map(); for (const p of c.p.sort((a, b) => !!b[2] - !!a[2] || a[0] - b[0] || a[1] - b[1])) { const q = maille(p[0], p[1]); if (!m.has(q)) m.set(q, p); } c.p = [...m.values()].sort((a, b) => a[0] - b[0] || a[1] - b[1]); } const f = c.c.filter(x => x[11] === 'skifond'); fichiers[k] = JSON.stringify(f.length ? { ...c, c: c.c.filter(x => x[11] !== 'skifond'), f } : c); tuiles[k] = createHash('sha1').update(fichiers[k]).digest('hex').slice(0, 8); }
  return { index: { le, tours: tours(tas), grands: new Set(Object.values(tas).flatMap(c => c.g.map(x => x[0]))).size, nb: Object.values(tas).reduce((t, c) => t + c.c.length, 0), bords: [...tout].filter(k => !coeur.has(k)).sort(), tuiles }, fichiers };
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
  // 1. Les cases habitées d'un extrait, d'après ses villages.
  if (quoi === 'cases') { const l = new Set(); for await (const x of lignesDe(source)) { const n = lireOpl(x); if (n.type === 'n' && n.lon != null) l.add(caseDe(n.lon, n.lat)); } writeFileSync(travail, JSON.stringify([...l])); }
  // 2. Tout ranger. `source` : l'extrait filtré et réuni ; `travail` : le dossier des cases-*.json, où l'on découpe aussi.
  if (quoi === 'ranger') {
    const c = cases(readdirSync(travail).filter(f => /^cases-.*\.json$/.test(f)).flatMap(f => JSON.parse(readFileSync(`${travail}/${f}`, 'utf8')))), l = blocs(c.tout), tas = {}, osmium = (...a) => execFileSync('osmium', a, { stdio: ['ignore', 'ignore', 'inherit'] });
    // Des numéros de points et de chemins serrés, et vingt blocs à la fois : sinon la mémoire de la machine ne suffit pas. Les relations gardent leur numéro.
    const serre = `${travail}/serre.pbf`; osmium('renumber', '-t', 'node', '-t', 'way', source, '-o', serre, '--overwrite'); rmSync(source);
    for (let i = 0; i < l.length; i += 20) {
      writeFileSync(`${travail}/blocs.json`, JSON.stringify({ directory: travail, extracts: l.slice(i, i + 20).map(b => ({ output: `bloc-${b.nom}.pbf`, bbox: b.bbox })) })); osmium('extract', '-c', `${travail}/blocs.json`, '-s', 'smart', '-S', 'types=any', '--overwrite', serre);
      for (const { nom } of l.slice(i, i + 20)) { const f = `${travail}/bloc-${nom}`; osmium('add-locations-to-ways', '--ignore-missing-nodes', `${f}.pbf`, '-f', 'opl,add_metadata=false', '-o', `${f}.opl`, '--overwrite'); verser(tas, await lire(lignesDe(`${f}.opl`)), c.tout, nom); for (const x of ['.pbf', '.opl']) rmSync(f + x); }
      console.log(`${Math.min(l.length, i + 20)} blocs sur ${l.length}`);
    }
    const avant = existsSync('circuits/index.json') ? JSON.parse(readFileSync('circuits/index.json', 'utf8')) : null, r = ranger(tas, c, new Date().toISOString().slice(0, 10)), non = souci(r.index, avant); console.log(`${r.index.nb} circuits, ${r.index.grands} grands tracés, ${Object.keys(r.fichiers).length} fichiers, ${Math.round(Object.values(r.fichiers).reduce((t, x) => t + x.length, 0) / 1000)} ko`);
    if (non) { console.error(`Résultat douteux, les anciens circuits restent : ${non}`); process.exit(1); }
    rmSync('circuits', { recursive: true, force: true }); mkdirSync('circuits'); for (const [k, t] of Object.entries(r.fichiers)) writeFileSync(`circuits/${k}.json`, t); writeFileSync('circuits/index.json', JSON.stringify(r.index));
  }
}
