// Suivi du téléphone pour la caméra : où regardait l'objectif au moment exact où l'image a été prise ? Calculs purs.
// Trois sources, chacune pour ce qu'elle fait bien : le gyroscope pour le mouvement, la boussole pour un premier cap, l'image pour tout caler.
import { capDe, ecartCap, repere } from './panorama.js';
const RAD = Math.PI / 180, borne = (x, a, b) => Math.max(a, Math.min(b, x)), scal = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
export const tourner = (m, q) => { if (!q) return m; const c = Math.cos(q * RAD), s = Math.sin(q * RAD), f = ([e, n, h]) => [e * c + n * s, n * c - e * s, h]; return { droite: f(m.droite), haut: f(m.haut), axe: f(m.axe) }; };
// Relever la vue de `q` degrés, autour de l'horizontale qui passe à droite du regard.
export function incliner(m, q) { if (!q) return m; const p = Math.hypot(m.axe[0], m.axe[1]); if (p < .05) return m; const k = [m.axe[1] / p, -m.axe[0] / p, 0], c = Math.cos(q * RAD), s = Math.sin(q * RAD), f = v => { const d = scal(k, v) * (1 - c), x = [k[1] * v[2] - k[2] * v[1], k[2] * v[0] - k[0] * v[2], k[0] * v[1] - k[1] * v[0]]; return v.map((a, i) => a * c + x[i] * s + k[i] * d); }; return { droite: f(m.droite), haut: f(m.haut), axe: f(m.axe) }; }
const norme = v => { const n = Math.hypot(...v) || 1; return v.map(x => x / n); };
// Trois vecteurs presque d'équerre redeviennent d'équerre.
const equerre = (axe, haut) => { const z = norme(axe), k = scal(haut, z), y = norme(haut.map((v, i) => v - k * z[i])); return { axe: z, haut: y, droite: [z[1] * y[2] - z[2] * y[1], z[2] * y[0] - z[0] * y[2], z[0] * y[1] - z[1] * y[0]] }; };
const meler = (a, b, u) => equerre(a.axe.map((v, i) => v + (b.axe[i] - v) * u), a.haut.map((v, i) => v + (b.haut[i] - v) * u));
// Le cap qu'indique une orientation, même téléphone à plat.
export const capRef = m => capDe(Math.hypot(m.axe[0], m.axe[1]) > .4 ? m.axe : m.haut);

// --- Les orientations des deux dernières secondes, pour retrouver celle d'un instant passé.
export class Memoire {
  constructor(duree = 6000) { this.l = []; this.duree = duree; }
  ajouter(t, m) { const d = this.l.at(-1); if (d && t <= d.t) return; if (d && t - d.t > 1500) this.l.length = 0; this.l.push({ t, ...m }); while (this.l[0].t < t - this.duree) this.l.shift(); }
  vider() { this.l.length = 0; }
  get derniere() { return this.l.at(-1); }
  a(t) { const l = this.l; if (!l.length) return null; const d = l.at(-1); if (t >= d.t) { const p = l.at(-2); return !p || d.t - p.t > 80 ? d : meler(p, d, 1 + Math.min(t - d.t, 30) / (d.t - p.t)); } if (t <= l[0].t) return l[0]; let i = 0, j = l.length - 1; while (j - i > 1) { const k = i + j >> 1; l[k].t <= t ? i = k : j = k; } return meler(l[i], l[j], (t - l[i].t) / (l[j].t - l[i].t)); }
  // Moyenne centrée sur l'instant : elle efface le tremblement des capteurs sans prendre de retard.
  lisse(t, demi = 45) { const d = this.derniere; if (!d) return null; const w = borne(d.t - t, 0, demi); if (w < 6) return this.a(t); const x = [0, 0, 0], y = [0, 0, 0]; for (let k = -3; k <= 3; k++) { const m = this.a(t + w * k / 3), p = 4 - Math.abs(k); for (let i = 0; i < 3; i++) { x[i] += m.axe[i] * p; y[i] += m.haut[i] * p; } } return equerre(x, y); }
  // Vitesse de rotation, en degrés par seconde.
  vitesse(t, dt = 100) { const a = this.a(t - dt), b = this.a(t); return a && b ? Math.acos(borne(scal(a.axe, b.axe), -1, 1)) / RAD / dt * 1000 : 0; }
}

// --- Le nord. La boussole d'un téléphone ondule de plusieurs degrés : la suivre fait glisser les noms.
// On prend sa valeur médiane au départ, puis on n'y touche presque plus : le gyroscope, lui, ne bouge pas.
const mediane = l => { const r = l[0], d = l.map(x => ecartCap(x, r)).sort((a, b) => a - b); return r + d[d.length >> 1]; };
export class Nord {
  constructor() { this.l = []; this.q = null; this.saut = 0; }
  // `q` : écart entre le cap de la boussole et celui du gyroscope. `sur` : le téléphone est dans une position où elle se lit bien.
  ajouter(t, q, sur = true, fige = false) {
    if (!Number.isFinite(q)) return; this.t0 ??= t; this.l.push({ t, q, sur }); while (this.l[0].t < t - 4000) this.l.shift(); const surs = this.l.filter(x => x.sur), l = surs.length >= 8 ? surs : this.l; if (this.q != null && (fige || t - this.vu < 100)) return; const dt = this.vu ? (t - this.vu) / 1000 : 0; this.vu = t; const m = mediane(l.map(x => x.q));
    if (this.q == null || t - this.t0 < 1500 || (!this.appris && surs.length >= 8)) { this.q = m; this.appris = surs.length >= 8; return; }
    // La boussole vient d'être étalonnée : une correction franche vaut mieux qu'un long glissement.
    const e = ecartCap(m, this.q), serre = l.length > 20 && l.every(x => Math.abs(ecartCap(x.q, m)) < 5); if (Math.abs(e) > 14 && serre && t - this.saut > 5000) { this.saut = t; this.q = m; return; }
    if (l !== this.l || surs.length === this.l.length) this.q += borne(e, -.03 * dt, .03 * dt);
  }
}

// --- L'objectif. Son angle de vue et le retard de l'image changent d'un téléphone à l'autre : on les mesure en comparant
// ce que l'image défile avec ce que le téléphone tourne.
export class Objectif {
  constructor(f0, retard0, w = 0, h = 0) { this.w = w; this.h = h; this.f = f0; this.f0 = f0; this.retard = retard0; this.l = []; this.poids = 0; this.mesure = false; }
  // Déplacement de l'image (en pixels) entre deux prises de vue, avec la confiance de la mesure.
  ajouter(t0, t1, x, y) { this.l.push({ t0, t1, x, y }); if (this.l.length > 170) this.l.shift(); }
// Déplacement moyen attendu dans l'image, en parts de focale, sur neuf points : au bord, l'image défile plus vite qu'au centre.
  static predire(mem, t0, t1, u = 0, v = 0) { const a = mem.a(t0), b = mem.a(t1); let x = 0, y = 0, n = 0; for (const i of u ? [-u, 0, u] : [0]) for (const j of v ? [-v, 0, v] : [0]) { const d = a.axe.map((q, k) => q + i * a.droite[k] + j * a.haut[k]), z = scal(d, b.axe); if (z < .2) continue; x += scal(d, b.droite) / z - i; y -= scal(d, b.haut) / z - j; n++; } return n ? [x / n, y / n] : [0, 0]; }
  attendu(mem, t0, t1, r = this.retard) { return Objectif.predire(mem, t0 - r, t1 - r, this.w * .354 / this.f, this.h * .354 / this.f); }
  // Pour chaque retard possible : la focale qui explique le mieux l'image, et ce qui reste inexpliqué.
  essai(mem, r, fixe = 0) {
    let op = 0, pp = 0, oo = 0; const v = [], deb = mem.l[0]?.t ?? 0, fin = mem.derniere?.t ?? 0; for (const e of this.l) { if (e.t0 - r < deb || e.t1 - r > fin) continue; const [x, y] = this.attendu(mem, e.t0, e.t1, r); v.push([e, x, y]); } if (v.length < 25) return null;
    let f = this.f; for (let k = 0; k < 3; k++) { op = pp = oo = 0; for (const [e, x, y] of v) { const w = k ? 1 / (1 + ((e.x - f * x) ** 2 + (e.y - f * y) ** 2) / 1.5) : 1; op += w * (e.x * x + e.y * y); pp += w * (x * x + y * y); oo += w * (e.x * e.x + e.y * e.y); } f = fixe || op / (pp || 1e-9); } return { f, reste: fixe ? Math.max(1e-6, 1 - (2 * f * op - f * f * pp) / (oo || 1e-9)) : 1 - op * op / (pp * oo || 1e-9), energie: Math.sqrt(v.reduce((s, [, x, y]) => s + x * x + y * y, 0)), n: v.length };
  }
  // `fixe` : la crête a déjà donné la focale, bien plus juste ; il ne reste que le retard à mesurer.
  regler(mem, fixe = false) {
    const pas = 15, l = []; for (let r = -45; r <= 240; r += pas) l.push([r, this.essai(mem, r, fixe ? this.f : 0)]); const bons = l.filter(x => x[1]); if (bons.length < 5) return false; let i = 0; bons.forEach((x, k) => { if (x[1].reste < bons[i][1].reste) i = k; }); const [r, m] = bons[i], a = bons[i - 1]?.[1].reste, c = bons[i + 1]?.[1].reste;
    // Il faut avoir vraiment bougé, et que l'image suive : sinon on garde ce que l'on savait.
    if (!(a > 0 && c > 0) || m.energie < .12 || m.reste > .12 || m.f < this.f0 * .55 || m.f > this.f0 * 1.9) return false; const pire = Math.max(...bons.map(x => x[1].reste)); const net = pire > m.reste * 2.5 + .01, fin = r + pas / 2 * (a - c) / (a - 2 * m.reste + c || 1), g = this.mesure ? .3 : 1;
    if (!fixe) this.f += (m.f - this.f) * g; if (net) this.retard += (fin - this.retard) * g; this.mesure = true; this.reste = m.reste; return true;
  }
}
// Orientation d'un évènement du navigateur, dans le repère du gyroscope.
export const lire = (e, ecran) => repere(e, ecran, 0);
