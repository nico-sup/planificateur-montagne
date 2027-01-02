// « L'app choisit » : un pays, un nombre de jours, une période. L'app désigne le massif et la date, puis sa recherche habituelle trace le séjour.
// Les massifs et leurs notes viennent de src/massifs.js, mesurés avec le vrai calcul de l'app (scripts/mesurer-massifs.mjs), jamais d'un avis.
import { MASSIFS } from './massifs.js';
import { coupDeCoeur } from './coup-de-coeur.js';
import { dansSaison, meilleurs } from './moments.js';
import { nb, pc } from './ui.js';
// Lecture retenue : le pays choisi est celui où se passe le séjour. Pour qu'il devienne celui d'où l'on part, c'est cette ligne qui change.
const convient = (m, pays) => !pays || m.pays === pays;
export const nomPays = code => new Intl.DisplayNames(['fr'], { type: 'region' }).of(code.toUpperCase());
// Chaque pays proposé a au moins un massif mesuré pour l'activité choisie.
// La France d'abord, puis les pays où l'app connaît le plus de massifs.
export function paysProposes(massifs = MASSIFS, activite = 'rando', dure = false, hiver = ['raquettes', 'skirando'].includes(activite)) { const n = {}; for (const m of massifs) if (mesureDe(m, { jours: 4, hiver, activite, dure }) != null) n[m.pays] = (n[m.pays] || 0) + 1; return Object.entries(n).map(([code, combien]) => ({ code, nom: nomPays(code), combien })).sort((a, b) => (b.code === 'fr') - (a.code === 'fr') || b.combien - a.combien || a.nom.localeCompare(b.nom, 'fr')); }
const iso = d => d.toISOString().slice(0, 10);
// Été, hiver, ou un des douze mois à venir. Les mois où l'on ne part pas en montagne, comme novembre, ne sont pas proposés.
export function periodes(depuis = new Date()) {
  const l = [{ v: 'ete', nom: 'Le meilleur moment de l’été' }, { v: 'hiver', nom: 'Le meilleur moment de l’hiver' }];
  for (let i = 0; i < 12; i++) { const d = new Date(Date.UTC(depuis.getUTCFullYear(), depuis.getUTCMonth() + i, 1)), jours = Array.from({ length: 28 }, (_, j) => new Date(+d + j * 864e5)).filter(x => x > depuis && (dansSaison(x, 45, false) || dansSaison(x, 45, true))); if (jours.length >= 5) l.push({ v: iso(d).slice(0, 7), nom: d.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' }) }); }
  return l;
}
export const enHiver = periode => periode === 'hiver' || (/^\d{4}-\d\d$/.test(periode) && [12, 1, 2, 3, 4].includes(+periode.slice(5)));
// La mesure la plus proche de la durée demandée. Une durée qui n'a rien donné sur place fait baisser le massif, elle ne l'élimine pas.
const ESSAIS = { trail: [[2, 't2'], [4, 't4']], ferrata: [[2, 'v2']], ferrataDure: [[2, 'v4']], randoDure: [[3, 'r3']], trailDure: [[3, 's3']], alpiDure: [[3, 'b3']], alpi: [[3, 'a3']], rando: [[2, 'e2'], [4, 'e4'], [7, 'e7']] };
const essaisDe = (m, { jours, activite = 'rando', dure }) => (ESSAIS[dure ? `${activite}Dure` : activite] || ESSAIS.rando).map(([j, k]) => [j, m.notes[k]]).sort((a, b) => Math.abs(a[0] - jours) - Math.abs(b[0] - jours));
export function mesureDe(m, { jours, hiver, doux, activite, dure }) {
  if (hiver) return m.notes.h3 ? m.notes.h3[0] : null;
  if (activite === 'balade') return m.notes.d3 ? m.notes.d3[0] : null; // une balade n'est proposée que là où un séjour facile a été mesuré
  const l = essaisDe(m, { jours, activite, dure }), i = l.findIndex(x => x[1]); if (i < 0) return null;
  // Alpinisme : un massif où l'on foule vraiment du terrain alpin passe devant.
  const n = l[i][1][0] - 12 * i + (activite === 'alpi' ? Math.min(8, (l[i][1][13] || 0) / 2) - 4 : 0); return doux && !dure && !/^(trail|ferrata|alpi)$/.test(activite || '') ? (m.notes.d3 ? (n + m.notes.d3[0]) / 2 : n - 15) : n;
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
export function classerMassifs({ pays = '', jours = 4, periode = 'ete', doux = false, activite = 'rando', dure = false, vus = [], depuis = new Date() }, massifs = MASSIFS) {
  const hiver = enHiver(periode);
  return massifs.filter(m => convient(m, pays) && !vus.includes(m.lieu)).flatMap(m => { const mesure = mesureDe(m, { jours, hiver, doux, activite, dure }); if (mesure == null) return []; const depart = meilleurDepart(m, { jours, periode, depuis }); return depart ? [{ m, mesure, depart, note: .7 * mesure + 30 * depart.note }] : []; }).sort((a, b) => b.note - a.note);
}
// ---- Deux ou trois massifs au choix, chacun avec ce qui le distingue ----
// Les mesures du séjour le plus proche de la demande : sa montée par jour, sa part technique, ses lacs, ses cols...
export function traitsDe(m, { jours, hiver, doux, activite = 'rando', dure }) {
  const n = hiver ? m.notes.h3 : ((doux || activite === 'balade') && !dure && /^(rando|balade)$/.test(activite) && m.notes.d3) || essaisDe(m, { jours, activite, dure }).find(x => x[1])?.[1]; if (!n) return null;
  const [, , calme, , refuges, montee, dur, lacs, cascades, sommets, cols, max, flou, alpin = 0, quoi = []] = n; return { calme, refuges, ...(montee == null ? {} : { montee, dur, lacs, cascades, sommets, cols, max, flou, alpin, quoi, expres: !!dure }) };
}
// Chaque qualité : ce qu'elle mesure, et l'écart à partir duquel on peut dire « le plus ». Quand la carte dit mal la difficulté, on ne compare pas.
const net = t => t.flou <= 55, plafond = (v, n) => Math.min(v, n), QUALITES = [
  ['Les paysages les plus variés', t => plafond(t.lacs, 1.5) + plafond(t.cascades, 1) + plafond(t.sommets, 1.5) + plafond(t.cols, 1.5), .5],
  ['Le plus alpin', t => t.alpin ?? 0, 6], ['Le plus technique', t => (net(t) ? t.dur : NaN), 8], ['Le plus accessible', t => (net(t) && !(t.alpin > 2) && !t.expres ? -t.dur - t.montee / 50 : NaN), 6],
  ['Le plus tranquille', t => t.calme, 6], ['Le plus haut', t => t.max, 250], ['Le plus de lacs', t => t.lacs, 1], ['Les meilleurs refuges', t => t.refuges, .6], ['Le moins de montée', t => -t.montee, 150]];
// Qui se distingue, et par quoi. Une qualité ne va qu'à un massif, et seulement s'il est nettement devant tous les autres affichés.
function distinguer(l) {
  const forces = l.map(() => null), poids = l.map(() => 0); if (l.length < 2 || l.some(x => x.traits?.montee == null)) return { forces, total: 0 };
  for (const [nom, f, ecart] of QUALITES) { const v = l.map(x => f(x.traits)); if (v.some(Number.isNaN)) continue; const i = v.indexOf(Math.max(...v)), marge = (v[i] - Math.max(...v.filter((_, j) => j !== i))) / ecart; if (marge >= 1 && marge > poids[i]) { forces[i] = nom; poids[i] = marge; } }
  return { forces, total: poids.reduce((s, p) => s + Math.min(2, p), 0) };
}
// Le mieux noté, puis les deux qui valent presque autant et offrent autre chose.
export function proposerMassifs(choix, massifs = MASSIFS, combien = 3) {
  const q = { jours: choix.jours, hiver: enHiver(choix.periode), doux: choix.doux, activite: choix.activite, dure: choix.dure }, tous = classerMassifs(choix, massifs).map((x, i) => ({ ...x, rang: i + 1, traits: traitsDe(x.m, q) })), [un, ...reste] = tous; if (!un) return { liste: [], parmi: 0 };
  const proches = reste.filter(x => x.note >= un.note - 14).slice(0, 10), bons = proches.length >= combien - 1 ? proches : reste.slice(0, combien - 1); let mieux = null;
  const essayer = l => { const d = distinguer(l), k = l.reduce((s, x) => s + x.note, 0) + 7 * d.total; if (!mieux || k > mieux.k) mieux = { k, l, forces: d.forces }; };
  if (bons.length < 2) essayer([un, ...bons]); else for (let i = 0; i < bons.length; i++) for (let j = i + 1; j < bons.length; j++) essayer([un, bons[i], bons[j]]);
  return { liste: mieux.l.map((x, i) => ({ ...x, force: mieux.forces[i] })), parmi: tous.length };
}
const enumerer = l => (l.length > 1 ? `${l.slice(0, -1).join(', ')} et ${l.at(-1)}` : l[0]);
// Les mêmes lignes pour chaque massif : on compare d'un coup d'œil.
export function portrait({ m, traits: t, depart }, { jours, mode, activite, dure }) {
  const l = [], n = (v, un, des) => { const k = Math.round(v * jours); return k ? `${k} ${k > 1 ? des : un}` : null; };
  if (activite === 'ferrata' && t.quoi?.length) l.push(['Ferrata', t.quoi.slice(0, 2).join('. ')]);
  // Niveau technique : ce que la carte cote, et ce qu'elle ne sait pas.
  if (dure && activite !== 'ferrata' && t.quoi?.length) l.push(['Technique', `${t.quoi.map(x => x.replace(/^Sentier/, 'Sentiers').replace('alpin ', 'alpins ').replace('technique ', 'techniques ')).join(' et ').replace(' et Sentiers techniques', ' et')}, ${Math.max(1, activite === 'trail' ? t.dur : t.alpin)} % du chemin${activite === 'alpi' ? ' en T4 et plus' : ''}. ${t.flou >= 5 ? `Difficulté inconnue sur ${t.flou} % du chemin` : 'Difficulté connue presque partout'}`]);
  else if (activite === 'alpi') l.push(['Alpin', `${t.quoi?.includes('Passage sur glacier') ? 'Sentiers alpins et passages sur glacier' : t.quoi?.some(x => /T5/.test(x)) ? 'Sentiers alpins T4 et T5' : 'Sentiers alpins T4'}, ${Math.max(1, t.alpin)} % du chemin`]);
  if (t.montee != null) {
    l.push(['Terrain', t.flou > 55 ? 'Difficulté mal connue de la carte' : t.dur >= 25 ? `Technique : ${t.dur} % du chemin en sentier exigeant` : t.dur >= 8 ? `Quelques passages exigeants, ${t.dur} % du chemin` : 'Peu technique']);
    const vus = [n(t.lacs, 'lac', 'lacs'), n(t.cols, 'col', 'cols'), n(t.sommets, 'sommet proche', 'sommets proches'), n(t.cascades, 'cascade', 'cascades')].filter(Boolean); if (vus.length) l.push(['Paysages', `Environ ${enumerer(vus)}`]);
    l.push(['Effort', `Environ ${nb(t.montee)} m de montée par jour, jusqu’à ${nb(t.max)} m d’altitude`]);
  }
  l.push(['Monde', t.calme >= 75 ? 'Peu de monde' : t.calme >= 55 ? 'Fréquentation moyenne' : 'Assez fréquenté']); if (mode !== 'tente' && t.refuges && jours > 1) l.push(['Refuges', `${t.refuges.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} sur 10`]); return l;
}
// Rien à proposer : dire pourquoi, et quoi changer.
export function pourquoiRien({ pays, periode, activite, dure, vus = [] }) {
  const ou = pays ? ` (${nomPays(pays)})` : '', quoi = { trail: `de trail${dure ? ' technique' : ''}`, ferrata: `avec une via ferrata ${dure ? 'difficile' : 'facile'}, reliée aux sentiers`, alpi: dure ? 'en terrain alpin difficile' : 'en terrain alpin', rando: dure ? 'technique' : '' }[activite]; if (quoi && !vus.length && !enHiver(periode)) return `L’app ne connaît pas encore de séjour ${quoi} pour ce choix${ou}. Change de pays, de mois ou d’activité.`;
  if (vus.length) return `Tu as vu tous les massifs que l’app connaît pour ce choix${ou}. Change de pays, ou de période.`;
  return enHiver(periode) ? `Aucun massif connu${ou} n’a donné de séjour d’hiver à l’écart des pentes raides. Choisis l’été, ou un autre pays.` : `Aucun massif connu${ou} ne convient à cette période. Change de mois, ou de pays.`;
}
// Parmi les séjours tracés, le coup de cœur passe en tête.
export function designer(props) { const l = [...props].sort((a, b) => coupDeCoeur(b) - coupDeCoeur(a)); for (const p of l) if (p.atout === 'Notre choix') p.atout = null; l[0].atout = 'Notre choix'; return l; }
const foule = v => (v < .3 ? 'peu de monde' : v < .6 ? 'une affluence moyenne' : 'beaucoup de monde');
// Les raisons viennent du séjour lui-même : rien n'est dit qui n'ait été calculé.
export function raisons(p, { depart, parmi, pays, rang = 1 }) {
  const l = [];
  if (parmi > 1) l.push(`${rang > 1 ? `Numéro ${rang}` : 'Le mieux noté'} des ${parmi} massifs comparés${pays ? ` (${nomPays(pays)})` : ''}`);
  if (p.beaute != null) l.push(`Beauté du parcours : ${p.beaute} sur 100`);
  if (p.bilan.partHaute != null) l.push(`${pc(p.bilan.partHaute)} du chemin en hauteur, jusqu’à ${nb(p.bilan.max)} m`);
  if (p.calme != null) l.push(`Tranquillité : ${p.calme} sur 100`);
  if (p.refuges) l.push(`Refuges : ${p.refuges.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} sur 10`);
  if (depart) l.push(`À cette date : ${Math.round(depart.bon * 10)} jours sur 10 au sec et sans vent fort ces dernières années, et ${foule(depart.foule)}`);
  return l;
}
