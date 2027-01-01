// Choisir son défi de l'année : une activité par jour, ou un autre à sa mesure. Calculs purs.
// Aucun défi proposé ne compte la vitesse, le dénivelé ni les sports où il faut savoir renoncer (via ferrata, alpinisme, ski de rando) : on ne part pas sur une paroi pour remplir un compteur. Ces sorties comptent dans « dehors ».
import { joursDe, lireDefi, NOMS, pictoDe, semaine } from './defi.js';
import { butDepart, butMax, debutDe, lirePerso, mesurePerso, nomPerso, unitePerso } from './defi-perso.js';
const DEHORS = ['rando', 'trail', 'skifond', 'ferrata', 'alpi', 'raquettes', 'skirando'], SEANCES = ['rando', 'trail', 'skifond', 'raquettes', 'escalade', 'renfo', 'muscu', 'yoga'], borne = (v, a, b) => Math.min(b, Math.max(a, v));
// « jour », « rythme:3 », « dehors », « varie », « sport:yoga », ou un défi créé (src/defi-perso.js). Le reste est ignoré, et redevient le premier défi, celui de la 2.2.
export const choixPropre = c => (lirePerso(c) || typeof c === 'string' && (/^(jour|rythme:[1-6]|dehors|varie)$/.test(c) || (c.startsWith('sport:') && SEANCES.includes(c.slice(6)))) ? c : 'jour');
const sorte = c => c.split(':')[0], detail = c => c.split(':')[1];
const UNITES = { jour: ['jour actif', 'jours actifs'], rythme: ['jour actif', 'jours actifs'], dehors: ['sortie dehors', 'sorties dehors'], varie: ['activité différente', 'activités différentes'], sport: ['séance', 'séances'] };
export const unite = (c, n) => (lirePerso(c) ? unitePerso(lirePerso(c), n) : UNITES[sorte(c)][n > 1 ? 1 : 0]);
export function nomDefi(c) { if (lirePerso(c)) return nomPerso(lirePerso(c)); const s = sorte(c), n = +detail(c); return s === 'jour' ? 'Une activité par jour' : s === 'rythme' ? (n > 1 ? `${n} jours par semaine` : 'Un jour par semaine') : s === 'dehors' ? 'Prendre l’air' : s === 'varie' ? 'Goûter à tout' : NOMS[detail(c)]; }
export const ditDefi = c => ({ jour: 'Dix minutes suffisent, toute l’année.', rythme: 'Un rythme régulier, avec de vrais jours de repos.', dehors: 'Des sorties dehors, courtes ou longues.', varie: 'Des activités différentes, pour découvrir.', sport: 'Des séances de ce que tu aimes, à ton rythme.', perso: 'Ton défi, à ta mesure.' })[sorte(c)];
export const pictoDefi = c => ({ jour: 'feu', rythme: 'chrono', dehors: 'sommet', varie: 'main', perso: 'feu' })[sorte(c)] || pictoDe(detail(c));
// Ce qui a déjà été fait, dans l'unité du défi.
export const mesure = (r, c) => { const s = sorte(c), t = r.types; if (s === 'perso') return mesurePerso(r, lirePerso(c)); return s === 'dehors' ? DEHORS.reduce((a, k) => a + (t[k] || 0), 0) : s === 'varie' ? Object.keys(t).length : s === 'sport' ? t[detail(c)] || 0 : r.n; };
// Pour l'année entière. Selon la fréquence de sport que la personne a dite : jamais plus que ce qu'elle fait déjà.
const SEANCES_AN = { rare: 12, hebdo: 25, souvent: 50, intense: 80 }, plein = (c, sport, an) => ({ jour: joursDe(an), rythme: +detail(c) * 52, dehors: { rare: 12, hebdo: 26 }[sport] || 52, varie: 6, sport: SEANCES_AN[sport] || 25 })[sorte(c)];
// Choisi en cours d'année : ce qui est fait compte, et le reste est réduit au temps qui reste.
export function butConseille(r, c, sport = '') { const p = plein(c, sport, r.an); if (c === 'jour') return p; const fait = mesure(r, c); return sorte(c) === 'varie' ? borne(Math.max(p, fait + 1), 2, 12) : Math.max(1, fait + Math.round(p * (r.jours.length - r.ici) / r.jours.length)); }
// « − » et « + » : sur le rythme pour un rythme, sinon sur le nombre. Le défi quotidien ne se règle pas.
export function regler(r, c, but, sens, sport) {
  if (c === 'jour') return { c, but }; if (sorte(c) === 'rythme') { const d = `rythme:${borne(+detail(c) + sens, 1, 6)}`; return { c: d, but: butConseille(r, d, sport) }; }
  const pas = sorte(c) === 'varie' ? 1 : 5, v = sens > 0 ? Math.floor(but / pas) * pas + pas : Math.ceil(but / pas) * pas - pas; return { c, but: borne(v, Math.max(mesure(r, c) + 1, sorte(c) === 'varie' ? 2 : 5), sorte(c) === 'varie' ? 12 : 200) };
}
// Le défi en cours, posé sur le bilan. Une nouvelle année repart sur l'objectif entier.
// D'un ami, on ne reçoit que son total et le début de la période : une semaine finie repart de zéro, même s'il n'a pas rouvert l'app.
export function avecDefi(r, d = lireDefi()) {
  const { choix, but, an, sport } = d, c = choixPropre(choix), x = lirePerso(c);
  if (x) { const debut = debutDe(x.d, r); return { ...r, choix: c, but: but >= 1 && but <= butMax(x) ? Math.round(but) : butDepart(x), debut, v: r.suite ? mesurePerso(r, x) : d.debut === debut && d.v > 0 ? d.v : 0 }; }
  const b = c === 'jour' ? r.jours.length : an === r.an && but >= 1 && but <= 400 ? Math.round(but) : plein(c, sport, r.an); return { ...r, choix: c, but: b, v: mesure(r, c) };
}
export function phraseDefi(r) {
  const reste = r.but - r.v, p = lirePerso(r.choix)?.d; if (reste <= 0) return p === 'sem' ? 'Ta semaine est gagnée. Repose-toi si tu veux.' : p === 'mois' ? 'Ton mois est gagné, bravo !' : 'Défi tenu, bravo ! Continue pour le plaisir, ou choisis-en un autre.';
  if (sorte(r.choix) === 'rythme') { const n = +detail(r.choix), f = semaine(r).filter(x => x.fait).length; return f >= n ? 'Ta semaine est gagnée. Repose-toi si tu veux.' : n - f > 1 ? `Encore ${n - f} jours cette semaine, quand tu veux.` : 'Encore un jour cette semaine, quand tu veux.'; }
  return r.fait ? 'C’est fait pour aujourd’hui. Bravo !' : p === 'sem' ? 'À ton rythme, jusqu’à dimanche.' : p === 'mois' ? 'À ton rythme, jusqu’à la fin du mois.' : 'À ton rythme, jusqu’au 31 décembre.';
}
// ---- Ceux qui vont à la personne ----
// `gouts` : { activites, gouts }. Rend { pourToi, autres }, chacun une liste de défis.
// Parmi les activités aimées, la plus pratiquée cette année passe devant.
export function proposer({ activites = [], gouts = [] } = {}, sport = '', types = {}) {
  const rythme = `rythme:${{ rare: 1, hebdo: 2, souvent: 3, intense: 5 }[sport] || 3}`, aime = activites.filter(k => SEANCES.includes(k)).sort((a, b) => (types[b] || 0) - (types[a] || 0)).map(k => `sport:${k}`), connu = !!(activites.length || gouts.length || sport), pourToi = [];
  if (sport) pourToi.push(rythme); pourToi.push(...aime.slice(0, 2));
  if (activites.some(k => DEHORS.includes(k)) || gouts.some(k => ['lacs', 'sommets', 'foret', 'animaux', 'refuge', 'bivouac', 'lever', 'neige', 'photo'].includes(k))) pourToi.push('dehors');
  if (gouts.includes('decouvrir') || activites.length > 3) pourToi.push('varie'); if (sport === 'intense') pourToi.push('jour');
  const tous = ['jour', rythme, 'dehors', 'varie', ...aime], garde = connu ? pourToi.slice(0, 4) : []; return { pourToi: garde, autres: tous.filter(c => !garde.includes(c)) };
}
