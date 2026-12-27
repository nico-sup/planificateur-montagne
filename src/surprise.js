// « L'app choisit » : un pays, un nombre de jours, une période. L'app désigne le massif et la date, puis sa recherche habituelle trace le séjour.
// Les massifs et leurs notes viennent de src/massifs.js, mesurés avec le vrai calcul de l'app (scripts/mesurer-massifs.mjs), jamais d'un avis.
import { MASSIFS } from './massifs.js';
import { coupDeCoeur } from './coup-de-coeur.js';
import { dansSaison, meilleurs } from './moments.js';
import { nb, pc } from './ui.js';
// Lecture retenue : le pays choisi est celui où se passe le séjour. Pour qu'il devienne celui d'où l'on part, c'est cette ligne qui change.
const convient = (m, pays) => !pays || m.pays === pays;
export const nomPays = code => new Intl.DisplayNames(['fr'], { type: 'region' }).of(code.toUpperCase());
// La France d'abord, puis les pays où l'app connaît le plus de massifs.
export function paysProposes(massifs = MASSIFS) { const n = {}; for (const m of massifs) n[m.pays] = (n[m.pays] || 0) + 1; return Object.entries(n).map(([code, combien]) => ({ code, nom: nomPays(code), combien })).sort((a, b) => (b.code === 'fr') - (a.code === 'fr') || b.combien - a.combien || a.nom.localeCompare(b.nom, 'fr')); }
const iso = d => d.toISOString().slice(0, 10);
// Été, hiver, ou un des douze mois à venir. Les mois où l'on ne part pas en montagne, comme novembre, ne sont pas proposés.
export function periodes(depuis = new Date()) {
  const l = [{ v: 'ete', nom: 'Le meilleur moment de l’été' }, { v: 'hiver', nom: 'Le meilleur moment de l’hiver' }];
  for (let i = 0; i < 12; i++) { const d = new Date(Date.UTC(depuis.getUTCFullYear(), depuis.getUTCMonth() + i, 1)), jours = Array.from({ length: 28 }, (_, j) => new Date(+d + j * 864e5)).filter(x => x > depuis && (dansSaison(x, 45, false) || dansSaison(x, 45, true))); if (jours.length >= 5) l.push({ v: iso(d).slice(0, 7), nom: d.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' }) }); }
  return l;
}
export const enHiver = periode => periode === 'hiver' || (/^\d{4}-\d\d$/.test(periode) && [12, 1, 2, 3, 4].includes(+periode.slice(5)));
// La mesure la plus proche de la durée demandée. Une durée qui n'a rien donné sur place fait baisser le massif, elle ne l'élimine pas.
export function mesureDe(m, { jours, hiver, doux }) {
  if (hiver) return m.notes.h3 ? m.notes.h3[0] : null;
  const l = [[2, m.notes.e2], [4, m.notes.e4], [7, m.notes.e7]].sort((a, b) => Math.abs(a[0] - jours) - Math.abs(b[0] - jours)), i = l.findIndex(x => x[1]); if (i < 0) return null;
  const n = l[i][1][0] - 12 * i; return doux ? (m.notes.d3 ? (n + m.notes.d3[0]) / 2 : n - 15) : n;
}
// Refuges gardés : du 20 juin au 15 septembre, la fin de saison de src/saison.js. Hors de là, on n'y va que si la personne a choisi le mois elle-même.
const gardes = x => x.debut.slice(5) >= '06-20' && x.fin.slice(5) <= '09-15';
export const horsGarde = (depart, lat, mode) => (mode !== 'tente' && Math.abs(lat) >= 30 && /^\d+-(0[5-9]|1[01])/.test(depart.debut) && !gardes(depart) ? 'À cette date, beaucoup de refuges ne sont pas gardés. Appelle-les avant de t’engager, ou choisis juillet, août ou début septembre.' : null);
// Le meilleur départ dans la période : jours au sec sur les dernières années, affluence, névés tardifs.
export function meilleurDepart(m, { jours, periode, depuis = new Date() }) {
  const hiver = enHiver(periode), clim = Array.from({ length: 366 }, (_, i) => { const [bon, min, max] = m.clim[Math.floor(i / 10)]; return { bon: bon / 100, min, max }; });
  const { dep } = meilleurs({ clim, lat: m.coord[1], pays: m.pays, jours, hiver, depuis, pointHaut: m.alt }), l = /^\d/.test(periode) ? dep.filter(x => x.debut.startsWith(periode)) : dep.filter(x => hiver || Math.abs(m.coord[1]) < 30 || gardes(x));
  return l.reduce((a, x) => (!a || x.note > a.note ? x : a), null);
}
// 70 % ce que valent les parcours sur place, 30 % le moment. Du meilleur au moins bon.
export function classerMassifs({ pays = '', jours = 4, periode = 'ete', doux = false, vus = [], depuis = new Date() }, massifs = MASSIFS) {
  const hiver = enHiver(periode);
  return massifs.filter(m => convient(m, pays) && !vus.includes(m.lieu)).flatMap(m => { const mesure = mesureDe(m, { jours, hiver, doux }); if (mesure == null) return []; const depart = meilleurDepart(m, { jours, periode, depuis }); return depart ? [{ m, mesure, depart, note: .7 * mesure + 30 * depart.note }] : []; }).sort((a, b) => b.note - a.note);
}
// Rien à proposer : dire pourquoi, et quoi changer.
export function pourquoiRien({ pays, periode, vus = [] }) {
  const ou = pays ? ` (${nomPays(pays)})` : '';
  if (vus.length) return `Tu as vu tous les massifs que l’app connaît pour ce choix${ou}. Change de pays, ou de période.`;
  return enHiver(periode) ? `Aucun massif connu${ou} n’a donné de séjour d’hiver à l’écart des pentes raides. Choisis l’été, ou un autre pays.` : `Aucun massif connu${ou} ne convient à cette période. Change de mois, ou de pays.`;
}
// Parmi les séjours tracés, le coup de cœur passe en tête.
export function designer(props) { const l = [...props].sort((a, b) => coupDeCoeur(b) - coupDeCoeur(a)); for (const p of l) if (p.atout === 'Notre choix') p.atout = null; l[0].atout = 'Notre choix'; return l; }
const foule = v => (v < .3 ? 'peu de monde' : v < .6 ? 'une affluence moyenne' : 'beaucoup de monde');
// Les raisons viennent du séjour lui-même : rien n'est dit qui n'ait été calculé.
export function raisons(p, { depart, parmi, pays, vus = [] }) {
  const l = [];
  if (parmi > 1) l.push(`${vus.length > 1 ? `Numéro ${vus.length}` : 'Le mieux noté'} des ${parmi} massifs comparés${pays ? ` (${nomPays(pays)})` : ''}`);
  if (p.beaute != null) l.push(`Beauté du parcours : ${p.beaute} sur 100`);
  if (p.bilan.partHaute != null) l.push(`${pc(p.bilan.partHaute)} du chemin en hauteur, jusqu’à ${nb(p.bilan.max)} m`);
  if (p.calme != null) l.push(`Tranquillité : ${p.calme} sur 100`);
  if (p.refuges) l.push(`Refuges : ${p.refuges.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} sur 10`);
  if (depart) l.push(`À cette date : ${Math.round(depart.bon * 10)} jours sur 10 au sec et sans vent fort ces dernières années, et ${foule(depart.foule)}`);
  return l;
}
