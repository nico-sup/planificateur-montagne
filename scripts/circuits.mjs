// Prépare les circuits connus à l'avance : l'app lit de petits fichiers sur le site, sans attendre un serveur public saturé.
// Entrée : un extrait d'OpenStreetMap déjà filtré, au format OPL (voir .github/workflows/circuits.yml). Sortie : circuits/index.json et un fichier par case.
// Usage : node scripts/circuits.mjs extrait.opl [dossier]. S'arrête sans rien changer si le résultat est douteux.
import { createHash } from 'node:crypto'; import { createReadStream, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'; import { createInterface } from 'node:readline';
import { BOITE, caseDe, plier } from '../src/circuits.js'; import { cumul } from '../src/geo.js'; import { coder, simplifier } from '../src/groupe.js'; import { enchainer } from '../src/parcours.js';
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
export function ranger({ circuits, lieux }, le) {
  const cases = {}, [o, s, e, n] = BOITE, dans = (x, y) => x >= o && x < e && y >= s && y < n, la = (x, y) => (cases[caseDe(x, y)] ||= { c: [], l: [] });
  for (const c of circuits) if (dans(c[8], c[9])) la(c[8], c[9]).c.push(c); for (const l of lieux) if (dans(l[2], l[3])) la(l[2], l[3]).l.push(l);
  // Toujours le même ordre : un fichier qui n'a pas changé garde son empreinte, et personne ne le retélécharge.
  const fichiers = {}, tuiles = {}; for (const k of Object.keys(cases).sort()) { const c = cases[k]; c.c.sort((a, b) => a[0] - b[0]); c.l = [...new Map(c.l.map(l => [l.join(), l])).entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(x => x[1]); fichiers[k] = JSON.stringify(c); tuiles[k] = createHash('sha1').update(fichiers[k]).digest('hex').slice(0, 8); }
  return { index: { le, nb: Object.values(cases).reduce((t, c) => t + c.c.length, 0), tuiles }, fichiers };
}
// Le résultat remplace l'ancien seulement s'il est crédible : ni vide, ni coupé, ni amputé d'un coin.
export function souci(neuf, avant, secteurs = [[6.07, 45.09, 'Alpe d’Huez'], [6.87, 45.92, 'Chamonix'], [6.64, 44.9, 'Briançon']]) {
  if (neuf.nb < 300) return `seulement ${neuf.nb} circuits`; if (avant && neuf.nb < .85 * avant.nb) return `${neuf.nb} circuits au lieu de ${avant.nb}`;
  if (avant && Object.keys(neuf.tuiles).length < .9 * Object.keys(avant.tuiles).length) return 'des secteurs entiers ont disparu'; const vide = secteurs.find(([x, y]) => !neuf.tuiles[caseDe(x, y)]); return vide ? `rien autour de ${vide[2]}` : null;
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const [, , source, dossier = 'circuits'] = process.argv, avant = existsSync(`${dossier}/index.json`) ? JSON.parse(readFileSync(`${dossier}/index.json`, 'utf8')) : null;
  const r = ranger(await lire(createInterface({ input: createReadStream(source), crlfDelay: Infinity })), new Date().toISOString().slice(0, 10)), non = souci(r.index, avant); console.log(`${r.index.nb} circuits, ${Object.keys(r.fichiers).length} fichiers, ${Math.round(Object.values(r.fichiers).join('').length / 1000)} ko`);
  if (non) { console.error(`Résultat douteux, les anciens circuits restent : ${non}`); process.exit(1); }
  rmSync(dossier, { recursive: true, force: true }); mkdirSync(dossier, { recursive: true }); for (const [k, t] of Object.entries(r.fichiers)) writeFileSync(`${dossier}/${k}.json`, t); writeFileSync(`${dossier}/index.json`, JSON.stringify(r.index));
}
