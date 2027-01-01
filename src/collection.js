// La collection : des cartes gagnées en marchant, jamais en planifiant. Calculs purs, tout reste sur l'appareil.
// Trois preuves : le GPX d'une montre (avec ses horaires), le suivi « Ma position », ou les jours que la personne coche elle-même.
// Ni vitesse, ni danger : aucune carte ne pousse à prendre un risque.
import { cumul, denivele, distance, distanceSegment } from './geo.js';
import { jourDe } from './calendrier.js';
import { MASSIFS } from './massifs.js';
import { activiteDe } from './sac.js';
import { ecrire, lireStock } from './stockage.js';
const RAD = Math.PI / 180, iso = t => new Date(t).toLocaleDateString('sv-SE'), plusJours = (d, n) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10), uniques = l => [...new Set(l)];

// ---- Le suivi : quels kilomètres de la trace ont vraiment été marchés ----
export function unir(l, a, b) { const x = [Math.min(a, b), Math.max(a, b)], out = []; for (const y of [...(l || []), x].sort((p, q) => p[0] - q[0])) { const d = out.at(-1); if (d && y[0] <= d[1] + .05) d[1] = Math.max(d[1], y[1]); else out.push([...y]); } return out.map(([p, q]) => [Math.round(p * 100) / 100, Math.round(q * 100) / 100]); }
// Entre deux positions, le chemin compte s'il a pu être fait à pied. Écran éteint, le trou peut durer des heures ; après un écart hors de la trace, on ne suppose rien.
const MARCHE_MAX = 14, TROU = 5; // km/h, heures
export function noterPas(m, t, { j, km, quand, hors, p, precision = 0 }) {
  if (hors) { if (m.dernier) m.dernier.hors = true; return false; } if (precision > 100) return false; m.jours ||= {}; m.dates ||= {}; const d = m.dernier, h = d ? (quand - d.t) / 36e5 : 0, ecart = d ? Math.abs(km - d.km) : 0; let neuf = false;
  if (d && d.j === j && h > 0 && ecart >= .02 && h <= TROU && ecart / h <= MARCHE_MAX && (!d.hors || ecart <= .5)) { m.jours[j] = unir(m.jours[j], d.km, km); m.dates[j] = iso(quand); neuf = true; }
  // Parti du début de l'étape : l'heure de départ est connue. Ouvrir l'app à midi au milieu du parcours ne dit rien.
  if (km < .5 && !m.jours[j]?.length) (m.departs ||= {})[j] = new Date(quand).getHours();
  if (!m.aube && p) for (const c of t.cols || []) if (distance(p, c.coord) < 150 && auLever(quand, c.coord)) { m.aube = c.nom; neuf = true; }
  if (d && d.j === j && ecart < .02 && !d.hors) return neuf; m.dernier = { j, km, t: quand }; return neuf;
}
// Hauteur du soleil sur l'horizon, en degrés. Le relief autour n'est pas compté.
export function hauteurSoleil(t, [lon, lat]) { const d = t / 864e5 - 10957.5, g = (357.529 + .98560028 * d) * RAD, l = (280.459 + .98564736 * d + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * RAD, e = 23.439 * RAD, ra = Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l)), dec = Math.asin(Math.sin(e) * Math.sin(l)), h = ((18.697374558 + 24.06570982441908 * d) * 15 + lon) * RAD - ra; return Math.asin(Math.sin(lat * RAD) * Math.sin(dec) + Math.cos(lat * RAD) * Math.cos(dec) * Math.cos(h)) / RAD; }
export const auLever = (t, coord) => { const h = hauteurSoleil(t, coord); return h > -4 && h < 4 && hauteurSoleil(t + 6e5, coord) > h; };

// ---- Le GPX : cols passés, lever de soleil, heure de départ ----
// `fichiers` : les points de chaque fichier, { c, z, t }. Sans horaires, un GPX peut n'être qu'un itinéraire : il ne prouve rien.
export function lireExploits(fichiers, t) {
  const pts = fichiers.flat().filter(x => Number.isFinite(x.t)); if (!pts.length) return { cols: [], dates: [] }; const cols = []; let aube = null;
  for (const c of t.cols || []) { let m = 120, k = null; for (const l of fichiers) for (let i = 1; i < l.length; i++) { if (Math.abs(l[i].c[1] - c.coord[1]) > .02 || Math.abs(l[i].c[0] - c.coord[0]) > .03) continue; const d = distanceSegment(c.coord, l[i - 1].c, l[i].c); if (d < m) { m = d; k = l[i]; } if (!aube && Number.isFinite(l[i].t) && distance(l[i].c, c.coord) < 150 && auLever(l[i].t, c.coord)) aube = c.nom; } if (k) cols.push({ id: c.id, nom: c.nom, alt: c.alt, jour: Number.isFinite(k.t) ? iso(k.t) : '' }); }
  const matin = {}; for (const x of pts) { const d = iso(x.t); if (!(matin[d] <= x.t)) matin[d] = x.t; } return { cols, dates: Object.keys(matin).sort(), ...(aube ? { aube } : {}), ...(Object.values(matin).some(x => new Date(x).getHours() >= 10) ? { tard: true } : {}) };
}

// ---- Ce qu'un séjour a donné ----
const morceau = (e, a, b) => { const d = cumul(e.coords), z = e.coords.filter((c, i) => d[i] / 1000 >= a - .03 && d[i] / 1000 <= b + .03 && c[2] != null).map(c => c[2]); return { km: Math.min(e.km, b - a), dplus: z.length ? Math.min(e.dplus, denivele(z).plus) : 0, max: z.length ? Math.round(Math.max(...z)) : 0 }; };
export function mesurerJour(t, m, j) {
  const e = t.etapes[j], cols = (t.cols || []).filter(c => c.jour === j + 1); if (m?.dits?.includes(j)) return { km: e.km, dplus: e.dplus, max: e.max, cols, plein: true, dit: true };
  const l = m?.jours?.[j] || []; if (!l.length) return null; const x = l.map(([a, b]) => morceau(e, a, b)), km = x.reduce((a, y) => a + y.km, 0); return { km, dplus: x.reduce((a, y) => a + y.dplus, 0), max: Math.max(...x.map(y => y.max)), cols: cols.filter(c => l.some(([a, b]) => c.km >= a - .1 && c.km <= b + .1)), plein: km >= e.km * .7 };
}
const cleCol = c => String(c.id ?? c.nom), alleger = c => ({ cle: cleCol(c), nom: c.nom, alt: c.alt });
// Le massif du catalogue le plus proche du milieu du parcours, à 25 km au plus.
export function massifDe(t, massifs = MASSIFS) { const e = t.etapes[Math.floor(t.etapes.length / 2)], p = e.coords[Math.floor(e.coords.length / 2)]; let m = null; for (const x of massifs) { const d = distance(p, x.coord); if (d < 25000 && (!m || d < m.d)) m = { nom: x.nom, d }; } return m?.nom || null; }
export function saison(date, lat) { const m = +date.slice(5, 7), n = lat < 0 ? (m + 5) % 12 + 1 : m; return n >= 3 && n <= 5 ? 'printemps' : n >= 6 && n <= 8 ? 'ete' : n >= 9 && n <= 11 ? 'automne' : 'hiver'; }
export function bilan(s, t) {
  const g = s.fait?.[t.nom], gpx = g?.debut ? g : null, m = s.marche?.[t.nom] || {}, c = s.criteres || {}, x = { km: 0, dplus: 0, max: 0 }, cols = new Map(), dates = [], faits = new Set(), parJour = []; let dit = false;
  const prendre = (y, date) => { x.km += y.km; x.dplus += y.dplus; x.max = Math.max(x.max, y.max || 0); for (const q of y.cols) cols.set(cleCol(q), alleger(q)); parJour.push(new Set(y.cols.map(cleCol)).size); if (date) dates.push(date); };
  if (gpx) {
    // Un import d'avant la collection n'a pas gardé ses cols : on ne prend ceux du tracé que s'il a été suivi presque partout.
    const l = gpx.cols || (gpx.suivi >= .8 ? (t.cols || []).filter(q => gpx.jours?.includes(q.jour)) : []), jours = uniques(l.map(q => q.jour)); prendre({ km: gpx.km, dplus: gpx.dplus, max: gpx.max, cols: l }, null); parJour.splice(0, 1, ...jours.map(d => l.filter(q => q.jour === d).length)); dates.push(...(gpx.dates?.length ? gpx.dates : [iso(gpx.debut)])); for (const j of gpx.jours || []) faits.add(j - 1);
  }
  const vus = new Set(faits); t.etapes.forEach((e, j) => { if (vus.has(j)) return; const y = mesurerJour(t, m, j); if (!y) return; dit ||= !!y.dit; prendre(y, (!y.dit && m.dates?.[j]) || (c.date ? plusJours(c.date, jourDe(t, j)) : m.dates?.[j])); if (y.plein) faits.add(j); });
  for (const y of m.acquis || []) prendre(y, y.date);
  if (!(x.km > .5) && !m.demitour) return null; dates.sort(); const lat = t.etapes[0].coords[0][1], marche = x.km > .5;
  // Une nuit compte entre deux étapes marchées.
  const nuits = t.etapes.slice(0, -1).flatMap((e, j) => { if (!faits.has(j) || !faits.has(j + 1)) return []; const p = e.points.at(-1); return c.mode === 'tente' || /camping|bivouac/.test(p.type || '') ? [{ type: 'tente', lieu: p.nom }] : /refuge|cabane|gite/.test(p.type || '') ? [{ type: 'refuge', lieu: p.nom }] : []; });
  const voulu = activiteDe(c), tenue = t.envies?.find(y => y.type === 'activite'), activite = voulu === 'balade' || (tenue && !tenue.ok) ? 'rando' : voulu;
  return { cle: `${s.id}|${t.nom}`, sejour: s.id, nom: t.nom, date: dates.at(-1) || m.quand || iso(s.id), dates, km: x.km, dplus: x.dplus, max: x.max || 0, cols: [...cols.values()], colsJour: Math.max(0, ...parJour), nuits, activite: marche ? activite : null, pays: marche ? t.pays || s.pays || null : null, massif: marche ? massifDe(t) : null, saisons: marche && Math.abs(lat) >= 23 ? uniques(dates.map(d => saison(d, lat))) : [],
    equipe: marche && s.equipe?.length > 1 ? [...s.equipe].sort() : [], aube: (gpx?.aube || m.aube) ?? null, tard: !!gpx?.tard || Object.entries(m.departs || {}).some(([j, h]) => h >= 10 && (m.jours?.[j] || []).reduce((a, [p, q]) => a + q - p, 0) >= 3), demitour: !!m.demitour, debut: gpx?.debut || null, source: gpx ? 'gpx' : dit ? 'dit' : 'gps' };
}
// La ligne d'une journée change en route : ce qui était déjà marché reste acquis, la suite se compte sur la nouvelle trace.
export function garderAcquis(m, avant, i) { if (!m) return m; const y = !m.dits?.includes(i) && mesurerJour(avant, m, i), { [i]: _, ...jours } = m.jours || {}; return { ...m, jours, dernier: null, acquis: [...(m.acquis || []), ...(y ? [{ km: y.km, dplus: y.dplus, max: y.max, cols: y.cols.map(c => ({ id: c.id, nom: c.nom, alt: c.alt })), date: m.dates?.[i] }] : [])] }; }

// ---- Le carnet : un séjour supprimé ne reprend pas les cartes qu'il a données ----
const CARNET = 'pm-carnet'; export const lireCarnet = () => { try { const l = JSON.parse(lireStock(localStorage, CARNET)); return Array.isArray(l) ? l : []; } catch { return []; } };
export const bilans = l => l.flatMap(s => (s.fait || s.marche ? s.props.map(t => bilan(s, t)).filter(Boolean) : []));
export function plier(s) { const l = bilans([s]); if (l.length) ecrire(localStorage, CARNET, JSON.stringify([...lireCarnet().filter(x => x.sejour !== s.id), ...l])); }
// Une activité libre supprimée laisse ses cartes, comme un séjour.
export const plierLibre = x => { if (x) ecrire(localStorage, CARNET, JSON.stringify([...lireCarnet().filter(y => y.cle !== x.cle), x])); };
// Tout ce qui compte, dans l'ordre. La même activité importée dans deux séjours ne compte qu'une fois.
export function exploits(sejours, carnet = [], libres = []) { const ici = new Set(sejours.map(s => s.id)), vus = new Set(); return [...bilans(sejours), ...libres, ...carnet.filter(x => !ici.has(x.sejour))].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.sejour - b.sejour)).filter(x => !x.debut || (!vus.has(x.debut) && vus.add(x.debut))); }

// ---- Les cartes ----
export const NIVEAUX = { bronze: 'Bronze', argent: 'Argent', or: 'Or', legende: 'Légendaire' };
export const SERIES = { cols: 'Cols et sommets', denivele: 'Dénivelé cumulé', distance: 'Distance cumulée', nuits: 'Nuits là-haut', activites: 'Activités', moments: 'Saisons et moments', groupe: 'En groupe', premieres: 'Premières fois', defi: 'Défi de l’année', amis: 'Amis et abonnés', secret: 'Timbres secrets' };
const c = (id, serie, niveau, nom, dit, but, val, unite, motif = id) => ({ id, serie, niveau, nom, dit, but, val, unite, motif }), QUATRE = ['rando', 'trail', 'ferrata', 'alpi'];
export const CARTES = [
  c('col1', 'cols', 'bronze', 'Premier col', 'Passer un col, un vrai.', 1, b => b.cols.size, 'col'), c('col10', 'cols', 'argent', 'Dix cols', 'Dix cols différents.', 10, b => b.cols.size, 'cols'), c('col50', 'cols', 'or', 'Cinquante cols', 'Cinquante cols différents.', 50, b => b.cols.size, 'cols'), c('col100', 'cols', 'legende', 'Cent cols', 'Cent cols différents. Une vie de montagne.', 100, b => b.cols.size, 'cols'),
  c('trois', 'cols', 'argent', 'Trois d’un coup', 'Trois cols dans la même journée.', 3, b => b.colsJour, 'cols en un jour'), c('alt2', 'cols', 'bronze', 'Au-dessus de 2 000', 'Monter à 2 000 m.', 2000, b => b.max, 'm'), c('alt3', 'cols', 'or', 'Au-dessus de 3 000', 'Monter à 3 000 m.', 3000, b => b.max, 'm'),
  c('eiffel', 'denivele', 'bronze', 'La tour Eiffel', '330 m de montée, à pied et sans ascenseur.', 330, b => b.dplus, 'm'), c('blanc', 'denivele', 'argent', 'Le Mont Blanc', '4 806 m de montée, depuis la mer.', 4806, b => b.dplus, 'm'), c('everest', 'denivele', 'or', 'L’Everest', '8 849 m de montée, sortie après sortie.', 8849, b => b.dplus, 'm'), c('everest10', 'denivele', 'legende', 'Dix Everest', '88 490 m de montée. L’espace commence presque là.', 88490, b => b.dplus, 'm'),
  c('marathon', 'distance', 'bronze', 'Un marathon', '42 km, en prenant ton temps.', 42.195, b => b.km, 'km'), c('km100', 'distance', 'argent', 'Cent kilomètres', '100 km de sentiers.', 100, b => b.km, 'km'), c('km500', 'distance', 'or', 'Cinq cents kilomètres', '500 km de sentiers.', 500, b => b.km, 'km'), c('france', 'distance', 'legende', 'La France à pied', '1 000 km : du nord au sud.', 1000, b => b.km, 'km'),
  c('refuge1', 'nuits', 'bronze', 'Premier refuge', 'Une nuit en refuge.', 1, b => b.refuges.size, 'refuge'), c('refuge10', 'nuits', 'or', 'Dix refuges', 'Dix refuges différents.', 10, b => b.refuges.size, 'refuges'), c('tente', 'nuits', 'argent', 'Sous les étoiles', 'Une nuit sous tente.', 1, b => b.tentes, 'nuit'),
  c('trail', 'activites', 'argent', 'Premier trail', 'Une sortie en rando course.', 1, b => +b.activites.has('trail'), 'sortie'), c('ferrata', 'activites', 'argent', 'Première via ferrata', 'Une sortie avec via ferrata.', 1, b => +b.activites.has('ferrata'), 'sortie'), c('alpi', 'activites', 'or', 'Premier alpinisme', 'Une sortie d’alpinisme.', 1, b => +b.activites.has('alpi'), 'sortie'), c('touche', 'activites', 'legende', 'Touche-à-tout', 'Rando, trail, via ferrata et alpinisme.', 4, b => QUATRE.filter(a => b.activites.has(a)).length, 'activités'),
  c('saisons', 'moments', 'or', 'Les quatre saisons', 'Marcher au printemps, en été, en automne et en hiver.', 4, b => b.saisons.size, 'saisons'), c('aube', 'moments', 'or', 'Lever de soleil au col', 'Être sur un col quand le jour se lève.', 1, b => b.aubes, 'lever'),
  c('groupe2', 'groupe', 'bronze', 'Pas tout seul', 'Une sortie avec ton groupe.', 1, b => +(b.gens >= 2), 'sortie'), c('groupe5', 'groupe', 'argent', 'Cordée de cinq', 'Une sortie avec un groupe de cinq.', 5, b => b.gens, 'personnes'), c('equipe', 'groupe', 'or', 'Toujours les mêmes', 'Trois sorties avec la même équipe.', 3, b => Math.max(0, ...b.equipes.values()), 'sorties'),
  c('d5', 'premieres', 'bronze', 'Premiers 5 km', '5 km en une seule sortie, en courant ou en marchant.', 5, b => b.uneFois, 'km'), c('d10', 'premieres', 'argent', 'Premiers 10 km', '10 km en une seule sortie, à ton rythme.', 10, b => b.uneFois, 'km'), c('d21', 'premieres', 'or', 'Premier semi-marathon', '21,1 km en une seule sortie, à ton rythme.', 21.1, b => b.uneFois, 'km'), c('d42', 'premieres', 'legende', 'Premier marathon', '42,2 km en une seule sortie, à ton rythme.', 42.2, b => b.uneFois, 'km'),
  c('escalade', 'premieres', 'bronze', 'Première escalade', 'Une séance d’escalade.', 1, b => +b.sortes.has('escalade'), 'séance'), c('skifond', 'premieres', 'bronze', 'Premier ski de fond', 'Une sortie en ski de fond.', 1, b => +b.sortes.has('skifond'), 'sortie'), c('renfo', 'premieres', 'bronze', 'Premier renfo', 'Une séance de renforcement ou de musculation.', 1, b => +(b.sortes.has('renfo') || b.sortes.has('muscu')), 'séance'), c('varie', 'premieres', 'argent', 'Curieux de tout', 'Cinq activités différentes.', 5, b => b.sortes.size, 'activités'),
  c('an7', 'defi', 'bronze', 'Sept jours', 'Sept jours actifs dans l’année, à la suite ou non.', 7, b => b.parAn, 'jours'), c('an30', 'defi', 'argent', 'Trente jours', 'Trente jours actifs dans l’année.', 30, b => b.parAn, 'jours'), c('an100', 'defi', 'argent', 'Cent jours', 'Cent jours actifs dans l’année.', 100, b => b.parAn, 'jours'), c('an200', 'defi', 'or', 'Deux cents jours', 'Deux cents jours actifs dans l’année.', 200, b => b.parAn, 'jours'), c('an300', 'defi', 'or', 'Trois cents jours', 'Trois cents jours actifs dans l’année. Les autres servent à se reposer.', 300, b => b.parAn, 'jours'), c('an365', 'defi', 'legende', 'Toute l’année', '365 jours actifs dans l’année.', 365, b => b.parAn, 'jours'),
  c('ami1', 'amis', 'bronze', 'Premier ami', 'Avoir un ami dans l’app.', 1, b => b.amis, 'ami'), c('ami5', 'amis', 'argent', 'La bande', 'Cinq amis dans l’app.', 5, b => b.amis, 'amis'),
  c('abonne1', 'amis', 'bronze', 'Premier abonné', 'Quelqu’un s’est abonné à toi.', 1, b => b.abonnes, 'abonné'), c('abonne10', 'amis', 'argent', 'Dix abonnés', 'Dix personnes te suivent.', 10, b => b.abonnes, 'abonnés'), c('abonne50', 'amis', 'or', 'Cinquante abonnés', 'Cinquante personnes te suivent.', 50, b => b.abonnes, 'abonnés'), c('abonne100', 'amis', 'legende', 'Cent abonnés', 'Cent personnes te suivent.', 100, b => b.abonnes, 'abonnés'),
  c('demitour', 'secret', 'or', 'Demi-tour malin', 'Renoncer à cause de la météo. La montagne sera encore là demain.', 1, b => b.demitours, ''), c('marmotte', 'secret', 'bronze', 'La marmotte', 'Partir après 10 h. Attention, les orages préfèrent l’après-midi.', 1, b => b.tards, ''),
];
const A_PART = ['amis', 'premieres', 'defi'];
const vide = () => ({ cols: new Set(), colsJour: 0, max: 0, dplus: 0, km: 0, refuges: new Set(), tentes: 0, activites: new Set(), saisons: new Set(), aubes: 0, gens: 0, equipes: new Map(), demitours: 0, tards: 0, sorties: 0 });
function ajouter(b, x) {
  for (const y of x.cols) b.cols.add(y.cle); b.colsJour = Math.max(b.colsJour, x.colsJour); b.max = Math.max(b.max, x.max); b.dplus += x.dplus; b.km += x.km; for (const n of x.nuits) if (n.type === 'tente') b.tentes++; else b.refuges.add(n.lieu); if (x.activite) { b.activites.add(x.activite); b.sorties++; } x.saisons.forEach(y => b.saisons.add(y)); if (x.aube) b.aubes++; b.gens = Math.max(b.gens, x.equipe.length); if (x.equipe.length) { const k = x.equipe.join(); b.equipes.set(k, (b.equipes.get(k) || 0) + 1); } if (x.demitour) b.demitours++; if (x.tard) b.tards++;
}
// Chaque carte, avec où on en est et la sortie qui l'a donnée. `voyages` : une carte par pays et par massif déjà marchés.
// `cercle` : le plus d'amis et d'abonnés jamais eus, et le jour où chaque nombre a été atteint. Un abonné qui part ne reprend pas un timbre.
// `defi` : { suite, dates }, ce que les activités ont donné l'une après l'autre (defi.js), et les jours déjà retenus.
export function collection(l, cercle = null, defi = null) {
  const b = { ...vide(), amis: cercle?.amisMax || 0, abonnes: cercle?.abonnesMax || 0, ...(defi?.suite.at(-1) || { uneFois: 0, sortes: new Set(), parAn: 0 }) }, gagne = new Map(), voyages = new Map(); for (const x of l) { ajouter(b, x); for (const q of CARTES) if (!A_PART.includes(q.serie) && !gagne.has(q.id) && q.val(b) >= q.but) gagne.set(q.id, x); for (const [type, k] of [['pays', x.pays], ['massif', x.massif]]) if (k && !voyages.has(`${type}:${k}`)) voyages.set(`${type}:${k}`, { id: `${type}:${k}`, type, cle: k, niveau: type === 'pays' ? 'or' : 'argent', par: x }); }
  for (const q of CARTES) if (q.serie === 'amis' && q.val(b) >= q.but) gagne.set(q.id, { date: cercle.dates?.[q.id] || iso(Date.now()), cercle: true });
  for (const q of CARTES) if (['premieres', 'defi'].includes(q.serie)) { const date = defi?.dates[q.id] || defi?.suite.find(x => q.val(x) >= q.but)?.date; if (date) gagne.set(q.id, { date, cercle: true }); }
  return { total: b, cartes: CARTES.map(q => ({ ...q, fait: gagne.has(q.id) ? q.but : Math.min(q.but, q.val(b)), par: gagne.get(q.id) || null })), voyages: [...voyages.values()] };
}
export const gagnees = r => [...r.cartes.filter(x => x.par), ...r.voyages];
