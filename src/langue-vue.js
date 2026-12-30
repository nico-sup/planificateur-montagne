// Choix de la langue : demandé une seule fois, à la toute première ouverture, puis modifiable dans les réglages.
import { anglais, LANGUES, langueDuTelephone, langue, noterLangue, premiereFois } from './langue.js';
import { $, el, picto } from './ui.js';
const recharger = () => location.reload();
function feuille() { let d = $('langue'); if (!d) { d = el('dialog', { id: 'langue', class: 'feuille', 'aria-labelledby': 't-langue' }); document.body.append(d); d.addEventListener('click', ev => { if (ev.target === d && d.classList.contains('feuille')) d.close(); }); } return d; }
// Chaque langue s'écrit dans sa propre langue : ces mots ne sont jamais traduits.
const bouton = (l, attrs) => el('button', { type: 'button', 'data-langue': l, lang: l, translate: 'no', ...attrs }, LANGUES[l]);
export function ouvrirLangue() {
  const d = feuille(), ici = langue();
  d.replaceChildren(el('div', { class: 'tete-titre' }, el('h2', { id: 't-langue', translate: 'no' }, anglais() ? 'Language' : 'Langue'), el('button', { type: 'button', class: 'rond', 'aria-label': 'Fermer', onclick: () => d.close() }, picto('fermer'))),
    el('div', { class: 'langues' }, Object.keys(LANGUES).map(l => bouton(l, { 'aria-pressed': String(l === ici), onclick: () => { d.close(); if (l !== ici) { noterLangue(l); recharger(); } } }))),
    el('p', { class: 'note' }, 'L’app se recharge dans la langue choisie. Tes séjours restent.'));
  d.showModal();
}
// Rend la main quand la langue est choisie. En anglais, la page se recharge avec ses textes anglais.
export async function demanderLangue() {
  if (!premiereFois()) { document.documentElement.classList.remove('sans-langue'); return; }
  const d = feuille(), tel = langueDuTelephone(), ordre = tel === 'en' ? ['en', 'fr'] : ['fr', 'en'];
  await new Promise(ok => {
    d.className = 'premiere-langue'; d.addEventListener('cancel', ev => ev.preventDefault());
    const choisir = l => { noterLangue(l); if ((l === 'en') !== anglais()) return recharger(); d.close(); d.remove(); document.documentElement.classList.remove('sans-langue'); ok(); };
    d.replaceChildren(el('div', { class: 'carte-langue', translate: 'no' }, el('h2', { id: 't-langue' }, ordre.map(l => el('span', { lang: l }, l === 'fr' ? 'Choisis ta langue' : 'Choose your language'))),
      el('div', { class: 'langues' }, ordre.map((l, i) => bouton(l, { class: i ? 'second' : 'principal', onclick: () => choisir(l) }))),
      el('p', { class: 'note' }, ordre.map(l => el('span', { lang: l }, l === 'fr' ? 'Tu pourras changer dans les réglages.' : 'You can change this in the settings.')))));
    d.showModal();
  });
}
