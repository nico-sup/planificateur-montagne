// Petites boucles autour de soi : ce qu'on demande au calcul d'itinéraire, et ce qu'on garde de ses réponses. Calculs purs.
import { distance, distanceLigne } from './geo.js'; import { simplifier } from './groupe.js';
const COTES = ['au nord', 'au nord-est', 'à l’est', 'au sud-est', 'au sud', 'au sud-ouest', 'à l’ouest', 'au nord-ouest'];
// Deux tailles, dans huit directions : de quoi remplir les alentours sans charger le serveur gratuit.
export const demandesBoucles = p => [[90, 1500], [0, 900], [180, 900], [270, 1500], [45, 900], [225, 900], [135, 1500], [0, 1500]].map(([cap, r]) => `https://brouter.de/brouter?${new URLSearchParams({ lonlats: p.join(), profile: 'hiking-mountain', alternativeidx: '0', format: 'geojson', engineMode: '4', roundTripDistance: String(r), direction: String(cap), 'profile:SAC_scale_limit': '2', 'profile:SAC_scale_preferred': '1', 'profile:via_ferrata_scale_limit': '-1' })}`);
const RANG = { col: 0, sommet: 1, lac: 2, refuge: 3, village: 4 }, PRES = { col: 200, sommet: 150, lac: 250, refuge: 120, village: 250 }, cle = p => p.map(v => v.toFixed(5)).join();
// `deja` : les boucles gardées. Null si celle-ci n'en vaut pas la peine : trop d'aller-retour, trop de route, trop difficile, ou presque la même.
export function lireBoucle(f, depart, noms = [], deja = []) {
  const c = f.geometry.coordinates, vus = new Map(); let total = 0, redit = 0;
  for (let i = 1; i < c.length; i++) { const k = [cle(c[i - 1].slice(0, 2)), cle(c[i].slice(0, 2))].sort().join('|'), m = distance(c[i - 1], c[i]); total += m; if (vus.has(k)) redit += m; else vus.set(k, m); }
  const [t, ...l] = f.properties.messages || [[]], iD = t.indexOf('Distance'), iT = t.indexOf('WayTags'); let route = 0, grande = 0, dur = 0; for (const x of l) { const m = +x[iD] || 0, w = x[iT] || ''; if (/highway=(motorway|trunk|primary|secondary)/.test(w)) grande += m; if (/highway=(motorway|trunk|primary|secondary|tertiary|residential|unclassified)/.test(w)) route += m; if (/sac_scale=(demanding|alpine|difficult)/.test(w) || /highway=via_ferrata/.test(w)) dur += m; }
  if (total < 2500 || total > 20000 || redit > .25 * total || route > .6 * total || grande > 1000 || dur > 100) return null;
  // Presque la même qu'une autre : plus de la moitié du chemin en commun.
  for (const b of deja) { const p = b.lignes[0]; let commun = 0; for (let i = 1; i < c.length; i++) if (distanceLigne(c[i], p) < 40) commun += distance(c[i - 1], c[i]); if (commun > .55 * total) return null; }
  const loin = c.reduce((a, q) => (distance(depart, q) > distance(depart, a) ? q : a)), cap = (Math.atan2((loin[0] - depart[0]) * Math.cos(depart[1] * Math.PI / 180), loin[1] - depart[1]) * 180 / Math.PI + 360) % 360;
  const pris = new Set(deja.map(b => b.par)), par = noms.filter(([n, g, x, y]) => !pris.has(n) && distance(depart, [x, y]) > 700 && c.some(q => distance(q, [x, y]) < PRES[g])).sort((a, b) => RANG[a[1]] - RANG[b[1]] || distance(depart, [b[2], b[3]]) - distance(depart, [a[2], a[3]]))[0]?.[0] || null;
  return { id: `boucle-${cle(loin.slice(0, 2))}`, par, cote: COTES[Math.round(cap / 45) % 8], km: Math.round(total / 100) / 10, dplus: Math.round((+f.properties['filtered ascend'] || 0) / 10) * 10, loin: loin.slice(0, 2), lignes: [simplifier(c.map(q => q.slice(0, 2)), 6)] };
}
