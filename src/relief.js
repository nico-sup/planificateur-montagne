// Relief mondial (tuiles « terrarium », données ouvertes SRTM, EU-DEM, etc.) : altitudes et pentes, calculées sur l'appareil.
import { horsLigne } from './reserve.js';
export const Z = 12, URL_RELIEF = (z, x, y) => `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`;
const N = 256, rad = Math.PI / 180;
export const monde = (lon, lat, z) => { const n = 2 ** z * N, s = Math.sin(lat * rad); return [(lon + 180) / 360 * n, (.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n]; };
export const hauteurs = rgba => { const h = new Float32Array(N * N); for (let i = 0; i < h.length; i++) h[i] = rgba[i * 4] * 256 + rgba[i * 4 + 1] + rgba[i * 4 + 2] / 256 - 32768; return h; };
let toile = null;
async function decoderNavigateur(blob) {
  const image = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  if (!toile) { const c = document.createElement('canvas'); c.width = c.height = N; toile = c.getContext('2d', { willReadFrequently: true }); } // une seule toile pour toutes les tuiles
  toile.clearRect(0, 0, N, N); toile.drawImage(image, 0, 0); image.close?.(); return toile.getImageData(0, 0, N, N).data;
}
const enMemoire = new Map();
export async function tuile(z, x, y, decoder = decoderNavigateur, local = false) {
  const cle = `${z}/${x}/${y}`;
  if (!enMemoire.has(cle)) {
    const p = (async () => {
      const u = URL_RELIEF(z, x, y); let cache = null, r = null;
      try { cache = await caches.open('relief-v1'); r = await cache.match(u); } catch { /* pas de cache : on télécharge */ }
      if (!r && local) throw new Error('relief absent de l’appareil');
      for (let essai = 0; !r; essai++) try { const f = await fetch(u, { signal: AbortSignal.timeout(20000) }); if (!f.ok) throw new Error(`relief : erreur ${f.status}`); r = f; cache?.put(u, f.clone()).catch(() => {}); } catch (e) { if (essai > 1 || horsLigne()) throw e; await new Promise(ok => setTimeout(ok, 700 * (essai + 1))); }
      return hauteurs(await decoder(await r.blob()));
    })();
    enMemoire.set(cle, p); p.catch(() => enMemoire.delete(cle));
    if (enMemoire.size > 220) enMemoire.delete(enMemoire.keys().next().value);
  }
  return enMemoire.get(cle);
}
// Altitude d'un point isolé, en mètres, ou null sans réseau.
export async function altitudeDe([lon, lat]) { try { const [x, y] = monde(lon, lat, Z), h = await tuile(Z, Math.floor(x / N), Math.floor(y / N)); return h[Math.floor(y % N) * N + Math.floor(x % N)]; } catch { return null; } }
const AUTOUR = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
export class Relief {
  tuiles = new Map();
  static async charger(b, decoder) {
    const r = new Relief(), [x0, y0] = monde(b.ouest, b.nord, Z).map(v => Math.floor(v / N)), [x1, y1] = monde(b.est, b.sud, Z).map(v => Math.floor(v / N)), l = [];
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) l.push([x, y]);
    await Promise.all(Array.from({ length: 8 }, async () => { for (let t; (t = l.pop());) r.tuiles.set(t[0] * 1e6 + t[1], await tuile(Z, ...t, decoder)); }));
    return r;
  }
  pixel(x, y) { const t = this.tuiles.get(Math.floor(x / N) * 1e6 + Math.floor(y / N)); return t ? t[(y & 255) * N + (x & 255)] : NaN; }
  alt(lon, lat) {
    const [a, b] = monde(lon, lat, Z), x = a - .5, y = b - .5, i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j;
    return (this.pixel(i, j) * (1 - u) + this.pixel(i + 1, j) * u) * (1 - v) + (this.pixel(i, j + 1) * (1 - u) + this.pixel(i + 1, j + 1) * u) * v;
  }
  // Pente du versant en degrés, sur une maille d'environ 25 m. Calculée une fois par tuile.
  pentes = new Map();
  pentePixel(i, j) {
    const cle = Math.floor(i / N) * 1e6 + Math.floor(j / N), t = this.tuiles.get(cle); if (!t) return NaN; let p = this.pentes.get(cle);
    if (!p) {
      this.pentes.set(cle, p = new Float32Array(N * N)); const x0 = Math.floor(i / N) * N, y0 = Math.floor(j / N) * N;
      for (let y = 0; y < N; y++) {
        const n = Math.PI - 2 * Math.PI * (y0 + y + .5) / (2 ** Z * N), d = 2 * 156543.034 * Math.cos(Math.atan(Math.sinh(n))) / 2 ** Z;
        for (let x = 0; x < N; x++) { const k = y * N + x, bord = !x || !y || x === N - 1 || y === N - 1, h = (a, b) => { const v = this.pixel(x0 + x + a, y0 + y + b); return Number.isFinite(v) ? v : t[k]; };
          p[k] = Math.atan(bord ? Math.hypot((h(1, 0) - h(-1, 0)) / d, (h(0, 1) - h(0, -1)) / d) : Math.hypot((t[k + 1] - t[k - 1]) / d, (t[k + N] - t[k - N]) / d)) / rad; }
      }
    }
    return p[(j & 255) * N + (i & 255)];
  }
  pente(lon, lat) { const [a, b] = monde(lon, lat, Z); return this.pentePixel(Math.floor(a), Math.floor(b)); }
  // Pente la plus forte à une centaine de mètres à la ronde : ce qui peut partir ou tomber sur le sentier.
  penteProche(lon, lat) { return this.versant(lon, lat)[1]; }
  // Les deux à la fois : la projection, coûteuse, n'est faite qu'une fois.
  versant(lon, lat) {
    const [a, b] = monde(lon, lat, Z), i = Math.floor(a), j = Math.floor(b), r = Math.round(90 * 2 ** Z / (156543.034 * Math.cos(lat * rad))), q = Math.round(r * .7), ici = this.pentePixel(i, j); let m = ici;
    for (let k = 0; k < 8; k++) { const v = this.pentePixel(i + (k < 4 ? AUTOUR[k][0] * r : AUTOUR[k][0] * q), j + (k < 4 ? AUTOUR[k][1] * r : AUTOUR[k][1] * q)); if (v > m) m = v; }
    return [ici, m];
  }
}
