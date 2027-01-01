// Changer de saison change les choix, pas la place qu'ils prennent : la hauteur de la liste la plus longue est gardée, dans toutes les langues et tailles de texte.
import { el } from './ui.js';
export function memePlace(e, listes, classe = '') {
  const boite = el('div', { class: 'meme-place' }); e.replaceWith(boite);
  boite.append(e, ...listes.map(l => el('div', { class: `${e.className} fantome ${classe}`, 'aria-hidden': 'true' }, l.map(([k, n]) => el('label', { class: k }, el('span', {}, n)))))); return boite;
}
