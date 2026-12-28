// Nuits choisies : le refuge de chaque soir, imposé par la personne ou laissé à l'app.
import { ressemble, simple } from './envies.js';
import { distance } from './geo.js';
import { couchage, ouvertLe } from './toit.js';
export const NUITS_MAX = 20;
export const TOITS = { refuge: 'Refuge', cabane: 'Cabane', gite: 'Gîte', camping: 'Camping', bivouac: 'Tente', village: 'Village', point: 'Point sur la carte' };
const ALLONGE = 1.55; // à pied, en montagne, on marche environ une fois et demie la distance à vol d'oiseau
export function lireNuits(v) {
  try {
    const l = typeof v === 'string' ? JSON.parse(v || '[]') : v, vus = new Set(), bon = c => Array.isArray(c) && c.length === 2 && c.every(Number.isFinite) && Math.abs(c[0]) <= 180 && Math.abs(c[1]) <= 85;
    return (Array.isArray(l) ? l : []).map(x => x && { n: Math.round(Number(x.n)), nom: String(x.nom || '').trim().slice(0, 80), coord: bon(x.coord) ? x.coord.map(q => +q.toFixed(5)) : null, type: TOITS[x.type] ? x.type : 'refuge', ...(Number(x.alt) > 0 ? { alt: Math.round(x.alt) } : {}) })
      .filter(x => x && x.n >= 1 && x.n <= NUITS_MAX && x.nom && !vus.has(x.n) && vus.add(x.n)).sort((a, b) => a.n - b.n);
  } catch { return []; }
}
export const ecrireNuits = l => { const x = lireNuits(l); return x.length ? JSON.stringify(x) : ''; };
// Pose un hébergement sur une nuit. Deux soirs de suite au même endroit : c'est une journée sur place, réglée depuis la fiche.
export function poserNuit(l, n, lieu) {
  const meme = x => x.coord && lieu.coord && distance(x.coord, lieu.coord) < 120;
  if (l.some(x => Math.abs(x.n - n) === 1 && meme(x))) return { liste: l, refus: `Tu dors déjà à « ${lieu.nom} » la veille ou le lendemain. Pour y rester deux nuits, ajoute une nuit depuis la fiche du séjour.` };
  return { liste: lireNuits([...l.filter(x => x.n !== n), { n, nom: lieu.nom, coord: lieu.coord, type: TOITS[lieu.type] ? lieu.type : 'point', alt: lieu.alt }]), refus: null };
}
// Pourquoi l'app n'aurait pas pris cet endroit d'elle-même. Rien à dire : null.
export function reserveSur(l, { personnes = 1, date = '', n = 1, hiver = false }) {
  if (l.type === 'bivouac') return l.regle?.etat === 'interdit' ? `« ${l.nom} » : ${l.regle.texte}` : null;
  if (l.type === 'camping' && l.sansTente) return `« ${l.nom} » n’accepte pas les tentes d’après la carte`;
  if (l.type === 'point' || l.type === 'village') return `« ${l.nom} » : aucun hébergement vérifié ici. Assure-toi de pouvoir y dormir avant de partir`;
  const jour = date && new Date(Date.parse(`${date}T12:00:00Z`) + (n - 1) * 864e5).toISOString().slice(0, 10);
  if (date && !l.hiver && ouvertLe(l.ouverture, jour) === false) return `« ${l.nom} » est indiqué fermé à cette date. Appelle avant de partir, ou change la nuit ${n}`;
  if (!couchage(l, personnes)) return l.places && l.places < personnes ? `« ${l.nom} » : ${l.places} place${l.places > 1 ? 's' : ''} pour ${personnes} personnes` : `« ${l.nom} » n’est pas un abri sûr pour la nuit d’après la carte : fermé, en ruine, ouvert au vent ou sans couchage`;
  if (l.type === 'cabane' && l.doute) return `« ${l.nom} » : cabane peut-être fermée ou réservée au berger. Vérifie avant de compter dessus`;
  if (hiver && !l.hiver && l.type !== 'cabane') return `« ${l.nom} » : ouverture d’hiver non connue. Appelle avant de partir`;
  return null;
}
// Relie chaque nuit choisie au bon hébergement de la carte chargée. Un endroit que la carte ne connaît pas est ajouté là où il est.
export function situerNuits(zone, c) {
  const nuits = new Map(), r = zone.reseau;
  for (const x of lireNuits(c.nuits)) {
    if (x.n > c.jours - 1) continue;
    if (!x.coord) { // un simple nom, écrit dans la description : on le cherche sur la carte chargée
      const [l] = zone.lieux.filter(l => TOITS[l.type] && l.type !== 'village' && (!r || r.noeudDe.has(l.id))).map(l => [l, ressemble(x.nom, l.nom)]).filter(([, f]) => f >= 1).sort((a, b) => b[1] - a[1] || distance(a[0].coord, zone.depart?.coord || a[0].coord) - distance(b[0].coord, zone.depart?.coord || b[0].coord)).map(([l]) => l);
      if (!l) throw new Error(`Nuit ${x.n} : « ${x.nom} » est introuvable dans ce secteur. Choisis le refuge dans la liste ou sur la carte.`); nuits.set(x.n, l); continue;
    }
    // Sous tente, l'emplacement près du refuge a déjà sa règle. Un point libre reçoit la sienne.
    const pres = c.mode === 'tente' && x.type === 'bivouac' && zone.tentes?.filter(t => distance(t.coord, x.coord) < 350).sort((a, b) => distance(a.coord, x.coord) - distance(b.coord, x.coord))[0]; if (pres && (!r || r.noeudDe.has(pres.id))) { nuits.set(x.n, pres); continue; }
    const libre = c.mode === 'tente' && (x.type === 'point' || x.type === 'bivouac') ? zone.reglesLibres?.find(q => distance(q.coord, x.coord) < 5) : null;
    const cout = l => { const d = distance(l.coord, x.coord), f = simple(l.nom) === simple(x.nom) ? 3 : ressemble(x.nom, l.nom); return d > (f >= 2 ? 1500 : 350) ? Infinity : d - (f === 3 ? 2000 : f * 300) + (l.type === x.type ? 0 : 150); };
    const l = zone.lieux.filter(l => TOITS[l.type] && (l.type !== 'village' || x.type === 'village') && x.type !== 'point' && x.type !== 'bivouac').map(l => [l, cout(l)]).filter(([, k]) => k < Infinity).sort((a, b) => a[1] - b[1]).map(([l]) => l).find(l => !r || r.noeudDe.has(l.id));
    if (l) { nuits.set(x.n, l); continue; }
    const id = `N${x.coord.join('_')}${libre ? '_t' : ''}`, la = zone.lieux.find(q => q.id === id) || { id, ...(libre ? { regle: libre.regle, hote: 'libre' } : {}), type: libre ? 'bivouac' : TOITS[x.type] ? x.type : 'point', nom: x.nom, coord: x.coord, alt: x.alt ?? (zone.relief ? Math.round(zone.relief.alt(...x.coord)) || null : null), places: null };
    if (r && !r.noeudDe.has(id) && !r.brancher(la, zone)) throw new Error(`Nuit ${x.n} : aucun sentier de la carte ne passe à moins de 600 m de « ${x.nom} ». Choisis un autre endroit.`);
    if (!zone.lieux.includes(la)) zone.lieux.push(la); if (libre) la.regle = libre.regle; nuits.set(x.n, la);
  }
  return nuits;
}
// Hébergements possibles pour la nuit n, du plus logique au moins logique selon les km voulus par jour et les jours qui restent.
// `reperes` : départ (0), nuits déjà choisies, arrivée (nombre de jours). Tout est estimé à vol d'oiseau, et dit comme tel.
export function proposer(lieux, n, { jours, kmMin, kmMax, reperes, boucle }) {
  const avant = [...reperes].filter(x => x.n < n).sort((a, b) => b.n - a.n)[0] || null, apres = [...reperes].filter(x => x.n > n).sort((a, b) => a.n - b.n)[0] || (boucle && reperes.find(x => x.n === 0) ? { ...reperes.find(x => x.n === 0), n: jours } : null), milieu = (kmMin + kmMax) / 2;
  const parJour = (x, l) => (x ? distance(x.coord, l.coord) / 1000 * ALLONGE / Math.abs(x.n - n) : null), hors = v => (v == null ? 0 : v > kmMax ? (v - kmMax) / kmMax * 2 : v < kmMin && Math.abs(v) >= 0 ? (kmMin - v) / Math.max(4, kmMin) * .8 : Math.abs(v - milieu) / Math.max(4, kmMax) * .2);
  return lieux.filter(l => !reperes.some(x => x.n > 0 && Math.abs(x.n - n) === 1 && distance(x.coord, l.coord) < 120)).map(l => {
    const a = parJour(avant, l), b = parJour(apres, l), k = hors(a) + (apres && apres.n - n > 1 && b < kmMin ? 0 : hors(b)) + (l.type === 'refuge' ? 0 : .25) + (l.reserve ? .8 : 0);
    return { ...l, avant: a, apres: b, k, bien: (a == null || (a <= kmMax * 1.15 && a >= kmMin * .6)) && (b == null || b <= kmMax * 1.15) };
  }).sort((x, y) => y.bien - x.bien || x.k - y.k);
}
