// `local` : en secours sur un réseau faible, seulement le relief déjà sur l'appareil, car il pèse plus lourd que la carte qu'il remplace.
// Fond de carte dessiné sur l'appareil à partir du relief déjà chargé : ombrage, teintes d'altitude et courbes de niveau. Marche sans réseau.
import L from 'leaflet';
import { tuile, Z } from './relief.js';
const N = 256, TEINTES = [[0, 214, 229, 200], [1200, 226, 234, 205], [1900, 240, 236, 212], [2500, 229, 220, 204], [3000, 226, 226, 230], [3600, 250, 251, 255]];
function teinte(z) { let i = 1; while (i < TEINTES.length - 1 && z > TEINTES[i][0]) i++; const a = TEINTES[i - 1], b = TEINTES[i], u = Math.max(0, Math.min(1, (z - a[0]) / (b[0] - a[0]))); return [1, 2, 3].map(k => a[k] + (b[k] - a[k]) * u); }
// Peint une image de 256 points à partir d'une fonction d'altitude donnée en pixels du niveau affiché.
export function peindreRelief(alt, metresParPixel, data, pas = 50) {
  const h = new Float32Array((N + 2) * (N + 2)); for (let y = -1; y <= N; y++) for (let x = -1; x <= N; x++) h[(y + 1) * (N + 2) + x + 1] = alt(x, y);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const k = (y + 1) * (N + 2) + x + 1, z = h[k], o = (y * N + x) * 4; if (!Number.isFinite(z)) continue; const dx = (h[k + 1] - h[k - 1]) / (2 * metresParPixel), dy = (h[k + N + 2] - h[k - N - 2]) / (2 * metresParPixel), n = Math.hypot(dx, dy, 1), lum = Math.max(0, (dx * .55 + dy * .55 + .63) / n), f = Math.min(1.12, .52 + lum * .8), c = teinte(z);
    const a = Math.floor(z / pas), ligne = Math.floor(h[k + 1] / pas) !== a || Math.floor(h[k + N + 2] / pas) !== a, fort = ligne && (Math.floor(h[k + 1] / (pas * 5)) !== Math.floor(z / (pas * 5)) || Math.floor(h[k + N + 2] / (pas * 5)) !== Math.floor(z / (pas * 5))), g = fort ? .62 : ligne ? .82 : 1;
    data[o] = c[0] * f * g; data[o + 1] = c[1] * f * g * (ligne ? .95 : 1); data[o + 2] = c[2] * f * g * (ligne ? .86 : 1); data[o + 3] = 255;
  }
}
export const CoucheRelief = L.GridLayer.extend({
  options: { local: false, minZoom: 10, maxZoom: 18, attribution: 'Relief : SRTM, EU-DEM et autres (Mapzen, AWS)', className: 'fond-carte' },
  createTile(c, fini) {
    const t = document.createElement('canvas'); t.width = t.height = N; const e = 2 ** (Z - c.z), x0 = c.x * N * e, y0 = c.y * N * e, l = new Map();
    // Une rangée de plus autour, pour que les bords se raccordent. Une tuile manquante laisse un blanc, jamais une erreur.
    const a = Math.floor((x0 - 2) / N), b = Math.floor((x0 + N * e + 2) / N), d = Math.floor((y0 - 2) / N), f = Math.floor((y0 + N * e + 2) / N), attendre = []; for (let i = a; i <= b; i++) for (let j = d; j <= f; j++) attendre.push(tuile(Z, i, j, undefined, this.options.local).then(h => l.set(i * 1e6 + j, h), () => {}));
    Promise.all(attendre).then(() => {
      if (!l.size) { fini(new Error('relief absent'), t); return; } const px = (i, j) => { const h = l.get(Math.floor(i / N) * 1e6 + Math.floor(j / N)); return h ? h[(j & 255) * N + (i & 255)] : NaN; };
      const alt = e > 1 ? (x, y) => px(Math.floor(x0 + (x + .5) * e), Math.floor(y0 + (y + .5) * e)) : (x, y) => { const u = x0 + (x + .5) * e - .5, v = y0 + (y + .5) * e - .5, i = Math.floor(u), j = Math.floor(v), p = u - i, q = v - j; return (px(i, j) * (1 - p) + px(i + 1, j) * p) * (1 - q) + (px(i, j + 1) * (1 - p) + px(i + 1, j + 1) * p) * q; };
      const lat = Math.atan(Math.sinh(Math.PI * (1 - 2 * (c.y + .5) / 2 ** c.z))), g = t.getContext('2d'), im = g.createImageData(N, N); peindreRelief(alt, 156543.034 * Math.cos(lat) / 2 ** c.z, im.data, c.z < 12 ? 100 : 50); g.putImageData(im, 0, 0); fini(null, t);
    });
    return t;
  },
});
