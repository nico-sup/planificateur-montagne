// Sommets, cols et refuges autour d'un point, et le relief qu'il faut pour savoir lesquels se voient. Gardés sur l'appareil : la même vue se rouvre sans réseau.
import { nomCache } from './horsreseau.js';
import { nomLisible, overpass } from './services.js';
import { PALIERS, Terrain, tuilesAutour } from './panorama.js';
import { tuile } from './relief.js';
import { horsLigne } from './reserve.js';
const CACHE = 'panorama-v1', HOTE = 'https://panorama.invalid/', KM = 30, LOIN = 85, TYPES = ['sommet', 'col', 'refuge'];
const elargir = (b, km) => { const y = km / 111.32, x = y / Math.cos((b.sud + b.nord) / 2 * Math.PI / 180); return { ouest: b.ouest - x, sud: b.sud - y, est: b.est + x, nord: b.nord + y }; };
export const zoneDe = l => ({ ouest: Math.min(...l.map(c => c[0])), sud: Math.min(...l.map(c => c[1])), est: Math.max(...l.map(c => c[0])), nord: Math.max(...l.map(c => c[1])) });
const z4 = x => [x.sud, x.ouest, x.nord, x.est].map(v => v.toFixed(4)).join(',');
// Deux demandes : tout ce qui est proche, rapide, et les grands sommets lointains, plus lents, qui s'ajoutent quand ils arrivent.
export const requetePres = b => { const p = z4(elargir(b, KM)), h = z4(elargir(b, 12)); return `[out:json][timeout:60];(node["natural"~"^(peak|volcano|saddle)$"]["name"](${p});node["mountain_pass"="yes"]["name"](${p});nwr["tourism"="alpine_hut"]["name"](${h}););out center tags qt;`; };
export const requeteLoin = b => `[out:json][timeout:90];node["natural"="peak"]["wikidata"]["name"]["ele"~"^(2[5-9]|[3-8][0-9])[0-9][0-9]"](${z4(elargir(b, LOIN))});out tags center qt;`;
// « 4807 », « 4 807 », « 4'807 m », « 2500,5 » : les cartographes écrivent de toutes les façons.
export const altitudeEcrite = x => { const s = String(x ?? '').trim(); return parseFloat(/^\d{1,2}[\s.,'’]\d{3}(?!\d)/.test(s) ? s.replace(/[\s.,'’]/, '') : s.replace(',', '.')); };
const LANGUES = /^(\w{2,3}):(.{1,120})$/;
export function lirePanorama(json) {
  const l = [], vus = new Set(); for (const e of json.elements || []) { const t = e.tags || {}, lon = e.lon ?? e.center?.lon, lat = e.lat ?? e.center?.lat, nom = nomLisible(t); if (!nom || lon == null) continue; const type = /^(peak|volcano)$/.test(t.natural) ? 0 : t.tourism === 'alpine_hut' ? 2 : 1, k = `${nom}|${lon.toFixed(3)}|${lat.toFixed(3)}`; if (vus.has(k)) continue; vus.add(k); const alt = altitudeEcrite(t.ele); l.push([nom, type, +lon.toFixed(5), +lat.toFixed(5), alt > 0 && alt < 8900 ? Math.round(alt) : 0, LANGUES.test(t.wikipedia || '') ? t.wikipedia : t.wikidata ? 1 : 0]); } return l;
}
export const deplier = l => l.map(([nom, type, lon, lat, alt, wiki]) => ({ nom, type: TYPES[type], coord: [lon, lat], alt, wiki }));
// La page de l'encyclopédie, seulement si la carte la cite.
export function lienWiki(w) { const m = LANGUES.exec(typeof w === 'string' ? w : ''); return m ? `https://${m[1]}.wikipedia.org/wiki/${encodeURIComponent(m[2].replace(/ /g, '_'))}` : null; }
const cle = (quoi, b) => `${HOTE}${quoi}/${[b.ouest, b.sud, b.est, b.nord].map(v => v.toFixed(3)).join(',')}`, lireCle = u => { const [ouest, sud, est, nord] = u.split('/').at(-1).split(',').map(Number); return { ouest, sud, est, nord }; };
const dedans = (b, p) => p[0] >= b.ouest && p[0] <= b.est && p[1] >= b.sud && p[1] <= b.nord;
async function garde(quoi, p, marge) { try { for (const n of [CACHE, ...(await caches.keys()).filter(k => k.startsWith('carte-'))]) { const c = await caches.open(n); for (const q of await c.keys()) if (q.url.startsWith(HOTE + quoi) && dedans(elargir(lireCle(q.url), marge), p)) return await (await c.match(q)).json(); } } catch { /* pas de réserve */ } return null; }
async function chercher(quoi, b, nom, suivre) { const l = lirePanorama(await overpass((quoi === 'pres' ? requetePres : requeteLoin)(b), suivre)); try { const c = await caches.open(nom); await c.put(cle(quoi, b), new Response(JSON.stringify(l))); if (nom === CACHE) for (const q of (await c.keys()).slice(0, -12)) await c.delete(q); } catch { /* sans réserve, la vue marche quand même */ } return l; }
// Une vue gardée sert si l'on est à moins de 8 km de l'endroit prévu ; sans réseau, on accepte jusqu'à 20 km. `ajouter` reçoit les sommets lointains, plus tard ou jamais.
export async function lieuxAutour(p, suivre, ajouter = null) {
  const b = { ouest: p[0], est: p[0], sud: p[1], nord: p[1] }, lire = async (quoi, pres, max) => { const l = await garde(quoi, p, pres) || (horsLigne() ? await garde(quoi, p, max) : null); if (l) return deplier(l); try { return deplier(await chercher(quoi, b, CACHE, quoi === 'pres' ? suivre : null)); } catch (e) { const vieux = await garde(quoi, p, max); if (vieux) return deplier(vieux); throw e; } };
  const l = await lire('pres', 8, 20); if (ajouter) lire('loin', 25, 50).then(ajouter, () => {}); return l;
}
async function lot(l, faire) { const q = [...l]; await Promise.all(Array.from({ length: 8 }, async () => { for (let x; (x = q.shift());) await faire(x); })); }
export async function terrainAutour(p, progres = () => {}, decoder) { const l = tuilesAutour({ ouest: p[0], est: p[0], sud: p[1], nord: p[1] }), t = new Map(); let n = 0; await lot(l, async ([z, x, y]) => { try { t.set(`${z}/${x}/${y}`, await tuile(z, x, y, decoder)); } catch { /* le palier suivant prend le relais */ } progres(++n / l.length); }); return { sol: new Terrain(t), complet: t.size >= l.filter(q => q[0] !== 11).length * .8 }; }
// Pour tout un séjour, avant de partir : les noms et le relief lointain. Le relief fin est déjà gardé avec la carte. Les sommets lointains sont un plus : leur absence ne compte pas comme un manque.
export async function garderPanorama(t, id) {
  const b = zoneDe(t.etapes.flatMap(e => e.coords)); let rates = 0; const loin = Promise.race([chercher('loin', b, nomCache(id)).catch(() => null), new Promise(ok => setTimeout(ok, 45000, null))]);
  const [l] = await Promise.all([chercher('pres', b, nomCache(id)), lot(tuilesAutour(b, PALIERS.slice(1)), async x => { try { await tuile(...x); } catch { rates++; } })]); await loin; return !rates && l.length > 0;
}
