// « Changer d'activité » : on s'est trompé de type au départ. Une feuille avec les mêmes choix que « Démarrer », et un appui suffit.
import { cadre } from './compte-vue.js';
import { TYPES } from './libre.js';
import { $, el, picto } from './ui.js';
// `permis` : les types proposés. `note` : ce qui ne suivra pas, s'il y a quelque chose.
export function demanderType(actuel, choisir, { permis = () => true, note = null } = {}) {
  const d = $('amis'); cadre(d, 'Changer d’activité', el('p', {}, 'Qu’est-ce que tu as fait ? Ta trace, ta distance et ton temps ne changent pas.'), note ? el('p', { class: 'avis' }, note) : null,
    el('div', { class: 'types-libre', role: 'group', 'aria-label': 'Quelle activité ?' }, Object.entries(TYPES).filter(([k]) => permis(k)).map(([k, [nom, p]]) => el('button', { type: 'button', 'data-type': k, 'aria-pressed': String(k === actuel), onclick: () => { d.close(); if (k !== actuel) choisir(k); } }, picto(p, 24), nom)))); if (!d.open) d.showModal();
}
export const boutonType = (onclick, id) => el('button', { type: 'button', class: 'lien', id, onclick }, 'Changer d’activité');
