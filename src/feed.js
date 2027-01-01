// Une activité publiée dans le feed : ce qui part, et ce qu'on accepte de lire. Calculs purs.
// Part : nom, mot, tags, type, distance, montée, durée, moment de la journée, tracé coupé, relief de ce qui reste du tracé, photos. Jamais : l'heure exacte du départ, la vitesse, la ville, ni une position en direct.
import { distance } from './geo.js';
import { grossier } from './gros-mots.js';
import { coder, lireTrace, simplifier } from './groupe.js';
import { TYPES } from './libre.js';
import { cacherBouts, rondPour, souciTexte, tagsPropres } from './parcours.js';
export const MOT_MAX = 300, NOM_MAX = 80, PHOTOS_MAX = 3, PHOTO_MAX = 260000, PAR_PAGE = 10, CIELS = ['matin', 'jour', 'soir', 'nuit'];
export const typeConnu = k => (TYPES[k] ? k : k === 'balade' ? 'rando' : 'autre');
export const ciel = quand => { const h = new Date(quand).getHours(); return h < 5 || h >= 21 ? 'nuit' : h < 10 ? 'matin' : h < 17 ? 'jour' : 'soir'; };
// Une courbe de 48 points. Ce qui est caché du tracé l'est aussi du relief : une altitude suffit parfois à reconnaître une maison.
export function reliefDe(lignes, ronds, m, hasard) {
  const p = lignes.flat(); if (p.length < 2) return ''; const l = m ? [rondPour(p[0], ronds, m, hasard), rondPour(p.at(-1), ronds, m, hasard)] : [];
  const vus = p.filter(q => Number.isFinite(q[2]) && !l.some(r => distance(r.c, q) < r.r)); if (vus.length < 8) return ''; const d = [0]; for (let i = 1; i < vus.length; i++) d.push(d[i - 1] + distance(vus[i - 1], vus[i])); if (!(d.at(-1) > 0)) return '';
  const out = []; let i = 0; for (let k = 0; k < 48; k++) { const x = d.at(-1) * k / 47; while (i < d.length - 2 && d[i + 1] < x) i++; const e = d[i + 1] - d[i] || 1, f = Math.max(0, Math.min(1, (x - d[i]) / e)); out.push(Math.round(vus[i][2] + (vus[i + 1][2] - vus[i][2]) * f)); } return out.join(' ');
}
// `x` : { nom, type, km, dplus, duree, debut, lignes }. `choix` : { nom, texte, tags, distance, photos, muet }.
export function enPost(x, choix, ronds, hasard) {
  const nom = String(choix.nom || x.nom || '').trim().slice(0, NOM_MAX), texte = String(choix.texte || '').trim().slice(0, MOT_MAX), s = souciTexte(`${nom}\n${texte}`); if (!nom) return { souci: 'Donne un nom à l’activité.' }; if (s) return { souci: s };
  const m = choix.distance ?? 200, vues = x.lignes.length ? cacherBouts(x.lignes, ronds, m, hasard) : []; let trace = ''; for (const t of [8, 15, 30, 60, 120, 250]) { trace = vues.map(l => coder(simplifier(l, t))).join(' '); if (trace.length <= 12000) break; } if (trace.length > 12000) trace = '';
  return { post: { type: typeConnu(x.type), nom, texte, tags: tagsPropres(choix.tags), km: Math.max(0, Math.min(2000, Math.round((x.km || 0) * 10) / 10)), dplus: x.dplus == null ? null : Math.max(0, Math.round(x.dplus / 10) * 10), duree: Math.max(0, Math.round((x.duree || 0) / 60) * 60), ciel: ciel(x.debut), trace, relief: trace ? reliefDe(x.lignes, ronds, m, hasard) : '', cache: m, photos: choix.photos || [], muet: !!choix.muet } };
}
// Écrit par quelqu'un d'autre : une publication bancale est ignorée.
const borne = (x, a, b) => Number.isFinite(x) && x >= a && x <= b;
export function lirePost(uid, id, d) {
  try {
    if (typeof d?.nom !== 'string' || !d.nom || !borne(d.le, 1, 9e15) || !borne(d.km, 0, 2000) || !(d.dplus === null || borne(d.dplus, 0, 2e5)) || !borne(d.duree, 0, 6e6) || String(d.trace).length > 12000) return null;
    const lignes = lireTrace(String(d.trace || '')).filter(l => l.length > 1 && l.every(p => borne(p[0], -180, 180) && borne(p[1], -90, 90))), relief = String(d.relief || '').split(' ').filter(Boolean).map(Number);
    return { uid, id, type: typeConnu(d.type), nom: d.nom.slice(0, NOM_MAX), texte: String(d.texte || '').slice(0, MOT_MAX), tags: tagsPropres(d.tags), km: d.km, dplus: d.dplus, duree: d.duree, ciel: CIELS.includes(d.ciel) ? d.ciel : 'jour', lignes, relief: relief.length > 7 && relief.every(z => borne(z, -500, 9000)) ? relief : [], cache: d.cache, photos: (Array.isArray(d.photos) ? d.photos : []).filter(f => /^[a-z0-9]{8}$/.test(f)).slice(0, PHOTOS_MAX), muet: !!d.muet, nbB: Math.max(0, d.nbB | 0), nbC: Math.max(0, d.nbC | 0), le: d.le };
  } catch { return null; }
}
export const VULGAIRE = 'Message non envoyé, à cause de vulgarité ou de méchanceté. Il a été supprimé.';
export const souciCommentaire = t => (!t.trim() ? 'Écris ton commentaire.' : grossier(t) ? VULGAIRE : souciTexte(t));
// ---- L'heure, et ce que les amis font ensemble ----
const MOMENTS = [[5, 'Cette nuit'], [12, 'Ce matin'], [18, 'Cet après-midi'], [24, 'Ce soir']];
// Précis aujourd'hui, puis le jour.
export function moment(q, ici = Date.now()) {
  const d = new Date(q), a = new Date(ici), rang = x => Math.round(Date.UTC(x.getFullYear(), x.getMonth(), x.getDate()) / 864e5), n = rang(a) - rang(d);
  return n <= 0 ? MOMENTS.find(([h]) => d.getHours() < h)[1] : n === 1 ? 'Hier' : d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
}
// La montée de tous, additionnée sur sept jours : aucun classement entre eux.
const REPERES = [['la tour Eiffel', 330], ['le Burj Khalifa', 828], ['le puy de Dôme', 1465], ['le mont Ventoux', 1909], ['le pic du Midi', 2877], ['le mont Blanc', 4806], ['le Kilimandjaro', 5895], ['l’Everest', 8849]];
export function cordee(l, ici = Date.now()) { const x = l.filter(p => p.dplus && ici - p.le < 7 * 864e5), m = x.reduce((n, p) => n + p.dplus, 0); return { m, passe: REPERES.filter(([, h]) => h <= m).at(-1), suite: REPERES.find(([, h]) => h > m), gens: new Set(x.map(p => p.uid)).size }; }
