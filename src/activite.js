// L'activité du jour : ce qui a vraiment été marché, mesuré point par point. Calculs purs, tout reste sur l'appareil.
import { cumul, distance } from './geo.js';
import { horsTrace, projeterSuite } from './terrain.js';
import { noterPas } from './collection.js';
import { NOM } from './nom.js';
import { xml } from './export.js';
const FLOU = 60, TROU = 90, TROU_MAX = 5 * 3600, OUBLI = 30 * 60; // mètres, puis secondes
// Au-delà, ce n'est plus de la marche : voiture, bus ou télécabine. À ski, on descend plus vite.
const LENT = { ferrata: .08, alpi: .08 }; // m/s à plat : sur une paroi, on avance à peine sur la carte
const VITE = { skirando: 25, skifond: 15 }, vitesseMax = type => VITE[type] || 7; // m/s
// Un point : [longitude, latitude, altitude, secondes depuis le départ, sorte].
export const MESURE = 0, REPRISE = 1, ESTIME = 2; // REPRISE : rien n'est compté depuis le point d'avant. ESTIME : lu sur la trace, le téléphone ne mesurait pas.
const longueurs = new WeakMap(), cumulDe = e => { let d = longueurs.get(e); if (!d) longueurs.set(e, d = cumul(e.coords)); return d; };

// Où tombe un point sur le parcours : l'étape d'avant est gardée à écart presque égal, sinon celle du jour.
export function placer(t, p, j, avant = null, km = null) { // `km` : où l'on était sur l'étape `avant`, pour ne pas confondre l'aller et le retour
  const l = t.etapes.map((e, k) => ({ j: k, ...projeterSuite(p, e.coords, k === avant && km != null ? km * 1000 : null, cumulDe(e)) })), min = Math.min(...l.map(x => x.ecart)), pres = l.filter(x => x.ecart <= min + 25);
  const x = pres.find(q => q.j === (avant ?? j)) || pres.find(q => q.j === j) || pres[0]; return { ...x, km: x.m / 1000 };
}
// `libre` : partie sans itinéraire, rien n'est comparé à une trace. `salle` : ni position ni moteur, seulement le temps.
export const creer = ({ sejour, i, nom, j, type = 'rando', libre = false, salle = false, quand = Date.now() }) => ({ sejour, i, nom, j, type, ...(libre ? { libre } : {}), ...(salle ? { salle } : {}), debut: quand, pauses: [], pts: [], km: 0, dplus: 0, dmoins: 0, max: null, mouvement: 0, estime: 0, verse: 0 });
// Retrouvée dans le moteur du téléphone quand la page a perdu la sienne : « départ, type, libre, jour, pauses », une ligne chacun. Son séjour n'est plus connu : elle continue seule.
export function retrouvee(texte, types) {
  const [debut, type, , , pauses = ''] = texte.split('\n'); if (!(+debut > 0)) return null; const k = types[type] ? type : type === 'skirando' && types.skifond ? 'skifond' : 'rando'; // le moteur ne connaît pas le ski de fond : il le garde comme du ski de rando (natif-outils.js)
  return { ...creer({ sejour: null, i: -1, nom: types[k][0], j: 0, type: k, libre: true, quand: +debut }), pauses: pauses.split(' ').filter(Boolean).map(p => p.split(',').map(Number)).map(([x, y]) => [x, y || null]) };
}
export const enPause = a => a.pauses.length > 0 && a.pauses.at(-1)[1] == null;
export const secondes = (a, quand = Date.now()) => Math.max(0, quand - a.debut - a.pauses.reduce((n, [x, y]) => n + (y ?? quand) - x, 0)) / 1000;
export function pauser(a, quand = Date.now()) { if (!enPause(a)) a.pauses.push([quand, null]); }
export function continuer(a, quand = Date.now()) { if (!enPause(a)) return; a.pauses.at(-1)[1] = quand; a.coupe = true; }

const rond = (v, k) => Math.round(v * k) / k;
function poser(a, p, z, s, sorte) {
  a.pts.push([rond(p[0], 1e6), rond(p[1], 1e6), z == null ? null : Math.round(z), Math.round(s), sorte]); if (z == null) return;
  // Même seuil de 10 m que le dénivelé prévu : les deux se comparent.
  a.max = Math.max(a.max ?? -Infinity, Math.round(z)); if (sorte === REPRISE || a.ref == null) { a.ref = z; return; } const d = z - a.ref; if (Math.abs(d) >= 10) { if (d > 0) a.dplus += d; else a.dmoins -= d; a.ref = z; }
}
// Une mesure du téléphone. Rend vrai si elle fait avancer l'activité.
// `quand` peut dater : l'app endormie rattrape ses mesures au réveil. Celles prises pendant une pause ne comptent pas, même lues après. `baro` : altitude tenue par le baromètre, déjà régulière.
export function avancer(a, t, { p, precision = 0, alt = null, quand, baro = false }) {
  if (precision > FLOU || quand < a.debut || a.pauses.some(([x, y]) => quand >= x && (y == null || quand < y))) return false; const s = (quand - a.debut) / 1000, d = a.la, q = t ? placer(t, p, a.j, d?.j, d?.km) : { j: a.j, km: 0, ecart: Infinity, coord: [] }, sur = !horsTrace(q.ecart, precision);
  // L'altitude du téléphone peut se tromper de 30 m : sur la trace on lit celle du relief, et en dehors on garde l'écart constaté.
  if (sur && alt != null && q.coord[2] != null) a.cale = q.coord[2] - alt; let z = sur && q.coord[2] != null ? q.coord[2] : alt != null ? alt + (a.cale || 0) : null; if (a.libre && z != null && !baro) z = a.lisse = a.lisse == null || !d || a.coupe ? z : a.lisse + (z - a.lisse) * .4; // sans relief pour la tenir, l'altitude du téléphone tremble : on l'adoucit
  const la = { p, s, j: q.j, km: q.km, sur };
  if (!d || a.coupe) { a.coupe = false; poser(a, p, z, s, REPRISE); a.la = la; return true; }
  const m = distance(d.p, p), dt = s - d.s; if (dt <= 0 || m < Math.max(8, Math.min(25, precision * .6))) return false; // à l'arrêt, la position tremble
  const long = Math.abs(q.km - d.km) * 1000;
  // Le téléphone n'a rien mesuré un moment. Encore sur la même étape à une allure de marche : le chemin entre les deux est celui de la trace.
  if (dt > TROU && dt <= TROU_MAX && m > 100 && sur && d.sur && q.j === d.j && long >= m * .8 && long / dt <= 3.9) {
    const e = t.etapes[q.j], c = cumulDe(e), sens = q.km > d.km, [x, y] = sens ? [d.km * 1000, q.km * 1000] : [q.km * 1000, d.km * 1000], l = e.coords.map((v, k) => [v, c[k]]).filter(([, k]) => k > x + 5 && k < y - 5); if (!sens) l.reverse();
    for (const [v, k] of l) poser(a, v, v[2], d.s + dt * Math.abs(k - d.km * 1000) / long, ESTIME); poser(a, p, z, s, ESTIME); a.km += long / 1000; a.estime += long / 1000; if (long / dt > .25) a.mouvement += dt;
  } else if (m / dt > vitesseMax(a.type)) poser(a, p, z, s, REPRISE);
  else { poser(a, p, z, s, MESURE); a.km += m / 1000; if (dt > TROU && m > 100) a.estime += m / 1000; if (m / dt > (a.libre && LENT[a.type] || .25)) a.mouvement += dt; }
  if (baro) a.baro = (a.baro || 0) + 1; a.la = la; return true;
}
// Arrivé au bout de l'étape, après en avoir marché au moins la moitié.
export const auBout = (a, t) => !!a.la?.sur && a.la.j === a.j && t.etapes[a.j].km - a.la.km < .1 && a.km > t.etapes[a.j].km / 2;

// L'heure de fin. Une activité oubliée s'arrête à la dernière fois où l'on a bougé, pas au moment où l'on y repense.
export function finDe(a, quand = Date.now()) { const fin = enPause(a) ? a.pauses.at(-1)[0] : quand, dernier = a.la ? a.debut + a.la.s * 1000 : null; return dernier && fin - dernier > OUBLI * 1000 ? Math.max(dernier, ...a.pauses.map(([, y]) => y || 0)) : fin; }
// En salle, rien ne dit quand elle s'est vraiment arrêtée : la personne corrige la durée elle-même.
export const oubliee = (a, quand = Date.now()) => !a.salle && quand - Math.max(a.debut + (a.la?.s || 0) * 1000, ...a.pauses.map(([x, y]) => y || x)) > 12 * 36e5;
export function terminer(a, quand = Date.now(), duree = null) {
  if (a.salle) return seance(a.type, a.debut, Math.max(60, Math.round(duree ?? secondes(a, quand))));
  const fin = finDe(a, quand), pauses = a.pauses.filter(([x]) => x < fin).map(([x, y]) => [x, Math.min(y ?? fin, fin)]);
  return { id: a.debut, j: a.j, debut: a.debut, fin, duree: Math.round(secondes({ ...a, pauses }, fin)), mouvement: Math.round(Math.min(a.mouvement, secondes({ ...a, pauses }, fin))), km: rond(a.km, 100), dplus: Math.round(a.dplus), dmoins: Math.round(a.dmoins), max: a.max, estime: rond(a.estime, 100), ...(quand - fin > OUBLI * 1000 ? { recale: true } : {}), ...(a.baro >= a.pts.length * .9 && a.pts.length > 1 ? { baro: true } : {}), ...(a.libre ? { libre: true, type: a.type, ...(a.guide ? { guide: true } : {}), ...(a.groupe?.gens?.length > 1 ? { equipe: a.groupe.gens } : {}) } : { sorte: a.type }), pts: a.pts };
}
// Une séance sans GPS : un type, un début, une durée.
export const seance = (type, debut, duree) => ({ id: debut, j: 0, debut, fin: debut + duree * 1000, duree, mouvement: 0, km: 0, dplus: 0, dmoins: 0, max: null, estime: 0, libre: true, salle: true, type, pts: [] });
// Plusieurs activités le même jour (une coupure, un nouveau départ) font une seule journée.
export function journee(l, j = null) { const x = (l || []).filter(y => j == null || y.j === j); if (!x.length) return null; const s = k => x.reduce((n, y) => n + (y[k] || 0), 0), hauts = x.map(y => y.max).filter(Number.isFinite); return { km: s('km'), dplus: s('dplus'), dmoins: s('dmoins'), duree: s('duree'), mouvement: s('mouvement'), estime: s('estime'), max: hauts.length ? Math.max(...hauts) : null, debut: Math.min(...x.map(y => y.debut)) }; }

// La collection ne compte pas l'activité à part : ses points passent par le même carnet que « Me guider ». Un kilomètre de trace déjà noté n'est donc jamais ajouté deux fois.
export function verser(m, t, a) {
  const avant = m.dernier || null; m.dernier = null;
  for (const [lon, lat, , s, sorte] of a.pts.slice(a.verse || 0)) { if (sorte === REPRISE) m.dernier = null; const p = [lon, lat], q = placer(t, p, a.j, m.dernier?.j, m.dernier?.km); noterPas(m, t, { j: q.j, km: q.km, quand: a.debut + s * 1000, hors: horsTrace(q.ecart), p }); }
  a.verse = a.pts.length; if (avant && !(m.dernier?.t > avant.t)) m.dernier = avant;
}
// Les morceaux à dessiner sur la carte.
export function morceaux(a) { const l = []; for (const p of a.pts) { if (p[4] === REPRISE || !l.length) l.push([]); l.at(-1).push(p); } return l.filter(x => x.length > 1); }
// Le GPX ne contient que ce que le téléphone a mesuré : les parties estimées y laissent un trou.
export function gpxActivite(a, nom) {
  const l = []; let ouvert = false; for (const p of a.pts) { if (p[4] === ESTIME) { ouvert = false; continue; } if (p[4] === REPRISE || !ouvert) { l.push([]); ouvert = true; } l.at(-1).push(p); }
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="${NOM}" xmlns="http://www.topografix.com/GPX/1/1"><metadata><name>${xml(nom)}</name><time>${new Date(a.debut).toISOString()}</time></metadata>\n<trk><name>${xml(nom)}</name>${l.map(x => `<trkseg>${x.map(([lon, lat, z, s]) => `<trkpt lat="${lat.toFixed(6)}" lon="${lon.toFixed(6)}">${z == null ? '' : `<ele>${z}</ele>`}<time>${new Date(a.debut + s * 1000).toISOString()}</time></trkpt>`).join('')}</trkseg>`).join('')}</trk>\n</gpx>`;
}
export const temps = s => { const m = Math.round(s / 60); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`; };
export const chrono = s => { const n = Math.floor(s); return `${Math.floor(n / 3600)}:${String(Math.floor(n / 60) % 60).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`; };
