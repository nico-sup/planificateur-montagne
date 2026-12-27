// Ce que l'app lit dans l'image, sur une vignette en gris d'environ 120 × 260 points. Rien ne sort du téléphone, rien n'est gardé.
import { PAS_CAP } from './panorama.js';
const RAD = Math.PI / 180;
export function gris(px, w, h, out = new Float32Array(w * h)) { for (let i = 0, j = 0; i < out.length; i++, j += 4) out[i] = px[j] * .3 + px[j + 1] * .5 + px[j + 2] * .2; return out; }
// Moyenne sur un carré, en deux passes.
export function flou(a, w, h, r) { const b = new Float32Array(a.length), c = new Float32Array(a.length); for (let y = 0; y < h; y++) { let s = 0, n = 0; for (let x = -r; x < w; x++) { if (x + r < w) { s += a[y * w + x + r]; n++; } if (x - r - 1 >= 0) { s -= a[y * w + x - r - 1]; n--; } if (x >= 0) b[y * w + x] = s / n; } } for (let x = 0; x < w; x++) { let s = 0, n = 0; for (let y = -r; y < h; y++) { if (y + r < h) { s += b[(y + r) * w + x]; n++; } if (y - r - 1 >= 0) { s -= b[(y - r - 1) * w + x]; n--; } if (y >= 0) c[y * w + x] = s / n; } } return c; }
// Le détail sans la lumière : l'exposition automatique ne trompe plus la comparaison.
export function detail(g, w, h) { const a = flou(g, w, h, 1), b = flou(g, w, h, 5); for (let i = 0; i < a.length; i++) a[i] -= b[i]; return a; }
// De combien l'image a-t-elle bougé entre `a` et `b` ? On cherche autour de ce qu'annonce le gyroscope.
export function defilement(a, b, w, h, gx = 0, gy = 0, R = 7) {
  const cout = (dx, dy) => { let s = 0, n = 0; const x0 = Math.max(2, 2 + dx), x1 = Math.min(w - 2, w - 2 + dx), y0 = Math.max(2, 2 + dy), y1 = Math.min(h - 2, h - 2 + dy); if (x1 - x0 < w * .35 || y1 - y0 < h * .35) return Infinity; for (let y = y0; y < y1; y += 3) for (let x = x0 + (y & 1), i = y * w + x, j = (y - dy) * w + x - dx; x < x1; x += 3, i += 3, j += 3) { const d = b[i] - a[j]; s += d * d; n++; } return s / n; };
  const cx = Math.round(gx), cy = Math.round(gy), vus = new Map(), c = (x, y) => { const k = x * 4096 + y; let q = vus.get(k); if (q === undefined) vus.set(k, q = cout(x, y)); return q; }; let m = Infinity, mx = cx, my = cy, s = 0, n = 0;
  for (let y = -R; y <= R; y += 2) for (let x = -R; x <= R; x += 2) { const q = c(cx + x, cy + y); if (q === Infinity) continue; s += q; n++; if (q < m) { m = q; mx = cx + x; my = cy + y; } } if (!n) return null;
  for (let k = 0, bouge = true; k < 6 && bouge; k++) { bouge = false; for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = c(mx + x, my + y); if (q < m) { m = q; mx += x; my += y; bouge = true; break; } } }
  const fin = (p, q) => (p === Infinity || q === Infinity || p + q - 2 * m < 1e-6 ? 0 : .5 * (p - q) / (p + q - 2 * m)); return { x: mx + fin(c(mx - 1, my), c(mx + 1, my)), y: my + fin(c(mx, my - 1), c(mx, my + 1)), net: 1 - m / (s / n || 1) };
}
// Où la crête peut-elle être ? Le premier vrai contour sous le ciel : fort s'il est net et si rien ne se passe au-dessus.
// Lu deux fois, avec deux sensibilités : une crête franche ressort dans les deux, une crête pâlie par la brume dans la seconde.
// `net` garde le contour brut, sans préférence pour le ciel : il sert à affiner au dixième de degré.
const SENS = [[.6, 40], [.4, 16]];
export function contour(g, w, h) {
  const a = flou(g, w, h, 1), q = new Float32Array(w * h), e = new Float32Array(w * h), tri = []; for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) { const i = y * w + x, v = q[i] = Math.abs(a[i + 2 * w] - a[i - 2 * w]) + .5 * Math.abs(a[i + 2] - a[i - 2]); if (!(x % 5) && !(y & 1)) tri.push(v); } tri.sort((x, y) => x - y); const p = Math.max(7, tri[Math.floor(tri.length * .86)] || 0);
  for (const [k, max] of SENS) { const t = Math.min(max, p); for (let x = 2; x < w - 2; x++) { let dessus = 0; for (let y = 2; y < h - 2; y++) { const i = y * w + x, v = Math.min(1.4, q[i] / t); if (y > 9) { const u = Math.min(1.4, q[i - 7 * w] / t); if (u > .35) dessus += u * u; } e[i] += k * v * v * Math.exp(-dessus / 10); } } } const c = flou(e, w, h, 1); c.net = q; return c;
}
// --- Poser la crête calculée sur celle de l'image. On essaie chaque cap et chaque inclinaison autour de la boussole.
export const LARGE = 36, PAS_LARGE = .5, HAUT = 4, PAS_HAUT = .5, NCAP = 2 * LARGE / PAS_LARGE + 1, NHAUT = 2 * HAUT / PAS_HAUT + 1;
// Prépare la crête : sinus et cosinus de la hauteur, tous les PAS_CAP degrés.
export function profil(haut) { const c = new Float32Array(haut.length), s = new Float32Array(haut.length); haut.forEach((e, i) => { c[i] = Math.cos(e * RAD); s[i] = Math.sin(e * RAD); }); return { c, s, n: haut.length }; }
// Note chaque décalage. `vue` : orientation actuelle, `f` : focale en points de la vignette. Rend une grille de notes et le nombre de points lus.
export function noter(e, w, h, vue, f, p, { centre = 0, large = LARGE, pas = PAS_LARGE, base = 0, haut = HAUT, pasH = PAS_HAUT } = {}) {
  const nc = Math.round(2 * large / pas) + 1, nh = Math.round(2 * haut / pasH) + 1, out = new Float32Array(nc * nh), { droite: D, haut: H, axe: A } = vue, az = Math.atan2(A[0], A[1]) / RAD, demi = Math.min(48, Math.atan(Math.hypot(w, h) / 2 / f) / RAD + 2), dir = []; for (let d = -demi; d <= demi; d += PAS_CAP) { const q = (az + d) * RAD, x = Math.sin(q), y = Math.cos(q); dir.push([az + d, x * D[0] + y * D[1], x * H[0] + y * H[1], x * A[0] + y * A[1]]); }
  const n0 = Math.hypot(D[2], H[2]) || 1, ux = D[2] / n0, uy = -H[2] / n0, decal = Array.from({ length: nh }, (_, k) => f * Math.tan((base - haut + k * pasH) * RAD)); let lus = 0;
  for (let i = 0; i < nc; i++) { const q = centre - large + i * pas, som = new Float32Array(nh); let n = 0; for (const [a, dx, dy, dz] of dir) { let k = (a + q) / PAS_CAP; k = ((k % p.n) + p.n) % p.n; const j = Math.floor(k), u = k - j, j1 = (j + 1) % p.n, ce = p.c[j] * (1 - u) + p.c[j1] * u, se = p.s[j] * (1 - u) + p.s[j1] * u, z = ce * dz + se * A[2]; if (z < .2) continue; const X = w / 2 + f * (ce * dx + se * D[2]) / z, Y = h / 2 - f * (ce * dy + se * H[2]) / z; if (X < 3 || X >= w - 3) continue; n++; // une crête qui sort du cadre compte comme non vue
      for (let m = 0; m < nh; m++) { const x = X - ux * decal[m] | 0, y = Y - uy * decal[m] | 0; if (x > 2 && x < w - 3 && y > 2 && y < h - 3) som[m] += e[y * w + x]; } } if (n > lus) lus = n; for (let m = 0; m < nh; m++) out[i * nh + m] = n > 12 ? som[m] / n : 0; }
  return { notes: out, nc, nh, lus };
}

// Une fois une place trouvée : quelle part de la crête de l'image est vraiment recouverte par la crête calculée ? Une crête qui ressemble sans être la bonne se croise avec elle, elle ne la recouvre pas.
export function recouvre(e, w, h, vue, f, p, cap, base) {
  const { droite: D, haut: H, axe: A } = vue, az = Math.atan2(A[0], A[1]) / RAD, demi = Math.min(48, Math.atan(Math.hypot(w, h) / 2 / f) / RAD + 2), n0 = Math.hypot(D[2], H[2]) || 1, dec = f * Math.tan(base * RAD), ux = D[2] / n0 * dec, uy = -H[2] / n0 * dec, tol = Math.max(2, Math.round(f * .012)), max = new Float32Array(w), vus = new Uint8Array(w); let n = 0, bon = 0;
  for (let x = 3; x < w - 3; x++) for (let y = 3; y < h - 3; y++) max[x] = Math.max(max[x], e[y * w + x]);
  for (let d = -demi; d <= demi; d += PAS_CAP) { let k = (az + d + cap) / PAS_CAP; k = ((k % p.n) + p.n) % p.n; const j = Math.floor(k), u = k - j, j1 = (j + 1) % p.n, ce = p.c[j] * (1 - u) + p.c[j1] * u, se = p.s[j] * (1 - u) + p.s[j1] * u, q = (az + d) * RAD, X = Math.sin(q) * ce, Y = Math.cos(q) * ce, z = X * A[0] + Y * A[1] + se * A[2]; if (z < .2) continue;
    const x = Math.round(w / 2 + f * (X * D[0] + Y * D[1] + se * D[2]) / z - ux), y = Math.round(h / 2 - f * (X * H[0] + Y * H[1] + se * H[2]) / z - uy); if (x < 3 || x >= w - 3 || vus[x]) continue; vus[x] = 1; if (max[x] < .25) continue; n++; let m = 0; for (let i = -tol; i <= tol; i++) if (y + i > 2 && y + i < h - 3) m = Math.max(m, e[(y + i) * w + x]); if (m > max[x] * .6) bon++; }
  return n > w * .4 ? bon / n : 0;
}
// La boussole et la gravité ont leur mot à dire : à ressemblance égale, le calage le plus proche d'elles l'emporte.
const avis = (i, k) => (((i * PAS_LARGE - LARGE) / 14) ** 2 + ((k * PAS_HAUT - HAUT) / 1.5) ** 2) / 2;
// --- Le calage : les notes de plusieurs regards s'ajoutent. Une seule image peut tromper ; un balayage, bien plus rarement.
export class Calage {
  constructor() { this.vues = new Map(); this.cap = null; this.haut = 0; }
  oublier() { this.vues.clear(); this.cap = null; this.haut = 0; }
  // `g` : grille de `noter` centrée sur `centre`. `cle` : direction du regard, pour ne pas compter dix fois la même image.
  ajouter(t, cle, centre, g) { if (g.lus < 20) return; let m = 0; for (const v of g.notes) m += v; m /= g.notes.length; let s = 0; for (const v of g.notes) s += (v - m) ** 2; s = Math.sqrt(s / g.notes.length) || 1; this.vues.set(cle, { t, centre, m, s, n: g.notes, lus: g.lus }); for (const [k, v] of this.vues) if (t - v.t > 25000) this.vues.delete(k); if (this.vues.size > 24) this.vues.delete(this.vues.keys().next().value); }
  // Le meilleur calage, avec sa marge sur le suivant et la part de crête vraiment vue dans l'image.
  mieux(centre) {
    if (!this.vues.size) return null; const S = new Float32Array(NCAP * NHAUT), B = new Float32Array(NCAP * NHAUT), P = new Float32Array(NCAP * NHAUT); for (const v of this.vues.values()) { const d = Math.round((centre - v.centre) / PAS_LARGE); for (let i = 0; i < NCAP; i++) { const j = i + d; if (j < 0 || j >= NCAP) continue; for (let k = 0; k < NHAUT; k++) { const q = v.n[j * NHAUT + k]; S[i * NHAUT + k] += (q - v.m) / v.s - avis(i, k); B[i * NHAUT + k] += q; P[i * NHAUT + k]++; } } }
    const N = this.vues.size; let b = 0; for (let i = 0; i < S.length; i++) if (S[i] > S[b]) b = i; const bi = Math.floor(b / NHAUT), bk = b % NHAUT; let autre = -Infinity; for (let i = 0; i < NCAP; i++) if (Math.abs(i - bi) * PAS_LARGE > 3) for (let k = 0; k < NHAUT; k++) if (S[i * NHAUT + k] > autre) autre = S[i * NHAUT + k];
    const fin = (a, m, c) => (a + c - 2 * m < -1e-6 ? .5 * (a - c) / (a + c - 2 * m) : 0), di = bi > 0 && bi < NCAP - 1 ? fin(S[b - NHAUT], S[b], S[b + NHAUT]) : 0, dk = bk > 0 && bk < NHAUT - 1 ? fin(S[b - 1], S[b], S[b + 1]) : 0;
    return { cap: centre - LARGE + (bi + di) * PAS_LARGE, haut: -HAUT + (bk + dk) * PAS_HAUT, force: S[b] / N, marge: (S[b] - autre) / Math.sqrt(N), vu: B[b] / (P[b] || 1), n: N, bord: bi < 2 || bi > NCAP - 3 || bk < 1 || bk > NHAUT - 2 };
  }
}
