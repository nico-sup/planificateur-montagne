// Tracer une sortie point par point : l'app relie les points dans leur ordre, sans rien changer à cet ordre. Revenir par le même chemin est permis. Calculs purs.
import { cumul, distance, distanceSegment, duree } from './geo.js';
import { bilan, mesurer } from './planner.js';
import { au, du } from './classiques.js';
export const POINTS_MAX = 40, LOIN = 40; // km à vol d'oiseau entre deux points
export const MODES = { route: 'Plutôt route', chemin: 'Plutôt chemins' };
const cle = (a, b, mode) => `${mode}|${a.coord}|${b.coord}`, pareil = (a, b) => distance(a.coord, b.coord) < 1;
export const lirePoints = v => (Array.isArray(v) ? v : []).filter(p => Array.isArray(p?.coord) && p.coord.length === 2 && p.coord.every(Number.isFinite) && Math.abs(p.coord[0]) <= 180 && Math.abs(p.coord[1]) <= 85).slice(0, POINTS_MAX).map(p => ({ coord: p.coord.map(x => +x.toFixed(5)), ...(p.nom ? { nom: String(p.nom).slice(0, 80) } : {}) }));

// ---- Morceaux : { coords, segments } entre deux points ----
export const retourner = x => ({ coords: x.coords.slice().reverse(), segments: x.segments.slice().reverse() });
const longueur = x => cumul(x.coords).at(-1);
// La partie d'un morceau entre deux distances, en mètres. Le sol suit, au prorata.
export function couper(x, m0, m1) {
  const d = cumul(x.coords), en = m => { let i = 1; while (i < d.length - 1 && d[i] < m) i++; const t = d[i] > d[i - 1] ? Math.min(1, Math.max(0, (m - d[i - 1]) / (d[i] - d[i - 1]))) : 0; return x.coords[i - 1].map((v, k) => v + (x.coords[i][k] - v) * t); };
  const coords = [en(m0), ...x.coords.filter((_, i) => d[i] > m0 + .5 && d[i] < m1 - .5), en(m1)], total = x.segments.reduce((a, s) => a + s.m, 0), k = d.at(-1) ? total / d.at(-1) : 1, segments = []; let la = 0;
  for (const s of x.segments) { const m = Math.min(la + s.m, m1 * k) - Math.max(la, m0 * k); if (m > 0) segments.push({ m, tags: s.tags }); la += s.m; }
  return { coords, segments };
}
export function coller(l) { const coords = [], segments = [], bouts = []; for (const x of l) { const i0 = Math.max(0, coords.length - 1), saute = coords.length && distance(coords.at(-1), x.coords[0]) < 1; coords.push(...(saute ? x.coords.slice(1) : x.coords)); segments.push(...x.segments); bouts.push([saute ? i0 : i0 && i0 + 1, coords.length - 1]); } return { coords, segments, bouts }; }
// Les passages d'une trace à moins de `tolerance` mètres d'un point, en mètres depuis son début : un par passage.
function passagesA(c, d, p, tolerance) {
  const out = [], kx = Math.cos(p[1] * Math.PI / 180); let ici = null;
  for (let i = 1; i < c.length; i++) {
    const e = distanceSegment(p, c[i - 1], c[i]); if (e > tolerance) { ici = null; continue; } if (ici && e >= ici.e) { if (e > ici.vu + 3 || d[i] - ici.m > 4 * tolerance) ici = null; else ici.vu = e; continue; }
    const ux = (c[i][0] - c[i - 1][0]) * kx, uy = c[i][1] - c[i - 1][1], n = ux * ux + uy * uy, t = n ? Math.max(0, Math.min(1, ((p[0] - c[i - 1][0]) * kx * ux + (p[1] - c[i - 1][1]) * uy) / n)) : 0, x = { e, vu: e, m: d[i - 1] + t * (d[i] - d[i - 1]) };
    if (ici) Object.assign(ici, x); else out.push(ici = x);
  }
  const min = Math.min(...out.map(x => x.e)); return out.filter(x => x.e <= min + 3); // en s'éloignant du point, la trace reste un moment à portée : ce n'est pas un autre passage
}
// Le point suivant est sur ce qu'on a déjà tracé : on y va par la même trace, dans un sens ou dans l'autre, sans rien demander au serveur. `faits` : les morceaux d'avant, le dernier en dernier.
// Null si le point n'y est pas, ou si y aller par là serait un trop grand détour (le bout d'une grande boucle, par exemple).
// Un point déjà posé peut être un peu à l'écart de la trace : `tolerance` est alors plus large.
export function reprendre(faits, b, tolerance = 12) {
  if (!faits.length) return null; const x = coller(faits), c = x.coords, d = cumul(c), de = passagesA(c, d, c.at(-1), 3), vers = passagesA(c, d, b.coord, tolerance); let mieux = null;
  for (const u of de) for (const v of vers) { const l = Math.abs(u.m - v.m); if (!mieux || l < mieux.l) mieux = { l, a: Math.min(u.m, v.m), b: Math.max(u.m, v.m), recule: v.m < u.m }; }
  if (!mieux || mieux.l < 5) return null; const seul = x.bouts.some(([i, j]) => mieux.a >= d[i] - 1 && mieux.b <= d[j] + 1);
  if (!seul && mieux.l > 2.5 * distance(c.at(-1), b.coord) + 500) return null; const y = couper(x, mieux.a, mieux.b); return mieux.recule ? retourner(y) : y;
}
// Ce qui est déjà calculé, dans un sens ou dans l'autre : à pied, un chemin se prend dans les deux.
export class Memoire {
  l = new Map();
  lire(a, b, mode) { const k = cle(a, b, mode); if (pareil(a, b)) return { coords: [], segments: [] }; const x = this.l.get(k); if (x) return x; const y = this.l.get(cle(b, a, mode)); if (!y) return null; const r = retourner(y); this.l.set(k, r); return r; }
  garder(a, b, mode, x) { this.l.set(cle(a, b, mode), x); }
  // Un morceau par paire de points, null s'il manque.
  suite(points, mode) { return points.slice(1).map((p, i) => this.lire(points[i], p, mode)); }
}
// Ce qui se déduit de la trace déjà faite, pour le morceau i, en remontant tant que les morceaux se suivent. Null : il faut demander au serveur.
export function deduire(points, suite, i) { const faits = []; for (let k = i - 1; k >= 0 && suite[k]?.coords.length; k--) faits.unshift(suite[k]); return reprendre(faits, points[i + 1], points.slice(0, i + 1).some(p => pareil(p, points[i + 1])) ? 150 : 12); }
// ---- Gestes sur la liste de points : chacun rend une nouvelle liste ----
export const ferme = l => l.length > 2 && distance(l[0].coord, l.at(-1).coord) < 30;
export const allerRetour = l => (l.length < 2 || ferme(l) || l.length * 2 - 1 > POINTS_MAX ? null : [...l, ...l.slice(0, -1).reverse()]);
export const deplacer = (l, i, coord) => l.map(p => (pareil(p, l[i]) ? { coord: coord.map(x => +x.toFixed(5)) } : p)); // l'aller et le retour bougent ensemble
// Deux fois le même point de suite n'a pas de sens : retirer le bout d'un aller-retour enlève aussi son double.
export const retirer = (l, i) => l.filter((_, j) => j !== i).filter((p, j, x) => !j || !pareil(p, x[j - 1]));
export function echanger(l, i, j) { if (j < 0 || j >= l.length) return l; const x = l.slice(); [x[i], x[j]] = [x[j], x[i]]; return x.filter((p, k) => !k || !pareil(p, x[k - 1])); }
export const role = (l, i) => (i === 0 ? 'Départ' : i === l.length - 1 ? 'Arrivée' : `Passage ${i}`);
// Un seul repère par endroit : « D·A », « 1·3 ».
export function reperesDe(l) { const out = []; l.forEach((p, i) => { const s = i === 0 ? 'D' : i === l.length - 1 ? 'A' : String(i), x = out.find(y => pareil(y.p, p)); if (x) { x.signe += `·${s}`; x.fin ||= s === 'A'; } else out.push({ p, i, signe: s, fin: s === 'A' || s === 'D' }); }); return out; }

// ---- La sortie ----
// Ce qui est parcouru deux fois dans la même sortie, aller et retour comptés. Le calcul des séjours ne regarde que d'un jour à l'autre.
export function repasse(coords) {
  const d = cumul(coords), PAS = 40, pts = []; let i = 1; for (let m = 0; m <= d.at(-1); m += PAS) { while (i < d.length - 1 && d[i] < m) i++; const t = d[i] > d[i - 1] ? (m - d[i - 1]) / (d[i] - d[i - 1]) : 0; pts.push([0, 1].map(k => coords[i - 1][k] + (coords[i][k] - coords[i - 1][k]) * t)); }
  const c = new Map(), k = Math.cos(coords[0][1] * Math.PI / 180), T = PAS / 111320, cle = (x, y) => `${x},${y}`, vus = new Set();
  pts.forEach((p, n) => { const x = Math.floor(p[0] * k / T), y = Math.floor(p[1] / T); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const q of c.get(cle(x + a, y + b)) || []) if (n - q > 5 && distance(p, pts[q]) < 28) { vus.add(n); vus.add(q); } const l = c.get(cle(x, y)); if (l) l.push(n); else c.set(cle(x, y), [n]); });
  return Math.min(d.at(-1), vus.size * PAS);
}
const SANS_ZONE = { equipes: [], glaciers: [], lieux: [], spots: [] };
export const chiffrer = (morceaux, c) => { const x = coller(morceaux.filter(m => m?.coords.length)); return x.coords.length > 1 ? { ...x, ...mesurer([], x, SANS_ZONE, c) } : null; };
export function nommer(points, b, depart) {
  const ou = depart ? ` depuis ${depart}` : '', but = points.slice(1).find((p, i, l) => p.nom && p.nom !== depart && (i < l.length - 1 || !b.estBoucle))?.nom, retour = b.repeteKm / Math.max(.1, b.km) > .8;
  if (!b.estBoucle) return but ? `${depart ? `${depart} vers ` : 'Vers '}${but}` : `Traversée${ou}`; return retour ? `Aller-retour${but ? ` ${au(but)}` : ''}${ou}` : `Boucle${but ? ` ${du(but)}` : ''}${ou}`;
}
// Même forme qu'un séjour d'un jour : la fiche, « Démarrer », le GPX et le mode hors ligne n'ont rien à apprendre.
export function sortie(points, morceaux, c, { nom = '', depart = null, pays = null, altitudes = null } = {}) {
  const x = coller(morceaux.filter(m => m.coords.length)), coords = altitudes || x.coords, bout = i => { let k = -1; const n = morceaux.slice(0, i).filter(m => m.coords.length).length; if (n) k = x.bouts[n - 1][1]; else k = 0; return coords[k]; };
  const pts = points.map((p, i) => { const q = bout(i), m = points.findIndex(y => pareil(y, p)); return { id: `P${m}`, nom: p.nom || (m === 0 && depart) || role(points, m), type: 'point', coord: q.slice(0, 2), alt: Math.round(q[2]) }; });
  const e = { points: pts, coords, segments: x.segments, altitudes: altitudes ? 'IGN' : 'relief', doutes: [], ...mesurer(pts, { coords, segments: x.segments }, SANS_ZONE, c) }, b = bilan([e], c, null); b.repeteKm = repasse(coords) / 1000;
  if (b.estBoucle && pts.at(-1).id !== 'P0') pts[pts.length - 1] = { ...pts.at(-1), id: 'P0' };
  const titre = nom.trim() || nommer(points, b, depart); e.titre = titre;
  return { nom: titre, accroche: '', atouts: [], limites: [], etapes: [e], bilan: b, classique: 'main', pays, lu: Date.now(), spots: [], cols: [], bouts: x.bouts };
}
// Rouvrir une sortie enregistrée : ses morceaux reviennent sans rien redemander.
export function rouvrir(s, memoire) {
  const { points, mode, segments } = s.traceur, t = s.props[0], c = t.etapes[0].coords; let n = 0;
  points.slice(1).forEach((p, i) => { if (pareil(p, points[i])) return; const b = t.bouts?.[n], seg = segments?.[n]; n++; if (b && seg) memoire.garder(points[i], p, mode, { coords: c.slice(b[0], b[1] + 1), segments: seg }); });
}
export const segmentsDe = morceaux => morceaux.filter(m => m.coords.length).map(m => m.segments.map(({ m: l, tags }) => ({ m: Math.round(l), tags: Object.fromEntries(['highway', 'sac_scale', 'trail_visibility', 'route_hiking_iwn', 'route_hiking_nwn', 'route_hiking_rwn'].filter(k => tags[k]).map(k => [k, tags[k]])) })));
export const temps = (x, vitesse) => duree(x.km, x.dplus, vitesse);
