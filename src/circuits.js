// Circuits balisés, parkings et sommets autour d'un lieu : la question à OpenStreetMap et la lecture de la réponse. Aucun calcul de trajet ici.
export const RAYON_CLASSIQUES = 8; // km : assez pour une sortie, bien plus léger que le secteur d'un séjour
const AUTOUR = 4000;
export const court = c => c.map(v => v.toFixed(5)).reverse().join();
export function requeteCircuits(coord, km = RAYON_CLASSIQUES) {
  const dy = km / 111.32, dx = dy / Math.cos(coord[1] * Math.PI / 180), b = [coord[1] - dy, coord[0] - dx, coord[1] + dy, coord[0] + dx].map(v => v.toFixed(5)).join(',');
  return `[out:json][timeout:40];relation["route"~"^(hiking|foot|running|walking)$"](around:${AUTOUR},${court(coord)});out geom(${b});nwr["amenity"="parking"]["access"!~"^(private|no|customers|permit)$"]["parking"!~"^(underground|multi-storey|street_side|lane)$"](around:${AUTOUR},${court(coord)});out tags center;node["natural"~"^(peak|volcano)$"]["name"](around:4500,${court(coord)});out;`;
}
// Circuits locaux et parkings, tels que la carte les donne. Les grandes traversées (GR) ne servent qu'à reconnaître les chemins balisés.
// ---- L'onglet « Carte » : d'abord la liste, légère, dans un grand rayon, puis le tracé des plus proches seulement ----
export const PLUS_PROCHES = 20;
const LIGNES = 'relation["route"~"^(hiking|foot|running|walking)$"]';
export function requeteListe(coord, km) { const dy = km / 111.32, dx = dy / Math.cos(coord[1] * Math.PI / 180), b = `(${[coord[1] - dy, coord[0] - dx, coord[1] + dy, coord[0] + dx].map(v => v.toFixed(3)).join()})`; return `[out:json][timeout:30];(${LIGNES}["name"]${b};${LIGNES}[!"name"]["ref"]${b};);out tags bb;`; }
export const requeteTraces = ids => `[out:json][timeout:40];relation(id:${ids.join()});out geom;`;
// Ni bout de liaison, ni réseau entier, ni grande traversée : ce qui tient en une ou quelques journées. Une étape de GR y a sa place.
export function choisirListe(json, coord, km) {
  const cos = Math.cos(coord[1] * Math.PI / 180), l = [];
  for (const e of json.elements || []) { const b = e.bounds; if (e.type !== 'relation' || !b) continue; const h = (b.maxlat - b.minlat) * 111, w = (b.maxlon - b.minlon) * 111 * cos, t = Math.max(h, w), dy = Math.max(b.minlat - coord[1], 0, coord[1] - b.maxlat) * 111, dx = Math.max(b.minlon - coord[0], 0, coord[0] - b.maxlon) * 111 * cos; const d = Math.hypot(dx, dy); if (t >= .3 && t <= 25 && d <= km) l.push([d, e.id]); }
  return l.sort((a, b) => a[0] - b[0]).map(x => x[1]);
}
export function lireCircuits(json, etapes = false) {
  const circuits = [], parkings = [], sommets = [], balises = new Set();
  for (const e of json.elements || []) {
    const t = e.tags || {};
    if (e.type === 'node' && /^(peak|volcano)$/.test(t.natural || '')) { sommets.push({ type: 'sommet', nom: t.name, coord: [e.lon, e.lat], alt: Math.round(parseFloat(t.ele)) || null }); continue; }
    if (e.type !== 'relation') { const c = e.lon != null ? [e.lon, e.lat] : e.center && [e.center.lon, e.center.lat]; if (c && t.amenity === 'parking') parkings.push({ nom: t.name || null, coord: c, alt: Math.round(parseFloat(t.ele)) || null }); continue; }
    if (t.amenity) continue; const voies = (e.members || []).filter(m => m.type === 'way' && !/^(alternat|excursion|approach|connection)/.test(m.role || '')); for (const m of voies) balises.add(m.ref);
    if ((!etapes && /^(iwn|nwn)$/.test(t.network || '')) || !(t.name || t.ref)) continue;
    const lignes = voies.map(m => (m.geometry || []).filter(Boolean).map(p => [p.lon, p.lat])); if (!lignes.length || voies.some(m => !m.geometry || m.geometry.some(p => !p))) continue; // sort du secteur : trop long pour une sortie
    circuits.push({ id: e.id, nom: t.name || t.ref, ref: t.ref || null, km: parseFloat(String(t.distance || '').replace(',', '.')) || null, gestion: t.operator || null, course: t.route === 'running', de: t.from || null, vers: t.to || null, voies: voies.map(m => m.ref), lignes });
  }
  return { circuits, parkings, sommets, balises: [...balises] };
}
import { distance } from './geo.js';
// ---- Circuits préparés à l'avance, en petits fichiers sur le site (scripts/circuits.mjs) ----
export const PAS = .25; // des cases d'un quart de degré : 28 km sur 20 environ
export const caseDe = (x, y) => `${Math.floor(x / PAS)}_${Math.floor(y / PAS)}`;
const CHAMPS = ['id', 'nom', 'ref', 'km', 'gestion', 'course', 'de', 'vers'];
export const plier = c => [...CHAMPS.map(k => (k === 'course' ? +c[k] : c[k])), +c.depart[0].toFixed(5), +c.depart[1].toFixed(5), c.trace, ...(c.genre ? [c.genre] : [])];
// Le tracé n'est décodé que si on l'ouvre : un rayon peut en montrer des centaines.
const auBesoin = (x, lire) => { let l; return Object.defineProperty(x, 'lignes', { enumerable: true, get: () => (l ||= lire()) }); };
export const deplier = (l, lireTrace) => auBesoin({ ...Object.fromEntries(CHAMPS.map((k, i) => [k, l[i]])), course: !!l[5], voies: [], genre: l[11] || '', depart: [l[8], l[9]] }, () => lireTrace(l[10]));
// Un grand tracé, réuni à partir des cases lues : il compte une fois, à l'endroit où il passe le plus près. Null s'il ne passe pas dans le rayon.
export function reunirGrand(morceaux, p, kmMax, lireTrace) {
  const lignes = morceaux.flatMap(m => lireTrace(m[8])), [id, nom, ref, km, gestion, genre, de, vers] = morceaux[0]; let pres = null, d = Infinity;
  for (const l of lignes) for (const q of l) { const e = distance(p, q); if (e < d) { d = e; pres = q; } } if (d > kmMax * 1000) return null;
  return { id, nom, ref, km, gestion, genre: genre || '', de, vers, grand: true, course: false, voies: [], depart: pres, lignes: lignes.filter(l => l.some(q => distance(p, q) < (kmMax + 10) * 1000)) };
}
// Les cases touchées par un cercle.
export function casesAutour([x, y], km) {
  const dy = km / 111.32, dx = dy / Math.cos(y * Math.PI / 180), l = []; for (let a = Math.floor((x - dx) / PAS); a <= Math.floor((x + dx) / PAS); a++) for (let b = Math.floor((y - dy) / PAS); b <= Math.floor((y + dy) / PAS); b++) l.push(`${a}_${b}`); return l;
}
