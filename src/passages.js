// Points de passage choisis sur la carte : l'itinéraire doit passer par chacun d'eux.
import { distance } from './geo.js';
import { aPeuPres } from './apeupres.js';
export const PASSAGES_MAX = 5, PASSAGE_LOIN = 45; // km à vol d'oiseau du départ
export const LIBELLES = { col: 'Col', sommet: 'Sommet', lac: 'Lac', refuge: 'Refuge', cabane: 'Cabane', gite: 'Gîte', camping: 'Camping', bivouac: 'Tente', cascade: 'Cascade', 'point de vue': 'Point de vue', village: 'Village', gare: 'Gare', plateau: 'Plateau', lieu: 'Lieu', point: 'Point sur la carte' };
export function lirePassages(v) {
  try {
    const l = typeof v === 'string' ? JSON.parse(v || '[]') : v;
    return (Array.isArray(l) ? l : []).filter(p => p && Array.isArray(p.coord) && p.coord.length === 2 && p.coord.every(Number.isFinite) && Math.abs(p.coord[0]) <= 180 && Math.abs(p.coord[1]) <= 85).slice(0, PASSAGES_MAX).map(p => ({ nom: String(p.nom || 'Point').slice(0, 80), coord: p.coord.map(x => +x.toFixed(5)), type: LIBELLES[p.type] ? p.type : 'lieu' }));
  } catch { return []; }
}
export const ecrirePassages = l => (l.length ? JSON.stringify(lirePassages(l)) : '');
// Ajoute un point à la liste. Renvoie une erreur à dire telle quelle plutôt qu'un ajout muet.
export function ajouter(l, p) {
  if (l.some(x => distance(x.coord, p.coord) < 60)) return { liste: l, refus: `« ${p.nom} » est déjà dans tes points de passage` };
  if (l.length >= PASSAGES_MAX) return { liste: l, refus: `${PASSAGES_MAX} points de passage au plus : retire-en un d’abord` };
  let nom = p.nom; for (let n = 2; l.some(x => x.nom === nom); n++) nom = `${p.nom} (${n})`;
  return { liste: [...l, { nom, coord: p.coord.map(x => +x.toFixed(5)), type: p.type || 'point' }], refus: null };
}
// Pour le moteur : des lieux exacts, à ne confondre avec aucun homonyme.
export const enEnvies = l => l.map(p => ({ nom: p.nom, nuit: false, impose: true, points: [{ ...p, force: 3 }] }));
// Lieux du secteur déjà chargé dont le nom commence comme le texte tapé, à une faute de frappe près : réponse immédiate, même sans réseau.
export function trouverDans(zone, texte, centre) {
  if (!zone) return [];
  return [...zone.lieux.filter(x => x.type !== 'parking'), ...(zone.spots || []).filter(x => x.type !== 'eau')].map(l => ({ l, r: l.nom ? aPeuPres(texte, l.nom) : 0 })).filter(x => x.r).map(x => ({ ...x, d: distance(x.l.coord, centre) / 1000 })).sort((a, b) => b.r - a.r || a.d - b.d).slice(0, 6).map(({ l, d }) => ({ nom: l.nom, type: LIBELLES[l.type] ? l.type : 'lieu', coord: l.coord, detail: `${LIBELLES[l.type] || 'Lieu'}${l.alt ? `, ${Math.round(l.alt).toLocaleString('fr-FR')} m` : ''}, à ${d < 10 ? d.toFixed(1).replace('.', ',') : Math.round(d)} km du départ` }));
}
// Le lieu connu le plus proche d'un point touché, s'il est vraiment dessous.
export function lieuTouche(coord, zone, m = 180) {
  let mieux = null; for (const l of zone ? [...zone.lieux.filter(x => x.type !== 'parking'), ...(zone.spots || []).filter(x => x.type !== 'eau')] : []) { if (!l.nom) continue; const d = distance(l.coord, coord); if (d < m && (!mieux || d < mieux.d)) mieux = { l, d }; }
  return mieux ? { nom: mieux.l.nom, coord: mieux.l.coord, type: LIBELLES[mieux.l.type] ? mieux.l.type : 'lieu' } : null;
}
