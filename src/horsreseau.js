// Préparer un séjour pour le terrain sans réseau : relief partout, et le Plan IGN en France, en couloir autour de la trace, des plans B et des chemins bis.
import { ouvrir } from './bis.js';
import { tracesEnPlus } from './duo-garde.js';
import { distance } from './geo.js';
import { monde, tuile, URL_RELIEF, Z } from './relief.js';
import { JOUR, VUES } from './reserve.js';
export const nomCache = id => `carte-${id}`;
export const URL_IGN = (z, x, y) => `https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2&STYLE=normal&FORMAT=image/png&TILEMATRIXSET=PM&TILEMATRIX=${z}&TILEROW=${y}&TILECOL=${x}`;
const lignes = t => t.etapes.flatMap((e, j) => [e.coords, ...(t.planB?.[j] || []).map(b => b.coords), ...(e.sections || []).flatMap(s => [s.bis, s.demi]).filter(Boolean).map(b => ouvrir(b.voie.trace)), ...(e.doutes || []).filter(x => x.detour).map(x => ouvrir(x.detour.trace))]).concat(tracesEnPlus(t)).filter(l => l?.length);
// Les tuiles touchées à moins de `marge` mètres d'un des tracés.
export function tuilesCouloir(t, z, marge = 400) {
  const s = new Set(); for (const l of lignes(t)) { let vu = null; for (const c of l) { if (vu && distance(vu, c) < 90) continue; vu = c; const [x, y] = monde(c[0], c[1], z), m = marge / (156543.034 * Math.cos(c[1] * Math.PI / 180) / 2 ** z); for (const a of [-m, 0, m]) for (const b of [-m, 0, m]) s.add(`${Math.floor((x + a) / 256)}/${Math.floor((y + b) / 256)}`); } }
  return [...s].map(k => [z, ...k.split('/').map(Number)]);
}
// Du plus utile au plus fin, sans dépasser 700 images : au-delà, le dernier niveau de détail est laissé de côté.
export function listeIgn(t) { const l = []; for (const z of [11, 12, 13, 14, 15]) { const k = tuilesCouloir(t, z); if (l.length + k.length > 700) break; l.push(...k); } return l; }
// Un morceau raté a droit à un second passage, une fois le reste fini : sur un réseau faible, c'est souvent une coupure passagère. `f` rend faux quand il a raté.
async function insister(l, n, f, pas) { const encore = []; await enFile(l, n, async x => { if (await f(x)) pas(); else encore.push(x); }); let rates = 0; await enFile(encore, 2, async x => { if (!await f(x)) rates++; pas(); }); return rates; }
async function enFile(l, n, f) { const q = [...l]; await Promise.all(Array.from({ length: n }, async () => { for (let x; (x = q.shift());) await f(x); })); }
export async function preparer(s, t, progres = () => {}) {
  const relief = tuilesCouloir(t, Z, 1500), ign = t.pays === 'fr' ? listeIgn(t) : [], total = relief.length + ign.length; let faits = 0, octets = 0; const pas = () => progres(++faits / total);
  try { await navigator.storage?.persist?.(); } catch { /* le navigateur décide seul */ }
  let rates = await insister(relief, 6, async ([z, x, y]) => { try { await tuile(z, x, y); return !!(await caches.match(URL_RELIEF(z, x, y))); } catch { return false; } }, pas);
  if (ign.length) {
    const cache = await caches.open(nomCache(s.id)), vues = await caches.open(VUES);
    rates += await insister(ign, 5, async ([z, x, y]) => { const u = URL_IGN(z, x, y); try {
      if (await cache.match(u)) return true; const deja = await vues.match(u); let b = deja && Date.now() - deja.headers.get('x-le') < 30 * JOUR ? await deja.blob() : null; // déjà vu sur la carte : pas de second téléchargement
      if (!b) { const r = await fetch(u, { signal: AbortSignal.timeout(20000) }); if (r.status === 404 || r.status === 400) return true; if (!r.ok) return false; b = await r.blob(); } octets += b.size; await cache.put(u, new Response(b, { headers: { 'content-type': 'image/png' } })); return true;
    } catch { return false; } }, pas);
  }
  return { quand: Date.now(), total, rates, ign: ign.length, mo: Math.round(octets / 1e5) / 10 };
}
export const oublierCarte = id => (globalThis.caches ? caches.delete(nomCache(id)).catch(() => {}) : null);
