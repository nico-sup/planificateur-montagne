// Toutes les activités, dans « Séjour » et dans « L'app choisit ». Celles de la saison se cochent, celles de l'autre saison y font passer, et celles que l'app ne sait pas proposer disent pourquoi.
import { ACTIVITES, activitesDe, SANS_SEJOUR } from './sac.js';
import { el, picto } from './ui.js';
const autre = s => (s === 'hiver' ? 'ete' : 'hiver'), ailleurs = s => activitesDe(autre(s)).filter(k => !activitesDe(s).includes(k));
export const listeActivites = s => [...activitesDe(s), ...ailleurs(s), ...Object.keys(SANS_SEJOUR)].map(k => [k, ACTIVITES[k]?.nom || SANS_SEJOUR[k][0]]);
// `passer(saison, k)` : changer de saison et cocher l'activité. `carte(k)` : voir ce que la carte connaît.
export function poserActivites(boite, avis, s, choisie, { passer, carte }) {
  if (boite.dataset.saison !== s) {
    boite.dataset.saison = s; avis.hidden = true;
    const plus = (k, nom, clic) => el('button', { type: 'button', class: 'ailleurs', 'data-ailleurs': k, onclick: clic }, nom);
    boite.replaceChildren(...activitesDe(s).map(k => el('label', {}, el('input', { type: 'radio', name: 'activite', value: k, checked: k === choisie, onchange: () => { avis.hidden = true; } }), el('span', {}, ACTIVITES[k].nom))),
      ...ailleurs(s).map(k => plus(k, ACTIVITES[k].nom, () => passer(autre(s), k))),
      ...Object.entries(SANS_SEJOUR).map(([k, [nom, dit]]) => plus(k, nom, () => { avis.replaceChildren(el('span', {}, dit), ...(k === 'skifond' ? [el('button', { type: 'button', class: 'second', onclick: () => carte(k) }, picto('carte', 20), el('span', {}, 'Voir sur la carte'))] : [])); avis.hidden = false; avis.scrollIntoView({ block: 'nearest' }); })));
  }
}
export const ditSaison = (s, k) => (s === 'hiver' ? `${ACTIVITES[k].nom} : séjour d’hiver` : `${ACTIVITES[k].nom} : séjour d’été`);
