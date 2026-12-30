// Le topo Camptocamp d'une étape, avec ce que demande la licence CC BY-SA : titre, auteurs, lien, licence, et la mention que le texte a été adapté.
import { comparerCotes, LICENCE, liensTopo, toposEtape } from './topos.js';
import { TOPOS_DANS_APP } from './topos-reglage.js';
import { natif } from './natif.js';
import { NOM } from './nom.js';
import { el, picto, web } from './ui.js';
// Sur le site, les résumés arrivent dans un fichier à part. Dans les apps, seulement le lien tant que le réglage le demande : ce fichier n'y est même pas.
const complet = !natif || TOPOS_DANS_APP; let textes = null;
const jour = d => new Date(`${d}T12:00:00Z`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
function credit(t, u, lu) {
  return el('div', { class: 'credit-topo' },
    el('p', {}, 'D’après «\u00a0', web(u.fiche, t.original), '\u00a0», par les contributeurs de ', web('https://www.camptocamp.org/', 'Camptocamp.org'), ', sous licence ', web(LICENCE, 'CC BY-SA 3.0'), `. Fiche modifiée le ${jour(t.maj)}, lue le ${jour(lu)}. Texte résumé et réécrit par ${NOM}, partagé sous la même licence. Ni Camptocamp ni les auteurs n’ont validé ce résumé.`),
    el('details', { class: 'auteurs-topo' }, el('summary', {}, `Les ${t.auteurs.length} auteurs`), el('p', {}, t.auteurs.join(', '), '. ', web(u.versions, 'Toutes les versions'))));
}
function carteTopo({ t: fiche, lien }, { TEXTES, LU: lu }) {
  const t = { ...fiche, ...TEXTES[fiche.id] }, u = liensTopo(t), c = comparerCotes(t);
  return el('details', { class: 'topo', open: lien === 'sur' },
    el('summary', {}, picto('sommets', 20), el('span', {}, t.titre), el('span', { class: 'ou-topo' }, lien === 'sur' ? 'Sur ton chemin' : 'Tout près')),
    lien === 'pres' ? el('p', { class: 'note' }, t.type === 'alpi' ? 'Cette course ne fait pas partie de ton étape. Elle demande de savoir évoluer sur glacier, ou un guide.' : 'Cette via ferrata ne fait pas partie de ton étape.') : null,
    c ? el('p', { class: c.accord === false ? 'alerte' : null }, c.texte) : null,
    el('dl', { class: 'detail faits-topo' }, [['Cotations', t.cotations], ...t.faits, ...(t.materiel ? [['Matériel', t.materiel]] : [])].map(([a, b]) => el('div', { class: b.length > 24 ? 'large' : null }, el('dt', {}, a), el('dd', {}, b)))),
    ...t.resume.map(x => el('p', {}, x)), t.prudence ? el('p', { class: 'alerte douce' }, t.prudence) : null,
    el('p', { class: 'note' }, 'Écrit par des bénévoles, sans garantie. Vérifie l’état du parcours avant de partir.'),
    el('div', { class: 'rang' }, web(u.fiche, 'Lire le topo complet', 'second'), web(u.corriger, 'Corriger sur Camptocamp', 'second')), credit(t, u, lu));
}
const lienTopo = ({ t, lien }) => el('div', { class: 'lien-topo' }, el('p', {}, el('strong', {}, t.titre), ` ${lien === 'sur' ? 'Sur ton chemin' : t.type === 'alpi' ? 'Course sur glacier tout près, hors de ton étape' : 'Tout près, hors de ton étape'}`), web(liensTopo(t).fiche, 'Voir le topo sur Camptocamp', 'second'));
export function toposJour(e) {
  const l = toposEtape(e); if (!l.length) return null; const boite = el('div', { class: 'topos' });
  const montrer = () => boite.replaceChildren(...l.map(x => (textes?.TEXTES[x.t.id] ? carteTopo(x, textes) : lienTopo(x)))); montrer();
  if (complet && !textes) import('./topos-textes.js').then(m => { textes = m; montrer(); }, () => { /* le lien reste */ });
  return boite;
}
