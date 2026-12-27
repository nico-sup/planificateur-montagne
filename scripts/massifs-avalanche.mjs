// Écrit src/massifs-avalanche.json : contours et noms des massifs français du bulletin d'avalanche.
// Source : eaws-regions (services européens d'avalanche), CC0. À relancer si Météo-France redécoupe ses massifs : node scripts/massifs-avalanche.mjs
import { writeFileSync } from 'node:fs';
import { distanceSegment } from '../src/geo.js';
const lire = async u => { const r = await fetch(u); if (!r.ok) throw new Error(`${u} : ${r.status}`); return r.json(); }, base = 'https://regions.avalanches.org', jour = new Date().toISOString().slice(0, 10);
const [carte, noms] = await Promise.all([lire(`${base}/micro-regions/FR_micro-regions.geojson.json`), lire(`${base}/micro-regions_names/fr.json`)]);
const ACCENTS = { Devoluy: 'Dévoluy', 'Haute-Ariege': 'Haute-Ariège', 'Orlu St Barthelemy': 'Orlu, Saint-Barthélemy', 'Pays-Basque': 'Pays basque', Louchonnais: 'Luchonnais' };
// Douglas-Peucker : 150 m d'écart au plus, bien assez pour savoir dans quel massif passe un sentier.
function simplifier(l, m = 150) {
  if (l.length < 3) return l; let k = 0, d = 0;
  for (let i = 1; i < l.length - 1; i++) { const e = distanceSegment(l[i], l[0], l.at(-1)); if (e > d) { d = e; k = i; } }
  return d > m ? [...simplifier(l.slice(0, k + 1), m).slice(0, -1), ...simplifier(l.slice(k), m)] : [l[0], l.at(-1)];
}
const l = carte.features.filter(f => (f.properties.start_date || '') <= jour && (f.properties.end_date || '9') > jour).map(f => {
  const p = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
  return { id: f.properties.id, nom: ACCENTS[noms[f.properties.id]] || noms[f.properties.id] || f.properties.id, a: p.map(q => simplifier(q[0]).map(c => c.map(v => +v.toFixed(4)))).filter(a => a.length > 3) };
}).sort((a, b) => a.id.localeCompare(b.id));
if (l.length < 30) throw new Error(`Seulement ${l.length} massifs : le découpage a changé, vérifie la source`);
writeFileSync(new URL('../src/massifs-avalanche.json', import.meta.url), JSON.stringify(l)); console.log(`${l.length} massifs`, l.map(m => `${m.id} ${m.nom}`).join(', '));
