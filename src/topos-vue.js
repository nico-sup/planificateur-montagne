// Le topo Camptocamp d'une étape, avec ce que demande la licence CC BY-SA : titre, auteurs, lien, licence, et la mention que le texte a été adapté.
import { comparerCotes, LICENCE, liensTopo, toposEtape } from './topos.js';
import { LU } from './topos-camptocamp.js';
import { NOM } from './nom.js';
import { el, picto, web } from './ui.js';
const jour = d => new Date(`${d}T12:00:00Z`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
function credit(t, u) {
  return el('div', { class: 'credit-topo' },
    el('p', {}, 'D’après «\u00a0', web(u.fiche, t.original), '\u00a0», par les contributeurs de ', web('https://www.camptocamp.org/', 'Camptocamp.org'), ', sous licence ', web(LICENCE, 'CC BY-SA 3.0'), `. Fiche modifiée le ${jour(t.maj)}, lue le ${jour(LU)}. Texte résumé et réécrit par ${NOM}, partagé sous la même licence. Ni Camptocamp ni les auteurs n’ont validé ce résumé.`),
    el('details', { class: 'auteurs-topo' }, el('summary', {}, `Les ${t.auteurs.length} auteurs`), el('p', {}, t.auteurs.join(', '), '. ', web(u.versions, 'Toutes les versions'))));
}
export function carteTopo({ t, lien }) {
  const u = liensTopo(t), c = comparerCotes(t);
  return el('details', { class: 'topo', open: lien === 'sur' },
    el('summary', {}, picto('sommets', 20), el('span', {}, t.titre), el('span', { class: 'ou-topo' }, lien === 'sur' ? 'Sur ton chemin' : 'Tout près')),
    lien === 'pres' ? el('p', { class: 'note' }, t.type === 'alpi' ? 'Cette course ne fait pas partie de ton étape. Elle demande de savoir évoluer sur glacier, ou un guide.' : 'Cette via ferrata ne fait pas partie de ton étape.') : null,
    c ? el('p', { class: c.accord === false ? 'alerte' : null }, c.texte) : null,
    el('dl', { class: 'detail faits-topo' }, [['Cotations', t.cotations], ...t.faits, ...(t.materiel ? [['Matériel', t.materiel]] : [])].map(([a, b]) => el('div', { class: b.length > 24 ? 'large' : null }, el('dt', {}, a), el('dd', {}, b)))),
    ...t.resume.map(x => el('p', {}, x)), t.prudence ? el('p', { class: 'alerte douce' }, t.prudence) : null,
    el('p', { class: 'note' }, 'Écrit par des bénévoles, sans garantie. Vérifie l’état du parcours avant de partir.'),
    el('div', { class: 'rang' }, web(u.fiche, 'Lire le topo complet', 'second'), web(u.corriger, 'Corriger sur Camptocamp', 'second')), credit(t, u));
}
export const toposJour = e => { const l = toposEtape(e); return l.length ? el('div', { class: 'topos' }, l.map(carteTopo)) : null; };
