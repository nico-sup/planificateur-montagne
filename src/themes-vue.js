// Feuille « Thèmes » : on touche une vignette, toute l'app change derrière, tout de suite.
import { changer, reglage, THEMES } from './themes.js';
import { $, el, picto } from './ui.js';
export const choixThemes = () => {
  const { choix } = reglage(), bouton = (k, attrs, ...x) => el('button', { type: 'button', 'data-choix': k, 'aria-pressed': String(choix === k), onclick: () => changer({ choix: k }), ...attrs }, ...x);
  return el('div', { class: 'choix-themes' }, bouton('auto', { class: 'theme-auto' }, el('strong', {}, 'Comme mon téléphone'), el('small', {}, 'Clair le jour, sombre la nuit')),
    el('div', { class: 'themes' }, Object.entries(THEMES).map(([k, t]) => bouton(k, { class: 'theme', 'data-theme': k, 'data-mode': t.mode }, el('span', { class: 'vue-theme', 'aria-hidden': 'true' }, el('i', { class: 'montagne' }), el('i', { class: 'bouton-theme' })), el('span', { class: 'texte' }, el('strong', {}, t.nom), el('small', {}, t.resume))))));
};
function dessiner() {
  const d = $('themes'), y = d.scrollTop, actif = document.activeElement?.dataset?.choix;
  d.replaceChildren(el('div', { class: 'tete-titre' }, el('h2', { id: 't-themes' }, 'Thèmes'), el('button', { type: 'button', class: 'rond', 'aria-label': 'Fermer', onclick: () => d.close() }, picto('fermer'))), choixThemes(),
    ...(document.documentElement.dataset.mode === 'sombre' ? [el('label', { class: 'case' }, el('input', { type: 'checkbox', checked: !reglage().vraie, 'data-choix': 'carte', onchange: ev => changer({ vraie: !ev.target.checked }) }), 'Assombrir aussi le fond de carte')] : []),
    el('p', { class: 'note' }, 'Les alertes, les légendes et les couleurs de pente restent les mêmes partout.'));
  d.scrollTop = y; if (actif) d.querySelector(`[data-choix="${actif}"]`)?.focus();
}
export function couleurBarre() { document.querySelector('meta[name=theme-color]').content = getComputedStyle(document.body).getPropertyValue('--ciel1').trim() || '#33564a'; }
export function vetir() {
  couleurBarre(); if ($('themes').open) dessiner();
  // Les mêmes choix, posés dans l'écran d'entrée : seuls les états changent, le doigt reste où il est.
  for (const b of document.querySelectorAll('#feuille-porte [data-choix]')) b.setAttribute('aria-pressed', String(reglage().choix === b.dataset.choix));
}
export function ouvrirThemes() { dessiner(); $('themes').showModal(); }
document.addEventListener('theme', vetir); $('themes').addEventListener('click', ev => { if (ev.target === $('themes')) $('themes').close(); });
