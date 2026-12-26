// Affichage des notes d'un refuge : trois barres, les raisons, et ce qu'on peut faire ensuite.
import { avis } from './refuges.js';
import { reserver } from './resa.js';
import { el, nb, web } from './ui.js';
export const virgule = v => v.toFixed(1).replace('.', ',').replace(',0', '');
const LIGNES = [['qualite', 'Qualité', n => (n.n == null ? 'Pas assez d’informations sur la carte pour noter le confort' : 'Confort connu')], ['cadre', 'Beauté du lieu', () => 'Cadre'], ['calme', 'Tranquillité', n => `Risque de monde ${n.risque}`]];
export function jauges(notes) {
  return el('dl', { class: 'jauges' }, LIGNES.map(([k, nom]) => { const v = notes[k].n; return el('div', {}, el('dt', {}, nom), el('dd', { class: v == null ? 'sans' : null }, v == null ? 'non noté' : [virgule(v), el('span', { class: 'cache' }, ' sur 10')]), el('i', { class: 'rail', 'aria-hidden': 'true' }, v == null ? null : el('b', { style: `width:${v * 10}%` }))); }));
}
export const raisons = notes => el('ul', { class: 'raisons' }, LIGNES.map(([k, , titre]) => (notes[k].pourquoi.length || notes[k].n == null ? el('li', {}, el('strong', {}, `${titre(notes[k])} : `), notes[k].pourquoi.join(', ') || 'rien de renseigné', '.') : null)));
export const pastilleNote = v => el('span', { class: 'note-ronde', role: 'img', 'aria-label': `Note ${virgule(v)} sur 10` }, virgule(v));
export function carteRefuge(l, rang, { props, contexte, dormir, voir, surCarte, active }) {
  const n = l.notes, r = reserver(l, contexte)[0], nuits = (l.dans || []).filter(i => props[i]);
  return el('div', { class: 'proposition refuge', id: `r${rang}`, 'aria-current': active ? 'true' : null }, el('div', { class: 'tete-refuge' }, pastilleNote(n.note), el('div', {}, el('h2', {}, l.nom), el('p', { class: 'note' }, [l.type === 'cabane' ? 'Cabane non gardée' : l.type === 'gite' ? 'Gîte' : null, l.alt && `${nb(l.alt)} m`, l.places && `${l.places} places`, l.loin != null && `à ${String(l.loin < 10 ? l.loin : Math.round(l.loin)).replace('.', ',')} km du départ à vol d’oiseau`].filter(Boolean).join(', ')))),
    jauges(n), raisons(n), n.qualite.maj ? el('p', { class: 'note' }, `Équipements vus sur refuges.info, fiche mise à jour en ${n.qualite.maj}.`) : null,
    !l.atteignable ? el('p', { class: 'alerte douce' }, 'Aucun chemin trouvé jusqu’ici dans ce secteur avec tes critères (niveau, câbles, glacier).') : nuits.length ? el('p', {}, `Tu y dors dans ${nuits.length > 1 ? `${nuits.length} propositions` : 'une proposition'} : `, nuits.slice(0, 3).flatMap((i, k) => [k ? ', ' : null, el('button', { type: 'button', class: 'lien', onclick: () => voir(i) }, props[i].nom)]), '.') : null,
    el('div', { class: 'rang pleins' }, l.atteignable ? el('button', { type: 'button', class: 'principal', onclick: () => dormir(l) }, 'Dormir ici') : null, r ? web(r.url, r.texte, 'second') || el('a', { href: r.url, class: 'second' }, r.texte) : null, el('button', { type: 'button', class: 'second', onclick: () => surCarte(rang) }, 'Sur la carte'), web(avis(l), 'Avis en ligne', 'second')));
}
// Dans une fiche : version courte, sous la nuit.
export const notesCourtes = l => (l.notes ? el('details', { class: 'notes-nuit' }, el('summary', {}, pastilleNote(l.notes.note), 'Notes de ce refuge'), jauges(l.notes), raisons(l.notes), web(avis(l), 'Lire les avis en ligne')) : null);
export const COMMENT = 'Beauté et tranquillité sont calculées d’après la carte : lacs, glaciers, vue, distance à la route, grands itinéraires, taille. La qualité résume les équipements connus, pas des avis de clients. Vérifie toujours l’ouverture et les places par téléphone.';
