// Calques de la carte : pente du terrain, fiabilité et raideur du chemin.
import L from 'leaflet';
import { cumul } from './geo.js';
import { tuile, Z } from './relief.js';
const N = 256, rad = Math.PI / 180;
// Classes de pente usuelles des cartes de montagne (30, 35, 40 et 45 degrés).
export const PENTES = [[20, '#ffe48a', 'Soutenu, 20 à 30°', .42, '20 à 30°'], [30, '#f6b400', 'Raide, 30 à 35°', .6, '30 à 35°'], [35, '#ee6a1c', 'Très raide, 35 à 40°', .62, '35 à 40°'], [40, '#d1273c', 'Extrême, 40 à 45°', .62, '40 à 45°'], [45, '#74308f', 'Paroi, plus de 45°', .62, '45° et +']];
// En été, la pente se lit pour l'effort : dès 10 degrés, dans des roses, pour ne jamais la confondre avec l'échelle de la neige.
export const PENTES_ETE = [[10, '#f3bcd3', 'Ça monte, 10 à 20°', .3, '10 à 20°'], [20, '#e27fab', 'Raide, 20 à 30°', .44, '20 à 30°'], [30, '#bf3f7c', 'Très raide, 30 à 40°', .54, '30 à 40°'], [40, '#6d1450', 'Escarpé, plus de 40°', .62, '40° et +']];
const enRVB = l => l.map(([, c, , a]) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16), Math.round(a * 255)]), RVB = new Map([PENTES, PENTES_ETE].map(l => [l, enRVB(l)]));
export function peindrePente(h, z, y, pixels, echelle = PENTES) {
  const teintes = RVB.get(echelle), der = echelle.length - 1;
  for (let j = 0; j < N; j++) {
    const n = Math.PI - 2 * Math.PI * (y * N + j + .5) / (2 ** z * N), d = 156543.034 * Math.cos(Math.atan(Math.sinh(n))) / 2 ** z, a = Math.max(0, j - 1), b = Math.min(N - 1, j + 1);
    for (let i = 0; i < N; i++) {
      const g = Math.max(0, i - 1), r = Math.min(N - 1, i + 1), p = Math.atan(Math.hypot((h[j * N + r] - h[j * N + g]) / (d * (r - g)), (h[b * N + i] - h[a * N + i]) / (d * (b - a)))) / rad;
      let k = -1; while (k < der && p >= echelle[k + 1][0]) k++;
      if (k >= 0) { const o = (j * N + i) * 4, c = teintes[k]; pixels[o] = c[0]; pixels[o + 1] = c[1]; pixels[o + 2] = c[2]; pixels[o + 3] = c[3]; }
    }
  }
}
export const CouchePente = L.GridLayer.extend({
  options: { minZoom: 11, maxZoom: 18, maxNativeZoom: Z, zIndex: 5, className: 'pente', echelle: PENTES },
  createTile(c, fini) {
    const t = document.createElement('canvas'); t.width = t.height = N;
    tuile(c.z, c.x, c.y).then(h => { const x = t.getContext('2d'), im = x.createImageData(N, N); peindrePente(h, c.z, c.y, im.data, this.options.echelle); x.putImageData(im, 0, 0); fini(null, t); }, e => fini(e, t));
    return t;
  },
});
// Fiabilité : couleur et trait différents, pour rester lisible sans distinguer les couleurs.
export const FIABLE = [['#c42a3b', 'À vérifier', '1 10'], ['#d98a00', 'Peu décrit', '12 9'], ['#17804f', 'Bien décrit', null]];
export const RAIDEUR = [[0, '#f9b98f', 'Doux, moins de 10 %', '0 à 10 %'], [10, '#ee7f3f', 'Soutenu, 10 à 20 %', '10 à 20 %'], [20, '#c04a12', 'Raide, 20 à 30 %', '20 à 30 %'], [30, '#6b2206', 'Très raide, plus de 30 %', '30 % et +']];
export function morceauxFiables(e) {
  if (!e.qualite?.length) return null; const l = [];
  for (const q of e.qualite) { const d = l.at(-1); if (d && d.k === q.fiable) d.i1 = q.i1; else l.push({ k: q.fiable, i0: q.i0, i1: q.i1 }); }
  return l.map(({ k, i0, i1 }) => ({ k, coords: e.coords.slice(i0, i1 + 1) })).filter(m => m.coords.length > 1);
}
// Difficulté : mêmes couleurs que les pistes de ski. Le trait change aussi : pointillé dès que c'est difficile.
export const NIVEAU_TRAIT = [null, null, '16 8', '3 9'];
export function partFiable(etapes) {
  const m = [0, 0, 0]; for (const e of etapes) for (const q of e.qualite || []) m[q.fiable] += q.m; const s = m[0] + m[1] + m[2];
  return s ? { parts: m.map(v => v / s), km: m.map(v => v / 1000) } : null;
}
export function morceauxRaides(e) {
  const d = cumul(e.coords), l = []; let i = 0;
  for (let j = 1; j < d.length; j++) { if (d[j] - d[i] < 120 && j < d.length - 1) continue; const p = d[j] - d[i] > 10 ? Math.abs(e.coords[j][2] - e.coords[i][2]) / (d[j] - d[i]) * 100 : 0; let k = 0; while (k < 3 && p >= RAIDEUR[k + 1][0]) k++; const f = l.at(-1); if (f?.k === k) f.i1 = j; else l.push({ k, i0: i, i1: j }); i = j; }
  return l.map(({ k, i0, i1 }) => ({ k, coords: e.coords.slice(i0, i1 + 1) }));
}
