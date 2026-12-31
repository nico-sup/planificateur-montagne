// « Sortir quelques heures » : les sorties d'un jour, en courant ou à pied, autour d'un lieu. Dessiner son parcours est un autre choix de « Créer ».
import { allureSortie, CLE } from './classiques-vue.js';
import { $, ecrire, el, picto } from './ui.js';
export function ecranEntrainement({ chercher, sorties, enregistrees, pres }) {
  const champ = el('input', { id: 'lieu-sorties', autocomplete: 'off', autocapitalize: 'words', spellcheck: 'false', enterkeyhint: 'search', placeholder: 'Un village, un sommet, un lac', role: 'combobox', 'aria-expanded': 'false', 'aria-controls': 'suggestions-sorties', 'aria-autocomplete': 'list' }), liste = el('ul', { id: 'suggestions-sorties', class: 'suggestions', role: 'listbox', 'aria-label': 'Lieux proposés', hidden: true });
  const allure = el('div', { class: 'segments boutons modes', role: 'group', 'aria-label': 'Course ou marche' }, [['trail', 'Course à pied'], ['rando', 'Rando']].map(([k, t]) => el('button', { type: 'button', 'data-k': k, onclick: () => { ecrire(localStorage, CLE, k); maj(); } }, t))), mienne = el('button', { type: 'button', class: 'second', id: 'mes-sorties', hidden: true, onclick: enregistrees }, picto('garder', 20), el('span', {}));
  $('vue-entrainement').append(el('header', { class: 'titre' }, el('h1', {}, 'Une sortie de quelques heures'), el('p', { class: 'note' }, 'Des circuits balisés et des boucles, autour du lieu de ton choix.')), allure,
    el('div', { class: 'pile' }, el('div', { class: 'champ' }, el('label', { for: 'lieu-sorties' }, 'Autour de quel lieu ?'), el('div', { class: 'recherche' }, champ, liste)), pres ? el('button', { type: 'button', class: 'second', id: 'sorties-pres', onclick: pres }, picto('position', 20), el('span', {}, 'Près de moi')) : null), mienne);
  chercher(champ, liste, x => { champ.value = ''; champ.blur(); sorties(x); });
  const maj = (enRoute = maj.route, n = maj.n) => { maj.route = enRoute; maj.n = n; for (const b of allure.children) b.setAttribute('aria-pressed', String(b.dataset.k === allureSortie())); $('ouvrir-tracer').querySelector('strong').textContent = enRoute ? 'Reprendre mon dessin' : 'Dessiner mon parcours'; mienne.hidden = !n; mienne.lastChild.textContent = `Mes sorties enregistrées : ${n}`; };
  return { maj };
}
