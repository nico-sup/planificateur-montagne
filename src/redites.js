// Ce qu'on marche deux fois : le même sentier, ou un sentier jumeau à quelques mètres. C'est ce qui donne l'impression de revenir sur ses pas.
// Deux passages comptent s'ils sont à moins de 30 m l'un de l'autre, à la même hauteur (deux lacets d'une montée ne le sont pas) et séparés d'au moins 250 m de marche.
import { distance } from './geo.js';
const PAS = 25, PRES = 30, HAUTEUR = 10, ECART = 250;
// Croisement : on repasse par un endroit déjà traversé, au moins un kilomètre de marche plus tard, même par un autre sentier. Par un col, il suffit de passer à 120 m.
// L'accès d'un refuge et le départ d'une boucle n'en sont pas.
const PLUS_TARD = 1000, BOUT = 1500, AU_COL = 120;
export function redites(jours, cols = []) {
  const pts = []; let d = 0; // lon, lat, altitude, distance parcourue, jour
  jours.forEach((coords, j) => coords.forEach((q, i) => {
    if (!i) { pts.push([q[0], q[1], q[2] || 0, d, j, 0]); return; }
    const p = coords[i - 1], m = distance(p, q), n = Math.max(1, Math.ceil(m / PAS)); for (let k = 1; k <= n; k++) { const t = k / n; pts.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, (p[2] || 0) + ((q[2] || 0) - (p[2] || 0)) * t, d + m * t, j, m / n]); } d += m;
  }));
  const r = { m: 0, long: 0, parJour: jours.map(() => 0), croisements: [] }, retour = (o, p) => p - o > PLUS_TARD && !(o < BOUT && d - p < BOUT); let dernier = -Infinity; if (pts.length < 2) return r;
  const ky = 110570, kx = 111320 * Math.cos(pts[0][1] * Math.PI / 180), grille = new Map(), cle = (a, b) => a * 1e6 + b; let suite = 0, trou = 0;
  for (const p of pts) {
    const x = p[0] * kx, y = p[1] * ky, a = Math.floor(x / PRES), b = Math.floor(y / PRES); let vu = null, bout = 0;
    for (let i = -1; i <= 1 && !vu; i++) for (let k = -1; k <= 1 && !vu; k++) for (const o of grille.get(cle(a + i, b + k)) || []) if (p[3] - o[3] > ECART && Math.abs(p[2] - o[2]) < HAUTEUR && (o[0] - x) ** 2 + (o[1] - y) ** 2 < PRES * PRES) { vu = o; if (!suite && p[3] - o[3] < ECART + 3 * PAS) bout = ECART / 2; break; }
    if (vu) { if (p[3] - dernier > 300 && retour(vu[3], p[3])) r.croisements.push({ de: vu[4] + 1, jour: p[4] + 1, m: p[3], avant: vu[3], col: null }); dernier = p[3]; }
    if (vu) { const m = p[5] + bout; r.m += m; r.parJour[p[4]] += m; suite += m; /* demi-tour : ses premiers mètres comptent aussi */ trou = 0; if (suite > r.long) r.long = suite; } else if ((trou += p[5]) > 60) suite = 0; // un croisement ne fait pas une redite, un petit écart ne la coupe pas
    const c = cle(a, b), g = grille.get(c), o = [x, y, p[2], p[3], p[4]]; if (g) g.push(o); else grille.set(c, [o]);
  }
  for (const c of cols) {
    const x = c.coord[0] * kx, y = c.coord[1] * ky, passes = []; for (let i = 0; i < pts.length; i += 3) { const p = pts[i]; if (Math.abs(p[1] * ky - y) < AU_COL && (p[0] * kx - x) ** 2 + (p[1] * ky - y) ** 2 < AU_COL * AU_COL) { const q = passes.at(-1); if (q && p[3] - q.fin < PLUS_TARD) q.fin = p[3]; else passes.push({ debut: p[3], fin: p[3], jour: p[4] + 1 }); } }
    for (let i = 1; i < passes.length; i++) { const p = passes[i]; if (!retour(passes[0].fin, p.debut)) continue; const deja = r.croisements.find(q => q.m > p.debut - 300 && q.m < p.fin + 300); if (deja) deja.col ??= c.nom; else r.croisements.push({ de: passes[0].jour, jour: p.jour, m: p.debut, avant: passes[0].fin, col: c.nom }); }
  }
  return r;
}
// Les règles. Un tronçon déjà marché coûte d'abord 12 fois son prix, puis 6 : un vrai détour est essayé avant le demi-tour. ANCIEN sert de repère, quand aucun détour ne tient dans la journée.
export const REPASSER = [12, 6], ANCIEN = 3;
// Au-delà, un séjour revient trop sur ses pas : plus de 6 % du chemin, ou plus de 1,5 km d'affilée (l'accès d'un refuge en cul-de-sac tient dessous).
export const PART_MAX = .06, SUITE_MAX = 1.5;
export const revient = b => (b.repeteKm || 0) / Math.max(1, b.km || 0) > PART_MAX || (b.demiTourKm || 0) > SUITE_MAX;
// Points retirés à la note : rien jusqu'à 2 % (l'entrée d'un village), puis vite beaucoup. Chaque croisement coûte aussi, et plus encore à un col.
export const COUT_CROISEMENT = { col: 20, autre: 12 };
export const enCroisant = b => (b.croisements || []).reduce((a, x) => a + (x.col ? COUT_CROISEMENT.col : COUT_CROISEMENT.autre), 0);
// Dit simplement ce qui reste : « Tu repasses par le Col X, jours 1 et 3 ». null s'il n'y a rien, ou si le séjour a été fait avant cette règle.
export function direCroisements(b) {
  const l = b.croisements || []; if (!l.length) return null; const jours = x => (x.de === x.jour ? `jour ${x.jour}` : `jours ${x.de} et ${x.jour}`), cols = [...new Map(l.filter(x => x.col).map(x => [`${x.col}|${jours(x)}`, `${x.col} (${jours(x)})`])).values()], n = l.filter(x => !x.col).length;
  return `Tu repasses par ${[...cols, ...(n ? [`${n} ${cols.length ? 'autre' + (n > 1 ? 's' : '') + ' ' : ''}carrefour${n > 1 ? 's' : ''}${n === 1 ? ` (${jours(l.find(x => !x.col))})` : ''}`] : [])].join(' et ')}.`;
}
export const surSesPas = b => Math.min(120, enCroisant(b)) + Math.min(80, 250 * Math.max(0, (b.repeteKm || 0) / Math.max(1, b.km || 0) - .02) + 6 * Math.max(0, (b.demiTourKm || 0) - .5));
// Garde les séjours qui ne reviennent pas sur leurs pas. S'il y en a moins de `mini`, on complète avec ceux qui reviennent le moins. Une envie que les autres ne tiennent pas garde sa place.
// Même règle ensuite pour les croisements : dès qu'il y a assez de séjours sans, les autres sortent. Sinon, sortent au moins ceux qui en ont plusieurs.
export const NETS = [[0, 12], [COUT_CROISEMENT.col, 4]];
export function propres(l, reussis = () => 0, mini = 4) {
  const bons = l.filter(p => !revient(p.bilan)), mieux = Math.max(-1, ...bons.map(reussis)), reste = l.filter(p => revient(p.bilan)), utiles = reste.filter(p => reussis(p) > mieux && bons.length);
  const plus = bons.length + utiles.length < mini ? reste.filter(p => !utiles.includes(p)).sort((a, b) => a.bilan.repeteKm / a.bilan.km - b.bilan.repeteKm / b.bilan.km).slice(0, mini - bons.length - utiles.length) : [], garde = new Set([...bons, ...utiles, ...plus]), g = l.filter(p => garde.has(p)); if (!mini) return g;
  const haut = Math.max(0, ...g.map(reussis)); // assez de séjours nets, et qui tiennent aussi bien la demande que les autres
  for (const [seuil, assez] of NETS) if (g.filter(p => enCroisant(p.bilan) <= seuil && reussis(p) >= haut).length >= assez) return g.filter(p => enCroisant(p.bilan) <= seuil);
  return g;
}
