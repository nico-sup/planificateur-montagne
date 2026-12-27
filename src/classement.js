// Classer les propositions : ta description d'abord, puis la beauté du parcours, le calme et l'altitude.
import { distance, distanceLigne } from './geo.js';
const PORTEE = { lac: 350, cascade: 300, 'point de vue': 250, sommet: 300 }, POIDS = { lac: 3, cascade: 2.5, 'point de vue': 2, sommet: 1.2, col: 1.5 };
const ROUTE = /^(primary|secondary|tertiary|unclassified|residential|living_street|service|pedestrian)$/;
// Une fois par secteur : quels beaux lieux chaque tronçon longe, et lesquels sont près d'un parking ou d'un village.
export function preparerDecor(zone) {
  const r = zone.reseau; if (r.decor) return r.decor; const n = r.aretes.length, spots = zone.spots.filter(s => PORTEE[s.type]), beaux = new Map(), pres = new Uint8Array(n), acces = zone.lieux.filter(l => l.id[0] === 'A' && !l.surplus && !l.sansRoute);
  // Tronçons rangés par carrés d'environ 1 km : la recherche reste instantanée sur un téléphone.
  const pas = .012, grille = new Map(), cle = (x, y) => Math.floor(x / pas) * 1e5 + Math.floor(y / pas);
  r.aretes.forEach((a, i) => { const g = a.g, vus = []; for (let j = 0; j < g.length; j += 3) { const k = cle(g[j] / 1e6, g[j + 1] / 1e6); if (k !== vus[vus.length - 1] && !vus.includes(k)) { vus.push(k); let l = grille.get(k); if (!l) grille.set(k, l = []); l.push(i); } } });
  const voisins = p => { const s = new Set(); for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (const i of grille.get(cle(p[0] + x * pas, p[1] + y * pas)) || []) s.add(i); return s; };
  spots.forEach((s, k) => { for (const i of voisins(s.coord)) if (distanceLigne(s.coord, r.aretes[i].c) <= PORTEE[s.type]) { let l = beaux.get(i); if (!l) beaux.set(i, l = []); l.push(k); } });
  for (const a of acces) for (const i of voisins(a.coord)) if (distance(a.coord, r.aretes[i].milieu) < 1500) pres[i] = 1;
  return r.decor = { spots, beaux, pres };
}
const troncons = p => p.etapes.flatMap(e => e.chemin || []);
// Combien de lacs, de cascades, de points de vue, de sommets proches et de cols sur le parcours.
export function lieuxVus(p, zone) {
  const d = preparerDecor(zone), r = zone.reseau, vus = new Map();
  for (const s of troncons(p)) for (const k of d.beaux.get(Math.abs(s) - 1) || []) { const x = d.spots[k], nom = `${x.type}|${x.nom}|${x.type === 'cascade' || x.type === 'point de vue' ? k : ''}`; if (!vus.has(nom)) vus.set(nom, x.type); }
  const n = {}; for (const t of vus.values()) n[t] = (n[t] || 0) + 1;
  const cols = zone.lieux.filter(l => l.type === 'col' && r.noeudDe.has(l.id)), noeuds = new Set(troncons(p).flatMap(s => { const a = r.aretes[Math.abs(s) - 1]; return [a.de, a.a]; })), franchis = cols.filter(l => noeuds.has(r.noeudDe.get(l.id))).length; return { n, franchis };
}
// 0 à 100 : ces lieux, plus la part du chemin en altitude.
export function beaute(p, zone, genres = []) {
  const { n, franchis } = lieuxVus(p, zone); let points = Math.min(8, franchis) * POIDS.col * (genres.includes('col') ? 2 : 1); for (const t in n) points += POIDS[t] * (genres.includes(t) ? 2 : 1) * (Math.min(6, n[t]) + Math.max(0, n[t] - 6) / 2);
  points *= 1 + .06 * Math.max(0, Object.keys(n).length + (franchis > 0) - 1); // lacs, cols, cascades, sommets : un séjour varié vaut plus qu'une série de lieux semblables
  return Math.round(65 * (1 - Math.exp(-points / (4.5 * p.etapes.length))) + 35 * p.bilan.partHaute);
}
// 0 à 100 : estimation, pas un comptage. Grands itinéraires, routes, abords des parkings et très grands refuges attirent du monde.
export function calme(p, zone) {
  const d = preparerDecor(zone), r = zone.reseau, l = troncons(p); let m = 0, grand = 0, route = 0, pres = 0;
  for (const s of l) { const i = Math.abs(s) - 1, a = r.aretes[i], t = r.voies[a.v]; m += a.m; if (t.grand) grand += a.m; if (ROUTE.test(t.highway || '')) route += a.m; if (d.pres[i]) pres += a.m; }
  const nuits = p.etapes.slice(0, -1).map(e => e.points.at(-1)), gros = nuits.filter(x => x.places >= 80).length / Math.max(1, nuits.length); m ||= 1;
  return Math.round(Math.max(0, 100 - 50 * grand / m - 45 * route / m - 30 * pres / m - 15 * gros));
}
// Part du chemin commune à deux propositions.
export function semblables(a, b, zone) {
  const r = zone.reseau, x = new Set(troncons(a).map(Math.abs)), y = new Set(troncons(b).map(Math.abs)), m = s => { let t = 0; for (const i of s) t += r.aretes[i - 1].m; return t; };
  let commun = 0; for (const i of x) if (y.has(i)) commun += r.aretes[i - 1].m; return commun / Math.max(1, Math.min(m(x), m(y)));
}
// Une étiquette par qualité, donnée au meilleur du lot.
export function etiqueter(props) {
  if (props.length < 2) return props; const libre = p => !p.atout, prendre = (nom, f, ok = () => true) => { const l = props.filter(p => ok(p)).sort((a, b) => f(b) - f(a)); if (l.length && f(l[0]) > f(l.at(-1)) && libre(l[0])) l[0].atout = nom; };
  prendre('Le plus beau', p => p.beaute ?? 0); prendre('Le plus calme', p => p.calme ?? 0); prendre('Le plus haut', p => p.bilan.max); prendre('Le moins de montée', p => -p.bilan.dplus);
  return props;
}
export const TRIS = { toi: ['Pour toi', null], beaute: ['Plus beaux', (a, b) => (b.beaute ?? 0) - (a.beaute ?? 0)], calme: ['Moins de monde', (a, b) => (b.calme ?? 0) - (a.calme ?? 0)], refuges: ['Meilleurs refuges', (a, b) => (b.refuges ?? 0) - (a.refuges ?? 0)], haut: ['Plus hauts', (a, b) => b.bilan.max - a.bilan.max], doux: ['Moins de montée', (a, b) => a.bilan.dplus - b.bilan.dplus] };
// Tes critères exacts ne donnent que des séjours près des vallées, alors qu'en changer un ou deux emmène bien plus haut, sans perdre un lieu demandé : ces séjours-là passent devant.
export function plusHauts(props) {
  const haut = p => p.bilan?.partHaute ?? 0, tenus = p => (p.envies || []).filter(x => x.ok).length, tels = props.filter(p => !p.variante), autres = props.filter(p => p.variante); if (!tels.length || !autres.length || props[0].hiver) return false;
  const max = Math.max(...tels.map(haut)); return max < .6 && haut(autres[0]) >= max + .2 && tenus(autres[0]) >= Math.max(...tels.map(tenus));
}
