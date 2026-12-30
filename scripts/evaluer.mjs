// Ce que valent les séjours d'un massif, avec le vrai calcul de l'app. Partagé par mesurer-massifs.mjs (en ligne) et noter-massifs.mjs (sur la réserve).
import { lieuxVus } from '../src/classement.js'; import { coupDeCoeur } from '../src/coup-de-coeur.js'; import { chercherLocal, controler, ecarterInterdits, nettoyer } from '../src/planner.js'; import { REGLAGES, TECHNIQUE } from '../src/sac.js'; import { accrocher, noterSecteur } from '../src/refuges.js';
// 17 km : deux demandes par massif au lieu de cinq, et assez de place pour 7 jours presque partout.
export const RAYON = 17; const SPORTIF = { kmMin: 10, kmMax: 21, rythme: 4, sac: 3 }, DOUX = { kmMin: 6, kmMax: 14, rythme: 3.2, sac: 3 }, COURSE = { kmMin: 16, kmMax: 34, rythme: 7, sac: 3, activite: 'trail' };
const ESSAIS = { e2: { jours: 2, ...SPORTIF }, e4: { jours: 4, ...SPORTIF }, e7: { jours: 7, ...SPORTIF }, d3: { jours: 3, ...DOUX }, h3: { jours: 3, kmMin: 6, kmMax: 14, rythme: 4, sac: 2, saison: 'hiver' },
  t2: { jours: 2, ...COURSE }, t4: { jours: 4, ...COURSE }, v2: { jours: 2, ...SPORTIF, activite: 'ferrata', ...REGLAGES.ferrata }, v4: { jours: 2, ...SPORTIF, activite: 'ferrata', ...TECHNIQUE.ferrata }, r3: { jours: 3, ...SPORTIF, ...TECHNIQUE.rando }, s3: { jours: 3, ...COURSE, ...TECHNIQUE.trail }, b3: { jours: 3, ...SPORTIF, activite: 'alpi', ...TECHNIQUE.alpi }, a3: { jours: 3, ...SPORTIF, activite: 'alpi', ...REGLAGES.alpi } };
// Ce qui distingue un massif d'un autre, en moyenne sur ses trois meilleurs séjours, par jour quand c'est un nombre de choses.
function traits(l, zone) {
  const moy = f => l.reduce((s, p) => s + f(p), 0) / l.length, jour = f => +moy(p => f(p) / p.etapes.length).toFixed(1), part = (p, ...k) => { const d = p.bilan.difficulte, t = Object.values(d).reduce((a, b) => a + b, 0) || 1; return 100 * k.reduce((s, x) => s + (d[x] || 0), 0) / t; }, vus = new Map(l.map(p => [p, lieuxVus(p, zone)])), n = t => jour(p => vus.get(p).n[t] || 0);
  return { montee: Math.round(moy(p => p.bilan.dplus / p.etapes.length) / 50) * 50, dur: Math.round(moy(p => part(p, 'T3', 'T4', 'T5', 'T6'))), flou: Math.round(moy(p => part(p, 'non renseigné'))), lacs: n('lac'), cascades: n('cascade'), sommets: n('sommet'), cols: jour(p => vus.get(p).franchis), max: Math.round(moy(p => p.bilan.max) / 50) * 50, alpin: Math.round(moy(p => part(p, 'T4', 'T5', 'T6'))), quoi: [...new Set(l.flatMap(p => (p.envies || []).flatMap(x => x.lieux || [])))].slice(0, 3), repete: Math.round(moy(p => 100 * p.bilan.repeteKm / p.bilan.km)) };
}
// `seuls` : ne refaire que ces essais, quand un seul type de séjour a changé.
export async function evaluer(m, zone, seuls = null) {
  const essais = {}; let haut = 0;
  for (const [k, x] of Object.entries(ESSAIS).filter(([k]) => !seuls || seuls.includes(k))) try {
    const c = nettoyer({ ...x, zone: m.lieu, forme: 'libre' }); zone.depart = { coord: m.coord, nom: m.lieu, strict: false }; zone.arrivee = null;
    let props = await chercherLocal(zone, c, () => {}); props = ecarterInterdits(await Promise.all(props.map(p => controler(p, zone, c, false)))); accrocher(props, noterSecteur(zone, c));
    if (/^[varsb]/.test(k)) { props = props.filter(p => p.envies?.every(x => x.ok)); if (!props.length) throw new Error('aucun séjour ne passe par cette activité'); } // via ferrata, alpinisme : seuls comptent les séjours qui en font vraiment
    const l = props.map(p => ({ n: coupDeCoeur(p), p })).sort((a, b) => b.n - a.n), p = l[0].p; if (k === 'e4' || (!haut && k !== 'h3')) haut = p.bilan.max;
    essais[k] = { n: l[0].n, nb: props.filter(q => !q.variante).length, beaute: p.beaute, calme: p.calme, haut: Math.round(p.bilan.partHaute * 100), refuges: p.refuges, graves: p.bilan.graves.length, variante: p.variante || null, traits: traits(l.slice(0, 3).map(x => x.p), zone) };
  } catch (e) { essais[k] = { rate: e.message.slice(0, 90) }; }
  return { essais, alt: Math.round((haut || zone.lieux.filter(l => l.type === 'refuge' && l.alt).map(l => l.alt).sort((a, b) => b - a)[2] || 1800) / 100) * 100 };
}
