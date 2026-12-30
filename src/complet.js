// « Refuge complet » : la personne a appelé, il n'y a plus de place ce soir-là. On cherche où dormir à la place, et on refait les étapes autour.
// Le passé ne bouge jamais : les nuits d'avant restent, celles d'après aussi tant que c'est possible. L'app ne connaît pas les places libres.
import { retrouver } from './autres.js';
import { jourDe, nuitsEnPlus } from './calendrier.js';
import { distance, distanceLigne } from './geo.js';
import { ecrireNuits, lireNuits } from './nuits.js';
import { allure, bilan, controler, etapeDe, nuitsPossibles, seuilVallee, tracerEtape } from './planner.js';
import { surSesPas } from './redites.js';
import { preparerTentes } from './tente.js';
import { couchage, fermeLe } from './toit.js';
const INTERDIT = /^(ferrata|cables|glacier|difficulte|sanstrace|avalanche|ecart)$/, DE_SUITE = 3, OPTIONS = 4; // au plus trois nuits changées d'affilée, quatre choix montrés
const souffle = () => new Promise(r => setTimeout(r, 0)), sousToile = l => l.type === 'bivouac' || l.type === 'camping';
// Le même endroit pour dormir. Deux refuges voisins restent deux refuges ; deux tentes à 300 m, c'est le même coin.
const memeLieu = (a, b) => distance(a.coord, b.coord) < (sousToile(a) && sousToile(b) ? 400 : 120);
const dateDe = (t, c, i) => (c.date ? new Date(Date.parse(`${c.date}T12:00:00Z`) + jourDe(t, i) * 864e5).toISOString().slice(0, 10) : '');
// Un refuge est complet pour un soir précis : si la date du séjour change, on n'en sait plus rien.
export const completsDe = (t, c, i) => (t.complets || []).filter(x => x.nuit === i && x.date === dateDe(t, c, i));
export function signaler(t, c, i, lieu) { if (completsDe(t, c, i).some(x => memeLieu(x, lieu))) return t.complets; return [...(t.complets || []), { nuit: i, date: dateDe(t, c, i), nom: lieu.nom, coord: lieu.coord, type: lieu.type }]; }

// Où dormir la nuit i, sans les refuges signalés complets ni ceux du reste du séjour. `large` : cabanes et gîtes aussi, faute de refuge.
function toits(zone, c, t, i, nuits, large) {
  const r = zone.reseau, pleins = completsDe(t, c, i), autres = t.etapes.slice(0, -1).map((e, j) => ({ j, p: e.points.at(-1) })), hiver = c.saison === 'hiver', dates = [dateDe(t, c, i)]; for (let k = 1; k <= nuitsEnPlus(t, i + 1); k++) if (dates[0]) dates.push(new Date(Date.parse(`${dates[0]}T12:00:00Z`) + k * 864e5).toISOString().slice(0, 10));
  const l = nuitsPossibles(zone, c.mode, c.jours, hiver, c.personnes, '', true); if (large && c.mode === 'refuge') l.push(...zone.lieux.filter(x => /^(cabane|gite)$/.test(x.type) && !x.sansTente && !x.doute && couchage(x, c.personnes) && !l.includes(x)));
  return l.filter(x => r.noeudDe.has(x.id) && !pleins.some(p => memeLieu(p, x)) && !dates.some(d => !x.hiver && fermeLe(x, d)) && !autres.some(({ j, p }) => memeLieu(p, x) && (!nuits.includes(j) || j === i || j === nuits[0])));
}
// Un hébergement moins sûr passe après, à marche égale.
const reserve = l => (l.places || l.type === 'camping' ? 0 : .12) + (l.cle ? .3 : 0) + (l.doute ? .5 : 0) + (l.type === 'cabane' ? .25 : 0) + (l.regle?.douteux ? .6 : 0);

// Les suites possibles, de la moins à la plus dérangeante. Rend { options, large } ; chaque option donne ses nuits et ses nouvelles étapes.
export async function remplacer(zone, c, t, i, { suivre = () => {}, envies = null, lire = null } = {}) {
  const r = zone.reseau, n = t.etapes.length; if (!(i >= 0 && i < n - 1)) return { options: [], large: false };
  if (c.mode === 'tente' && !zone.tentes) await preparerTentes(zone, c, lire || (async () => { throw new Error('règles non lues'); }));
  const w = zone.poids?.c === c ? zone.poids.w : r.poids(c, seuilVallee(zone)), contre = { dir: w.inv, inv: w.dir }, A = allure(c), depart = retrouver(zone, t.etapes[i].points[0]); if (!depart) return { options: [], large: false };
  const portee = Math.max(A.cible * 2.2, A.haut * 1.3, ...t.etapes.slice(i, i + DE_SUITE + 1).map(e => (e.km + e.dplus / 100) * 1.6)), arbres = new Map(), arbre = l => { if (!arbres.has(l.id)) arbres.set(l.id, r.depuis(r.noeudDe.get(l.id), w, portee)); return arbres.get(l.id); };
  const peine = ch => { let m = 0, haut = 0; for (const s of ch) { const a = r.aretes[Math.abs(s) - 1]; m += a.m; haut += s > 0 ? a.haut : a.bas; } return m / 1000 > A.max * 1.5 ? Infinity : A.ecart(m / 1000, haut); };
  const chercher = async large => {
    const bonnes = [], tendues = [];
    for (let k = 1; k <= DE_SUITE && i + k < n; k++) {
      // k nuits changées : des étapes i à i + k. On revient ensuite exactement sur le séjour prévu.
      const nuits = Array.from({ length: k }, (_, j) => i + j), fin = retrouver(zone, t.etapes[i + k].points.at(-1)); if (!fin) continue; suivre(k > 1 ? `Je regarde en changeant ${k} nuits` : 'Je cherche un autre refuge');
      const retour = r.depuis(r.noeudDe.get(fin.id), contre, portee); let suites = [{ l: [], k: 0 }];
      for (const j of nuits) {
        const choix = toits(zone, c, t, j, nuits, large), neuves = []; for (const s of suites) { const de = s.l.at(-1) || depart, F = arbre(de); for (const x of choix) { if (s.l.some(y => memeLieu(x, y)) || (de !== depart && memeLieu(de, x))) continue; const ch = r.chemin(F, r.noeudDe.get(x.id)); if (!ch?.length) continue; const p = peine(ch); if (p < 2) neuves.push({ l: [...s.l, x], k: s.k + p * p + p * .3 + reserve(x) }); } await souffle(); }
        suites = neuves.sort((a, b) => a.k - b.k).slice(0, j === nuits.at(-1) ? 400 : 14);
      }
      suites = suites.flatMap(s => { const ch = r.chemin(retour, r.noeudDe.get(s.l.at(-1).id)); if (!ch?.length) return []; const p = peine(ch.map(x => -x)); return p < 2 ? [{ ...s, k: s.k + p * p + p * .3 }] : []; }).sort((a, b) => a.k - b.k);
      // Un même refuge ce soir-là ne revient pas trois fois avec des suites différentes.
      const vus = new Map(), pris = suites.filter(s => { const q = vus.get(s.l[0].id) || 0; vus.set(s.l[0].id, q + 1); return q < 2; }).slice(0, 8);
      for (const s of pris) { await souffle(); const o = await tracer(zone, c, t, i, s.l, envies); if (!o) continue; o.note = s.k * .5 + o.gene; const l = o.tendue ? tendues : bonnes; if (!l.some(x => x.nuits[0].id === o.nuits[0].id)) l.push(o); }
      if (bonnes.length >= DE_SUITE) break; // assez de choix : inutile de toucher à une nuit de plus
    }
    const net = l => { const x = l.filter(o => o.nuits.length === 1 || o.gene < 1.5); return x.length ? x : l; }, tri = l => net(l).sort((a, b) => a.nuits.length - b.nuits.length || a.note - b.note); return bonnes.length ? tri(bonnes).slice(0, OPTIONS) : tri(tendues).slice(0, DE_SUITE);
  };
  const options = await chercher(false); if (c.mode !== 'refuge' || options.some(o => !o.tendue)) return { options, large: false };
  const plus = await chercher(true); return plus.some(o => !o.tendue) || !options.length ? { options: plus, large: plus.length > 0 } : { options, large: false };
}
// Les vraies étapes d'une suite, sur les mêmes sentiers et avec les mêmes interdits que la recherche. null si l'une d'elles ne passe pas.
async function tracer(zone, c, t, i, nuits, envies) {
  const r = zone.reseau, k = nuits.length, points = [t.etapes[i].points[0], ...nuits, t.etapes[i + k].points.at(-1)], bouts = [retrouver(zone, points[0]), ...nuits, retrouver(zone, points.at(-1))], deja = new Set(); deja.noeuds = new Set();
  t.etapes.forEach((e, j) => { if (j >= i && j <= i + k) return; const ch = (e.chemin || []).filter(s => Math.abs(s) <= r.aretes.length); for (const s of ch) deja.add(Math.abs(s) - 1); r.passer(ch, deja.noeuds); });
  const neuves = []; try { for (let j = 0; j <= k; j++) { const e = await tracerEtape([bouts[j].id, bouts[j + 1].id], zone, c, deja), p = [points[j], points[j + 1]]; neuves.push({ ...etapeDe(e.chemin, p, zone, c, e.ligne || null), titre: p.map(x => x.nom).join(' → ') }); } } catch { return null; }
  if (neuves.some(e => e.alertes.some(a => a.grave && INTERDIT.test(a.code)))) return null;
  const etapes = t.etapes.map((e, j) => neuves[j - i] && j <= i + k ? neuves[j - i] : e), b = bilan(etapes, c, zone), haut = b.graves.some(a => a.code === 'altitude' && a.jour > i && a.jour <= i + k);
  const o = { i, nuits, etapes: neuves, dkm: b.km - t.bilan.km, dplus: b.dplus - t.bilan.dplus, alertes: b.graves.filter(a => a.jour > i && a.jour <= i + k + 1), perdus: perdus(t.envies, revoir(t.envies, etapes, i, k, envies)) };
  o.tendue = haut || neuves.some(e => e.alertes.some(a => a.grave)); o.gene = Math.max(0, surSesPas(b) - surSesPas(t.bilan)) / 40 + .5 * o.perdus.length; return o;
}
// Ce qui avait été demandé, revérifié sur les seules journées changées.
function revoir(voeux, etapes, i, k, envies) {
  return voeux?.map(v => {
    // Un lieu que « deux chemins » avait mis de côté ce jour-là (src/duo.js) : la paire s'efface, il se juge donc sur la nouvelle trace.
    let x = v; if (v.duo >= i && v.duo <= i + k) { const { duo, ...y } = v; if (!envies?.lieux?.some(l => l.nom === v.nom && l.points?.length)) return y; x = { ...y, ok: true }; }
    if (!x.ok || !(x.jour > i && x.jour <= i + k + 1)) return x; if (x.nuit) return x.jour <= i + k ? { ...x, ok: false } : x;
    if (x.type === 'altitude') { const j = etapes.findIndex(e => e.max >= x.voulu - 60); return j < 0 ? { ...x, ok: false } : { ...x, jour: j + 1, alt: Math.round(etapes[j].max), juste: etapes[j].max < x.voulu }; }
    const l = envies?.lieux?.find(y => y.nom === x.nom)?.points || []; if (!l.length) return x; const j = etapes.findIndex(e => l.some(q => distanceLigne(q.coord, e.coords) < 400)); return j < 0 ? { ...x, ok: false } : { ...x, jour: j + 1 };
  });
}
const perdus = (avant, apres) => (apres || []).filter((x, j) => !x.ok && avant[j].ok).map(x => x.nom);
// Le séjour avec l'option choisie. Les autres journées sont reprises telles quelles, sans une seule mesure refaite.
export async function changerNuits(t, o, zone, c, fr, envies = null) {
  const { i } = o, k = o.nuits.length, un = await controler({ etapes: o.etapes }, zone, c, fr), etapes = t.etapes.map((e, j) => (j >= i && j <= i + k ? un.etapes[j - i] : e));
  return { ...t, etapes, complets: signaler(t, c, i, t.etapes[i].points.at(-1)), bilan: bilan(etapes, c, zone), ...(t.envies ? { envies: revoir(t.envies, etapes, i, k, envies) } : {}) };
}
// Une nuit imposée dans la recherche suit le changement : sans ça, un nouveau calcul ramènerait au refuge complet.
export function nuitsApres(criteres, t, o) {
  const l = lireNuits(criteres.nuits), change = l.map(x => { const j = x.n - 1 - o.i, l = o.nuits[j]; return l ? { n: x.n, nom: l.nom, coord: l.coord, type: l.type, alt: l.alt } : x; }); return l.length ? { ...criteres, nuits: ecrireNuits(change) } : criteres;
}
// Le nom du séjour cite parfois un col ou un refuge où l'on ne passe plus.
export const nomPerime = (avant, apres) => avant.cols?.some(x => avant.nom.includes(x.nom) && !apres.cols.some(y => y.nom === x.nom)) || avant.etapes.slice(0, -1).some(e => { const p = e.points.at(-1).nom; return avant.nom.includes(p) && !apres.etapes.slice(0, -1).some(x => x.points.at(-1).nom === p); });
