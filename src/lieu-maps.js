// Liens vers Google Maps : la fiche du lieu (photos, avis, téléphone) quand il a un nom, le point exact sinon, et les vues prises au sol. Aucune clé n'est nécessaire.
import { reponse } from './reserve.js';
import { banal } from './spots.js';
import { el, web } from './ui.js';
const NOMMES = ['refuge', 'cabane', 'gite', 'camping', 'col', 'sommet', 'lac', 'cascade', 'village', 'gare'], MAPS = 'https://www.google.com/maps';
const ici = c => `${c[1].toFixed(6)},${c[0].toFixed(6)}`, chercher = q => `${MAPS}/search/?api=1&query=${encodeURIComponent(q)}`, simple = s => s.trim().toLowerCase();
export const pointMaps = c => chercher(ici(c));
// Vue à 360° la plus proche. Google ne dit pas sans clé payante s'il y en a une : l'écran est noir quand il n'a rien, et Maps dans Safari sur iPhone dit « Aucun résultat » même pour certaines vues prises par des randonneurs, visibles sur ordinateur.
export const vueGoogle = c => `${MAPS}/@?api=1&map_action=pano&viewpoint=${ici(c)}`;
export const aFiche = p => NOMMES.includes(p.type) && !!p.nom && !banal({ nom: p.nom.replace(/\s*\([^)]*\)$/, '') });
// Le nom seul mène parfois à un homonyme : « Col du Bonhomme » ouvre celui des Vosges depuis le Beaufortain. La commune lève presque toujours le doute.
// Sans elle, un refuge se trouve encore avec ses coordonnées. Pour les autres lieux, le point exact vaut mieux qu'un autre lieu du même nom.
export function ficheMaps(p, commune = null) {
  const nom = p.nom.split(' / ')[0].trim(); if (commune) return chercher(simple(commune) === simple(nom) ? nom : `${nom}, ${commune}`);
  return ['refuge', 'cabane', 'gite', 'camping'].includes(p.type) ? chercher(`${nom} ${ici(p.coord)}`) : pointMaps(p.coord);
}
const communes = new Map();
export function communeDe(c) {
  const cle = c.slice(0, 2).map(v => v.toFixed(4)).join(); if (communes.has(cle)) return communes.get(cle);
  const lire = async (u, v) => { const r = await reponse(u, { jours: 180, delai: 8000, bonne: j => !!v(j) }); if (!r.ok) throw new Error('Commune indisponible'); return v(r.j) || null; }, o = c[0].toFixed(5), a = c[1].toFixed(5);
  // Un seul appel par lieu touché, gardé ensuite. Photon refuse vite les demandes rapprochées : il ne sert que de secours.
  const x = lire(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=10&accept-language=fr&lat=${a}&lon=${o}`, j => { const y = j.address || {}; return y.city || y.town || y.village || y.municipality; }).catch(() => lire(`https://photon.komoot.io/reverse?lon=${o}&lat=${a}&lang=fr&limit=1`, j => j.features?.[0]?.properties?.city)).catch(() => { communes.delete(cle); return null; }); communes.set(cle, x); return x;
}
// Les deux liens sont là tout de suite ; celui de la fiche se précise dès que la commune est connue.
export function liensLieu(p, classe) {
  const exact = web(pointMaps(p.coord), aFiche(p) ? 'Point exact dans Maps' : 'Ouvrir dans Maps', classe); if (!aFiche(p)) return [exact];
  const fiche = web(ficheMaps(p), 'Fiche Maps : photos, avis', classe); communeDe(p.coord).then(v => { if (v) fiche.href = ficheMaps(p, v); }); return [fiche, exact];
}
export const liensPassage = c => el('div', { class: 'liens-passage' }, web(pointMaps(c), 'Voir dans Maps', 'second'), web(vueGoogle(c), 'Vue Google', 'second'));
