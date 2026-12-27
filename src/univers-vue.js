// Feuille « Univers » : on touche une vignette, toute l'app change derrière, tout de suite.
import { changer, MODES, reglage, teinte, UNIVERS } from './univers.js';
import { $, el, picto, svg } from './ui.js';
const DESSINS = {
  classique: () => [svg('circle', { cx: 118, cy: 26, r: 11, fill: 'var(--astre)' })],
  sorciers: () => [svg('circle', { cx: 122, cy: 24, r: 11, fill: 'var(--astre)' }), svg('path', { d: 'M62 70V34l6-13 6 13v36zM78 70V44l5-10 5 10v26zM48 70V48l5-10 5 10v22z', fill: 'var(--mur)' }), svg('path', { d: 'M66.5 44h3v5h-3zM81.5 52h3v4h-3zM51.5 54h3v4h-3z', fill: '#ffd257' })],
  quete: () => [svg('circle', { cx: 120, cy: 26, r: 11, fill: 'none', stroke: '#e9a92b', 'stroke-width': 4 })],
  armure: () => [svg('circle', { cx: 120, cy: 27, r: 14, fill: 'none', stroke: '#d9fbff', 'stroke-width': 1.5 }), svg('circle', { cx: 120, cy: 27, r: 9.5, fill: 'none', stroke: '#d9fbff', 'stroke-width': 4, 'stroke-dasharray': '4.5 1.5' }), svg('circle', { cx: 120, cy: 27, r: 3.5, fill: '#eafdff' })],
};
const vignette = u => svg('svg', { viewBox: '0 0 160 90', preserveAspectRatio: 'xMidYMax slice', 'aria-hidden': 'true' }, ...DESSINS[u](),
  svg('path', { d: 'M0 90V58l18-10 16 9 22-19 20 16 17-9 24 18 20-12 23 14v25z', fill: 'var(--m2)' }), svg('path', { d: 'M0 90V74l26-9 28 10 30-13 26 13 24-8 26 9v14z', fill: 'var(--m3)' }), ...(u === 'quete' ? [svg('path', { d: 'M0 90V66c30-9 58-3 84 24z', fill: 'var(--m4)' }), svg('circle', { cx: 34, cy: 76, r: 8, fill: '#3f7d3a', stroke: '#d9a441', 'stroke-width': 2 })] : [svg('path', { d: 'M0 90v-7l40-5 44 6 38-5 38 5v6z', fill: 'var(--m4)' })]));
export const choixModes = () => el('div', { class: 'segments boutons', role: 'group', 'aria-label': 'Clair ou sombre' }, Object.entries(MODES).map(([k, n]) => el('button', { type: 'button', 'data-choix': k, 'aria-pressed': String(reglage().mode === k), onclick: () => changer({ mode: k }) }, n)));
export const choixMondes = () => { const r = reglage(), mode = teinte(r.mode); return el('div', { class: 'mondes' }, Object.entries(UNIVERS).map(([k, u]) => el('button', { type: 'button', class: 'monde', 'data-univers': k, 'data-mode': mode, 'data-choix': k, 'aria-pressed': String(r.univers === k), onclick: () => changer({ univers: k }) }, el('span', { class: 'vue-monde' }, vignette(k)), el('span', { class: 'texte' }, el('strong', {}, u.nom), el('small', {}, u.resume))))); };
function dessiner() {
  const r = reglage(), mode = teinte(r.mode), d = $('univers'), y = d.scrollTop, clair = r.univers === 'classique' && mode === 'clair', actif = document.activeElement?.dataset?.choix;
  d.replaceChildren(el('div', { class: 'tete-titre' }, el('h2', { id: 't-univers' }, 'Univers'), el('button', { type: 'button', class: 'rond', 'aria-label': 'Fermer', onclick: () => d.close() }, picto('fermer'))),
    choixModes(), choixMondes(),
    ...(clair ? [] : [el('label', { class: 'case' }, el('input', { type: 'checkbox', checked: !r.vraie, 'data-choix': 'carte', onchange: ev => changer({ vraie: !ev.target.checked }) }), 'Teinter aussi le fond de carte')]),
    el('p', { class: 'note' }, 'Les alertes, les légendes et les couleurs de pente restent les mêmes partout.'));
  d.scrollTop = y; if (actif) d.querySelector(`[data-choix="${actif}"]`)?.focus();
}
// Les pictogrammes déjà à l'écran prennent le dessin de l'univers.
const mots = () => { const u = UNIVERS[reglage().univers]; $('titre-affiche').textContent = u.titre; $('sous-affiche').textContent = u.sous; $('titre-porte').textContent = u.titre; $('sous-porte').textContent = u.sous; if (!$('chercher').disabled) $('chercher').textContent = u.bouton; $('titre-attente').textContent = u.attente; $('nom-univers').textContent = u.nom === 'Classique' ? 'Univers' : u.nom; };
export function couleurBarre() { document.querySelector('meta[name=theme-color]').content = getComputedStyle(document.body).getPropertyValue('--ciel1').trim() || '#ff7a4d'; }
export function vetir() {
  mots(); couleurBarre(); for (const s of document.querySelectorAll('svg.picto[data-p]')) s.replaceWith(picto(s.dataset.p, +s.getAttribute('width'))); if ($('univers').open) dessiner();
  // Les mêmes choix, posés dans l'écran d'entrée : seuls les états changent, le doigt reste où il est.
  for (const b of document.querySelectorAll('#feuille-porte [data-choix]')) { const r = reglage(); b.setAttribute('aria-pressed', String([r.univers, r.mode].includes(b.dataset.choix))); if (b.dataset.mode) b.dataset.mode = teinte(r.mode); }
}
export function ouvrirUnivers() { dessiner(); $('univers').showModal(); }
document.addEventListener('univers', vetir); $('univers').addEventListener('click', ev => { if (ev.target === $('univers')) $('univers').close(); });
