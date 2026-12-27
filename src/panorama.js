// Panorama : ce que l'on voit d'un point, et où ça tombe à l'écran. Calculs purs, tout se passe sur l'appareil.
import { distance, distanceLigne, cumul } from './geo.js';
const R = 6371008.8, RAD = Math.PI / 180, N = 256;
// La Terre est ronde et l'air courbe un peu la lumière : à 90 km, un sommet paraît 550 m plus bas.
const CHUTE = .87 / (2 * R);
export const angle = (d, h, h0) => Math.atan((h - h0 - d * d * CHUTE) / d) / RAD;
export const cap = (a, b) => { const y = Math.sin((b[0] - a[0]) * RAD) * Math.cos(b[1] * RAD), x = Math.cos(a[1] * RAD) * Math.sin(b[1] * RAD) - Math.sin(a[1] * RAD) * Math.cos(b[1] * RAD) * Math.cos((b[0] - a[0]) * RAD); return (Math.atan2(y, x) / RAD + 360) % 360; };
export const ecartCap = (a, b) => ((a - b + 540) % 360) - 180;
export const ROSE = ['nord', 'nord-est', 'est', 'sud-est', 'sud', 'sud-ouest', 'ouest', 'nord-ouest'], rose = c => ROSE[Math.round(c / 45) % 8];
// Un rayon part de `p` : tout ce qui ne dépend que de sa direction est calculé une fois.
function rayon(p, az) { const s = Math.sin(p[1] * RAD), c = Math.cos(p[1] * RAD), sa = Math.sin(az * RAD), ca = Math.cos(az * RAD); return d => { const q = d / R, sq = Math.sin(q), cq = Math.cos(q), sl = s * cq + c * sq * ca; return [p[0] + Math.atan2(sa * sq * c, cq - s * sl) / RAD, Math.asin(sl) / RAD]; }; }
// Le relief par paliers : fin près de soi, plus grossier au loin. `tuiles` : Map « z/x/y » vers altitudes. Un palier absent laisse la place au suivant.
export const PALIERS = [[12, 5000], [11, 18000], [10, 32000], [8, 95000]];
export class Terrain {
  constructor(tuiles) { this.t = tuiles; }
  a(lon, lat, z) {
    const n = 2 ** z * N, s = Math.sin(lat * RAD), x = (lon + 180) / 360 * n - .5, y = (.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n - .5, i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j;
    const lire = (a, b) => { const k = this.t.get(`${z}/${Math.floor(a / N)}/${Math.floor(b / N)}`); return k ? k[((b % N + N) % N) * N + ((a % N + N) % N)] : NaN; };
    return (lire(i, j) * (1 - u) + lire(i + 1, j) * u) * (1 - v) + (lire(i, j + 1) * (1 - u) + lire(i + 1, j + 1) * u) * v;
  }
  alt(lon, lat, d = 0) { for (const [z, max] of PALIERS) { if (d > max) continue; const h = this.a(lon, lat, z); if (h === h) return h; } return NaN; }
}
// Les tuiles à charger pour voir depuis `b` (un point ou une zone).
export function tuilesAutour(b, paliers = PALIERS) {
  const l = []; for (const [z, m] of paliers) { const n = 2 ** z, dLat = m / 111320, dLon = m / (111320 * Math.cos((b.sud + b.nord) / 2 * RAD)), X = lon => Math.floor((lon + 180) / 360 * n), Y = lat => { const s = Math.sin(lat * RAD); return Math.floor((.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n); }; for (let x = X(b.ouest - dLon); x <= X(b.est + dLon); x++) for (let y = Y(b.nord + dLat); y <= Y(b.sud - dLat); y++) l.push([z, x, y]); } return l;
}
const pas = d => Math.max(35, d * .008);
// Bandes de distance : chacune a sa crête, pour dessiner les plans l'un derrière l'autre.
export const BANDES = [1500, 5000, 14000, 35000, 90000], PAS_CAP = .25;
export async function horizon(sol, p, h0, souffle = () => {}) {
  const n = 360 / PAS_CAP, bandes = BANDES.map(() => new Float32Array(n).fill(-90)), haut = new Float32Array(n).fill(-90);
  for (let k = 0; k < n; k++) { const f = rayon(p, k * PAS_CAP); for (let d = 40, b = 0; d < BANDES.at(-1); d += pas(d)) { while (d > BANDES[b]) b++; const q = f(d), h = sol.alt(q[0], q[1], d); if (h !== h) continue; const a = angle(d, h, h0); if (a > bandes[b][k]) bandes[b][k] = a; if (a > haut[k]) haut[k] = a; } if (k % 90 === 89) await souffle(); }
  return { bandes, haut };
}
export const crete = (haut, az) => { const x = ((az % 360) + 360) % 360 / PAS_CAP, i = Math.floor(x), u = x - i; return haut[i % haut.length] * (1 - u) + haut[(i + 1) % haut.length] * u; };
// Le lieu dépasse-t-il tout ce qui se trouve devant lui ? L'altitude de la carte passe avant celle du relief, qui rabote les pointes.
export function voir(sol, p, h0, l) {
  const d = distance(p, l.coord); if (d < 60 || d > BANDES.at(-1)) return null; const az = cap(p, l.coord), z = sol.alt(l.coord[0], l.coord[1], d), alt = l.alt && !(Math.abs(l.alt - z) > 400) ? Math.max(l.alt, l.type === 'sommet' ? z || 0 : 0) : z; if (!(alt === alt)) return null;
  const a = angle(d, alt, h0), f = rayon(p, az), fin = d - Math.max(110, d * .02); let m = -90; for (let x = 40; x < fin; x += pas(x)) { const q = f(x), h = sol.alt(q[0], q[1], x); if (h === h) m = Math.max(m, angle(x, h, h0)); }
  return a >= m - (d < 32000 ? .06 : 0) ? { ...l, az, el: a, d, alt: Math.round(l.alt || alt) } : null;
}
// Ce que l'on montre d'abord : ton parcours, puis ce qui est proche, haut et connu.
export const poids = (l, h0) => (l.parcours ? 6 : 0) + Math.log2(60000 / Math.max(400, l.d)) + (l.alt - h0) / 450 + (l.wiki ? 1.5 : 0) + (l.type === 'sommet' ? .8 : l.type === 'col' ? 0 : .4);
// Où passe le parcours : ce lieu en fait-il partie ?
export function surParcours(t, l) { let m = null; (t?.etapes || []).forEach((e, j) => { const c = e.coords; if (!c?.length) return; const d = distanceLigne(l.coord, c); if (d < (l.type === 'refuge' ? 150 : 180) && (!m || d < m.ecart)) { let k = 0, mk = Infinity; c.forEach((x, i) => { const q = distance(x, l.coord); if (q < mk) { mk = q; k = i; } }); m = { j, km: cumul(c.slice(0, k + 1)).at(-1) / 1000, ecart: d }; } }); return m; }
// --- De la position du téléphone à l'écran. Trois vecteurs (est, nord, haut) : droite de l'écran, haut de l'écran, axe de la caméra.
const tourner = ([e, n, h], q) => { const c = Math.cos(q * RAD), s = Math.sin(q * RAD); return [e * c + n * s, n * c - e * s, h]; };
export function repere({ alpha = 0, beta = 0, gamma = 0 }, ecran = 0, decalage = 0) {
  const a = alpha * RAD, b = beta * RAD, g = gamma * RAD, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cg = Math.cos(g), sg = Math.sin(g), ce = Math.cos(ecran * RAD), se = Math.sin(ecran * RAD);
  const x = [ca * cg - sa * sb * sg, sa * cg + ca * sb * sg, -cb * sg], y = [-sa * cb, ca * cb, sb], z = [ca * sg + sa * sb * cg, sa * sg - ca * sb * cg, cb * cg];
  return { droite: tourner(x.map((v, i) => v * ce - y[i] * se), decalage), haut: tourner(y.map((v, i) => v * ce + x[i] * se), decalage), axe: tourner(z.map(v => -v), decalage) };
}
export const regard = (az, el) => { const c = Math.cos(az * RAD), s = Math.sin(az * RAD), k = Math.cos(el * RAD), q = Math.sin(el * RAD); return { droite: [c, -s, 0], haut: [-s * q, -c * q, k], axe: [s * k, c * k, q] }; };
export const capDe = v => (Math.atan2(v[0], v[1]) / RAD + 360) % 360, hauteurDe = v => Math.asin(Math.max(-1, Math.min(1, v[2]))) / RAD;
// iPhone : la boussole donne le cap du haut du téléphone, l'orientation part d'un cap quelconque. Leur écart recale tout.
// Presque à plat ou penché en arrière, ces deux caps ne disent plus la même chose : on n'apprend qu'entre les deux.
export function recalage(o, boussole) { const y = repere(o).haut, axe = repere(o).axe, plat = Math.hypot(y[0], y[1]); if (!Number.isFinite(boussole)) return null; return { q: ecartCap(boussole, capDe(plat > .15 && axe[2] < .1 ? y : axe)), sur: o.beta > 15 && o.beta < 80 && Math.abs(o.gamma) < 40 }; }
export function projeter(v, f, L, H, az, el) { const k = Math.cos(el * RAD), d = [Math.sin(az * RAD) * k, Math.cos(az * RAD) * k, Math.sin(el * RAD)], p = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], z = p(d, v.axe); return z < .08 ? null : [L / 2 + f * p(d, v.droite) / z, H / 2 - f * p(d, v.haut) / z]; }
// Longueur focale en pixels d'écran. Grand angle principal d'un téléphone en vidéo : environ 66° sur le grand côté, en attendant la vraie mesure (suivi.js). `video` : taille de l'image reçue, recadrée pour remplir l'écran.
export const CHAMP = 66;
export function focale(L, H, video = null, champ = CHAMP) { if (!video?.[0]) return Math.min(L, H * 1.3) / 2 / Math.tan((L > H ? 34 : 28) * RAD); const k = Math.max(L / video[0], H / video[1]); return Math.max(...video) * k / 2 / Math.tan(champ / 2 * RAD); }
// Étiquettes accrochées au paysage : chacune flotte juste au-dessus de la crête, à la verticale de son sommet, et bouge avec lui.
// `avant` : les rangées de l'image précédente, gardées tant que c'est possible pour que rien ne saute. `yc` : hauteur de la crête à cet endroit.
export function accrocher(points, L, avant = new Map(), { rangees = 4, y0 = 74, pasY = 46, haut = 40, max = 14, serrer = false } = {}) {
  const pris = [], out = [], note = p => p.poids + (avant.has(p.l) ? 1.2 : 0);
  for (const p of [...points].sort((a, b) => note(b) - note(a))) {
    if (out.length >= max) break; const w = p.w, x = serrer ? Math.max(6, Math.min(L - w - 6, p.x - w / 2)) : p.x - w / 2, sol = Math.min(p.y, p.yc ?? p.y) - 58, deja = avant.get(p.l), ordre = Array.from({ length: rangees }, (_, r) => r); if (deja != null && deja < rangees) ordre.unshift(deja);
    for (const r of ordre) { const y = Math.max(y0, sol - r * pasY); if (y + haut > p.y - 4) continue; if (pris.some(q => x < q[1] + 5 && x + w > q[0] - 5 && y < q[3] + 4 && y + haut > q[2] - 4)) continue; pris.push([x, x + w, y, y + haut]); out.push({ ...p, gauche: x, y1: y, large: w, r }); break; }
  }
  return out;
}
