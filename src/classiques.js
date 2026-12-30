// Sorties classiques autour d'un lieu : les circuits balisés de la carte, puis les boucles les plus nettes qui y passent depuis les parkings proches.
// Tout vient d'OpenStreetMap et du relief. L'app ne sait pas combien de monde court chaque parcours : elle dit « balisé » ou « calculé », jamais « populaire ».
import { distance, distanceLigne, joindreAnneaux } from './geo.js';
import { etapeDe, bilan, seuilVallee } from './planner.js';
import { ressemble } from './envies.js';
import { court } from './circuits.js';
const PRES_DU_LIEU = 600, KM_MAX = 32, EFFORT_MAX = 60, ROUTE = /^(primary|secondary|tertiary|unclassified|residential|living_street|service|pedestrian)$/;
const signe = i => i + 1, idx = s => Math.abs(s) - 1;
const nomDe = l => l.nom.replace(/\s*\(.*\)$/, '').split(',')[0].trim();
export const du = nom => (/^(le|la|les|l['’])/i.test(nom) ? nom.replace(/^les /i, 'des ').replace(/^le /i, 'du ').replace(/^la /i, 'de la ').replace(/^l(['’])/i, 'de l$1') : /^(puy|pic|mont|col|lac|roc|rocher|sommet|refuge|signal|suc|plomb|ballon|grand|petit|mas|pas|plateau|cirque|chapeau|trou|bois|gour|gouffre|crêt|cret|mont-|rocs?|belvédère|château|saut|bec|cap|piton|morne|dôme|mourre|serre|truc)\b/i.test(nom) ? `du ${nom}` : /^(aiguille|dent|tête|pointe|croix|crête|cascade|brèche|roche|montagne|tour)\b/i.test(nom) ? `de la ${nom}`.replace(/de la (aiguille)/i, 'de l’$1') : /^[aeiouyéèêàâîôh]/i.test(nom) ? `d’${nom}` : `de ${nom}`);
export const au = nom => { const x = du(nom); return x.startsWith('du ') ? `au ${x.slice(3)}` : x.startsWith('des ') ? `aux ${x.slice(4)}` : x.startsWith('de ') ? `à ${x.slice(3)}` : `à ${x.replace(/^d’/, '')}`; };
const depuis = nom => (/^parking/i.test(nom) ? `le parking${nom.slice(7)}` : /^(P\+R|parc)\b/i.test(nom) ? `le ${nom}` : nom);
// Le tronçon praticable le plus proche d'un point.
function tronconPres(r, w, coord, max) {
  const dy = max / 110570, dx = dy / Math.max(.05, Math.cos(coord[1] * Math.PI / 180)); let mieux = null, d = max;
  r.aretes.forEach((a, i) => { if (!(w.dir[i] < Infinity) || !a.pres(coord, dx, dy)) return; const e = distanceLigne(coord, a.c); if (e < d) { d = e; mieux = i; } });
  return mieux == null ? null : { i: mieux, d };
}
function cime(r, w, coord, max = 350) {
  const dy = max / 110570, dx = dy / Math.max(.05, Math.cos(coord[1] * Math.PI / 180)); let mieux = null;
  r.aretes.forEach((a, i) => { if (!(w.dir[i] < Infinity) || !a.pres(coord, dx, dy)) return; for (const q of a.c) { const d = distance(q, coord), k = q[2] - .1 * d; if (d < max && (!mieux || k > mieux.k)) mieux = { i, d, k }; } }); return mieux;
}
const noeudPres = (r, w, coord, max) => { const t = tronconPres(r, w, coord, max); if (!t) return null; const a = r.aretes[t.i], q = n => distance([r.px[n], r.py[n]], coord); return { n: q(a.de) <= q(a.a) ? a.de : a.a, d: t.d }; };
// Où garer la voiture, ou arriver : les parkings d'abord, du plus près au plus loin, un seul par endroit.
function departs(zone, w, parkings, lieu) {
  const r = zone.reseau, l = zone.lieux.filter(x => /^(parking|village|gare)$/.test(x.type) && !x.sansRoute && distance(x.coord, lieu.coord) < 7000).map(x => ({ ...x, rang: x.type === 'parking' ? 0 : 2 }));
  for (const p of parkings) if (!l.some(x => distance(x.coord, p.coord) < 250 && (x.type === 'parking' || !p.nom))) {
    const pres = zone.lieux.filter(x => x.nom && /^(col|village|refuge|gite)$/.test(x.type)).map(x => [x, distance(x.coord, p.coord)]).sort((a, b) => a[1] - b[1])[0];
    l.push({ id: `P${court(p.coord)}`, type: 'parking', nom: p.nom || (pres && pres[1] < 1500 ? `Parking près ${du(nomDe(pres[0]))}` : 'Parking'), coord: p.coord, alt: p.alt, rang: p.nom ? 0 : 1 });
  }
  const out = []; for (const x of l.sort((a, b) => a.rang - b.rang)) {
    const q = noeudPres(r, w, x.coord, 200); if (!q || out.some(y => distance(y.coord, x.coord) < 300)) continue;
    r.noeudDe.set(x.id, r.noeudDe.get(x.id) ?? q.n); const { rang, ...y } = x; out.push({ ...y, noeud: r.noeudDe.get(x.id), rang });
  }
  return out;
}
const mesurerChemin = (r, ch, balises) => { let m = 0, haut = 0, route = 0, balise = 0; for (const s of ch) { const a = r.aretes[idx(s)], t = r.voies[a.v]; m += a.m; haut += s > 0 ? a.haut : a.bas; if (ROUTE.test(t.highway || '')) route += a.m; if (balises.has(t.id) || t.grand) balise += a.m; } return { km: m / 1000, haut, route: route / m, balise: balise / m, repete: r.repete(ch) / m, effort: m / 1000 + haut / 100 }; };
// Un circuit balisé, suivi sur le réseau de l'app depuis le parking le plus proche. null s'il est ouvert, incomplet, ou si la trace s'en écarte.
export function suivreCircuit(zone, w, x, acces) {
  const r = zone.reseau, siens = new Set(x.voies), [tour] = joindreAnneaux(x.lignes).sort((a, b) => b.length - a.length); if (!tour) return null;
  let long = 0; for (let i = 1; i < tour.length; i++) long += distance(tour[i - 1], tour[i]); if (long < 1500 || long > KM_MAX * 1000) return null;
  const toutes = x.lignes.reduce((a, l) => { for (let i = 1; i < l.length; i++) a += distance(l[i - 1], l[i]); return a; }, 0); if (long < toutes * .8) return null; // une partie du circuit ne se raccorde pas
  const suit = { dir: w.dir.slice(), inv: w.inv.slice() }; r.aretes.forEach((a, i) => { const k = siens.has(r.voies[a.v].id) ? 1 : 8; suit.dir[i] *= k; suit.inv[i] *= k; });
  const [a] = acces.map(y => [y, distanceLigne(y.coord, tour)]).filter(y => y[1] < 700).sort((y, z) => y[1] + y[0].rang * 150 - z[1] - z[0].rang * 150)[0] || []; if (!a) return null;
  // Des repères réguliers le long du circuit, à partir du point le plus proche du départ.
  let k0 = 0, d0 = Infinity; tour.forEach((q, i) => { const d = distance(q, a.coord); if (d < d0) { d0 = d; k0 = i; } }); const rond = [...tour.slice(k0, -1), ...tour.slice(0, k0 + 1)], reperes = []; let m = 0; for (let i = 1; i < rond.length; i++) { m += distance(rond[i - 1], rond[i]); if (m > 450 && long > 1500) { const q = noeudPres(r, suit, rond[i], 40); if (q && q.n !== reperes.at(-1)) reperes.push(q.n); m = 0; } }
  const ch = []; let n = a.noeud; for (const v of [...reperes, a.noeud]) { if (v === n) continue; const l = r.chemin(r.essai(n, suit, 400, null, v), v); if (!l) return null; ch.push(...l); n = v; }
  if (!ch.length) return null; const net = sansCrochet(ch), km = r.longueur(net) / 1000, attendu = (long + 2 * d0) / 1000; return Math.abs(km - attendu) > Math.max(.6, attendu * .15) ? null : { depart: a, chemin: net };
}
// Un repère posé au bout d'une impasse fait faire demi-tour sur place : ces crochets sont retirés.
const sansCrochet = ch => { const l = []; for (const s of ch) if (l.at(-1) === -s) l.pop(); else l.push(s); return l; };
// `lieu` : { nom, coord, type }. Rend des propositions d'un jour, du plus naturel au plus long, au même format que la recherche.
export function classiques(zone, voulu, c, { circuits = [], parkings = [], sommets = [], balises: numeros = [] } = {}, combien = 8) {
  const balises = new Set(numeros);
  const r = zone.reseau, base = r.poids(c, seuilVallee(zone)), w = { dir: base.dir.slice(), inv: base.inv.slice() };
  // À l'inverse d'un séjour, une sortie classique suit volontiers les chemins balisés, et fuit la route.
  r.aretes.forEach((a, i) => { const t = r.voies[a.v], k = (t.grand ? 1 / 1.12 : 1) * (balises.has(t.id) || t.grand ? .75 : 1) * (ROUTE.test(t.highway || '') ? 1.5 : 1); w.dir[i] *= k; w.inv[i] *= k; });
  // Le nom cherché désigne souvent un point à côté : le sommet, le col ou le lac de la carte qui porte ce nom fait foi.
  const spots = [...sommets, ...(zone.spots || []).filter(x => x.nom && !/^(eau|point de vue)$/.test(x.type) && !/^(cascade|mare|bassin|réservoir|écluse|ecluse)\b/i.test(x.nom) && !sommets.some(y => distance(y.coord, x.coord) < 100))]; // volcans et sommets sans altitude : absents du secteur habituel
  const jumeau = [...spots, ...zone.lieux.filter(x => x.type === 'col')].filter(x => distance(x.coord, voulu.coord) < 1500 && ressemble(voulu.nom, x.nom) === 3).sort((a, b) => distance(a.coord, voulu.coord) - distance(b.coord, voulu.coord))[0], lieu = jumeau ? { ...voulu, coord: jumeau.coord, type: jumeau.type } : voulu;
  const nom = nomDe(lieu), acces = departs(zone, w, parkings, lieu), village = zone.lieux.some(l => /^(village|gare)$/.test(l.type) && distance(l.coord, lieu.coord) < 1500 && ressemble(nom, l.nom) === 3) && !/sommet|col|lac/.test(lieu.type);
  const buts = [...spots, ...zone.lieux.filter(x => x.type === 'col')].filter(x => distance(x.coord, lieu.coord) < 4500).map(x => ({ ...x, loin: distance(x.coord, lieu.coord) })).sort((a, b) => a.loin - b.loin);
  // Un volcan est souvent placé au milieu de son cratère : quand le chemin le plus proche n'est pas au point même, on vise le plus haut à la ronde.
  const viser = x => { let t = tronconPres(r, w, x.coord, x === lieu ? 700 : 350); if (t && t.d > 60 && x.type === 'sommet') t = cime(r, w, x.coord) || t; return t && (x === lieu || x.type === 'sommet' || t.d < 120) ? { x, s: signe(t.i), d: t.d } : null; };
  const cible = village ? null : viser(lieu), trouves = [];
  if (!village && !cible) throw new Error(`Aucun sentier de la carte ne passe près de « ${nom} ».`);
  const garder = (o, chemin) => { if (chemin?.length) trouves.push({ ...o, chemin, ...mesurerChemin(r, chemin, balises) }); };
  // 1. Les circuits balisés qui passent par le lieu, ou tout près.
  for (const x of circuits) { const d = Math.min(...x.lignes.map(l => distanceLigne(lieu.coord, l))), t = suivreCircuit(zone, w, x, acces); if (t) garder({ balisage: { nom: x.nom, ref: x.ref, gestion: x.gestion, id: x.id, camptocamp: x.camptocamp }, depart: t.depart, buts: [], loin: d }, t.chemin); }
  // 2. Les boucles qui montent au lieu, seul puis avec un voisin.
  const autres = buts.filter(x => x.loin > 350 && ressemble(nom, x.nom) !== 3).slice(0, 14).map(viser).filter(Boolean).slice(0, village ? 10 : 7);
  const bouts = s => { const a = r.aretes[idx(s)]; return s > 0 ? [a.de, a.a] : [a.a, a.de]; };
  const tour = (a, liste) => { let mieux = null; for (const f of [12, 5]) for (const k of [1, -1]) { const ch = r.enPassant(a.noeud, a.noeud, liste.map((t, i) => (i ? t.s : t.s * k)), w, EFFORT_MAX, new Set(), f); if (!ch?.length) continue; const x = mesurerChemin(r, ch, balises), p = x.effort * (1 + 1.5 * x.repete); if (!mieux || p < mieux.p) mieux = { p, ch }; } return mieux?.ch; };
  let proches;
  if (cible) { const arbre = r.depuis(bouts(cible.s)[0], w, 40); proches = acces.map(a => ({ a, k: arbre.cout[a.noeud] + a.rang * 1.5 })).filter(x => x.k < 22).sort((x, y) => x.k - y.k).slice(0, 6).map(x => x.a); }
  else proches = acces.map(a => ({ a, k: distance(a.coord, lieu.coord) + a.rang * 200 })).filter(x => x.k < 2500).sort((x, y) => x.k - y.k).slice(0, 3).map(x => x.a);
  for (const [n, a] of proches.entries()) {
    if (cible) { garder({ depart: a, buts: [lieu] }, tour(a, [cible])); const x = r.chemin(r.essai(a.noeud, w, EFFORT_MAX, null, bouts(cible.s)[0]), bouts(cible.s)[0]); if (x?.length) garder({ depart: a, buts: [lieu], retour: true }, [...x, ...x.slice().reverse().map(s => -s)]); }
    if (n < 3) for (const t of autres) if (distance(t.x.coord, a.coord) > 900) garder({ depart: a, buts: cible ? [lieu, t.x] : [t.x] }, tour(a, cible ? [cible, t] : [t]));
  }
  return choisir(trouves, r, combien).map(x => proposer(x, zone, c, lieu, village));
}
// Note d'un parcours : une vraie boucle, sur sentier, balisée, qui part d'un parking. Plus c'est bas, mieux c'est.
const noter = x => 90 * x.repete + 45 * x.route - 14 * x.balise + 3 * x.depart.rang + 5 * (x.buts.length - 1) + (x.buts.some((b, i) => i && b.type === 'col') ? 4 : 0) + .5 * x.effort + (x.balisage ? (x.balisage.camptocamp ? -12 : -6) + Math.min(45, x.loin / 40) : 0);
const pareil = (r, a, b) => { const l = new Set(a.chemin.map(idx)); let m = 0; for (const i of new Set(b.chemin.map(idx))) if (l.has(i)) m += r.aretes[i].m; return m / 1000 / Math.max(a.km, b.km); };
// Même but, et deux parkings côte à côte : une seule des deux suffit.
const memeSortie = (a, b) => !a.balisage && !b.balisage && a.buts.map(x => x.nom).join() === b.buts.map(x => x.nom).join() && distance(a.depart.coord, b.depart.coord) < 900 && Math.abs(a.km - b.km) < 3;
export function choisir(l, r, combien) {
  const bons = l.filter(x => x.km >= 2 && x.km <= KM_MAX && x.route < .6 && (x.retour || x.repete < .35)), boucles = bons.filter(x => !x.retour).sort((a, b) => noter(a) - noter(b)), pris = [];
  for (const x of boucles) if (pris.length < combien && !pris.some(y => pareil(r, x, y) > .6 || memeSortie(x, y))) pris.push(x);
  // Un seul aller-retour, et seulement s'il est bien plus court que la plus courte boucle qui va au même endroit.
  const [ar] = bons.filter(x => x.retour).sort((a, b) => a.effort + 2 * a.depart.rang - b.effort - 2 * b.depart.rang), mini = Math.min(Infinity, ...pris.filter(x => x.buts.length === 1).map(x => x.effort)); if (ar && ar.effort < mini * .75) { if (pris.length >= combien) pris.pop(); pris.splice(Math.min(2, pris.length), 0, ar); }
  return pris;
}
function proposer(x, zone, c, lieu, village) {
  const { depart: { noeud, rang, ...depart } } = x, points = [depart, depart], e = { ...etapeDe(x.chemin, points, zone, c), titre: '' }, b = bilan([e], c, zone), noms = x.buts.map(nomDe);
  const nom = `${x.balisage ? x.balisage.nom : x.retour ? `Aller-retour ${au(noms[0])}` : `Boucle ${noms.map(du).join(' et ')}`}${x.balisage ? '' : ` depuis ${depuis(depart.nom)}`}`; e.titre = nom;
  return { nom, accroche: x.balisage ? `${x.balisage.camptocamp ? 'Itinéraire de Camptocamp' : 'Circuit balisé'}${x.balisage.ref && x.balisage.ref !== x.balisage.nom ? ` ${x.balisage.ref}` : ''}${x.balisage.gestion ? `, ${x.balisage.gestion}` : ''}.${!village && x.loin > PRES_DU_LIEU ? ` Passe à ${(x.loin / 1000).toFixed(1).replace('.', ',')} km ${du(nomDe(lieu))}.` : ''}` : '', atouts: [], limites: [], etapes: [e], bilan: b, classique: x.balisage?.camptocamp ? 'camptocamp' : x.balisage ? 'balise' : 'calcule', ...(x.balisage?.camptocamp ? { camptocamp: x.balisage.camptocamp } : x.balisage ? { circuit: x.balisage.id } : {}), ...(!village && x.balisage && x.loin > PRES_DU_LIEU ? { voisin: true } : {}) };
}
