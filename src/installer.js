// Mettre l'app sur l'écran d'accueil : en un geste quand le téléphone le permet, sinon pas à pas.
import { $, dire, el, picto } from './ui.js';
import { NOM } from './nom.js';
import { natif } from './natif.js';
const ua = navigator.userAgent, ipad = /Macintosh/.test(ua) && navigator.maxTouchPoints > 1, android = /Android/.test(ua);
export const ios = /iPhone|iPad|iPod/.test(ua) || ipad;
// Fenêtre intégrée à une autre app (Instagram, messagerie…) : l'ajout n'y est pas possible.
const integre = (ios && !/Safari\//.test(ua)) || /FBAN|FBAV|Instagram|Snapchat|Line\/|; wv\)/.test(ua);
export const installee = () => natif || navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const memoire = () => (ios ? el('div', { class: 'avis', style: 'max-width:none' }, el('strong', {}, 'À savoir'), el('p', {}, 'L’icône ouvre une app avec sa propre mémoire : tes séjours enregistrés ici n’y seront pas. Fais tes prochaines recherches depuis l’icône.')) : null);
const pas = (icone, ...texte) => el('li', {}, el('span', { class: 'icone' }, typeof icone === 'string' ? picto(icone) : icone), el('span', {}, ...texte)), b = t => el('strong', {}, t);
function etapes() {
  if (integre) return [pas('partager', 'Ouvre d’abord cette page dans ', b(ios ? 'Safari' : 'Chrome'), ' : le lien est copié avec le bouton ci-dessous.'), pas('ajouter', 'Puis touche de nouveau ', b('Écran d’accueil'), '.')];
  if (ios) return [pas('partager', 'Touche ', b('Partager'), ', le carré avec une flèche vers le haut. Si tu ne le vois pas, touche d’abord les trois points ', b('•••'), '.'), pas('ajouter', 'Descends dans la liste et choisis ', b('Sur l’écran d’accueil'), '.'), pas('fiable', 'Touche ', b('Ajouter'), '. Si on te propose de l’ouvrir en app web, laisse l’option activée.')];
  if (android) return [pas('points', 'Ouvre le menu du navigateur, ', b('les trois points'), '.'), pas('ajouter', 'Choisis ', b('Installer l’application'), ' ou ', b('Ajouter à l’écran d’accueil'), '.'), pas('fiable', 'Confirme : l’icône apparaît avec tes autres apps.')];
  return [pas('ajouter', 'Dans Chrome ou Edge : touche l’icône d’installation, à droite de la barre d’adresse.'), pas('partager', 'Dans Safari sur Mac : menu ', b('Fichier'), ', puis ', b('Ajouter au Dock'), '.')];
}
export async function installer() {
  const i = globalThis.invitation;
  if (i) { globalThis.invitation = null; i.prompt(); const r = await i.userChoice.catch(() => null); if (r?.outcome === 'accepted') return; }
  const d = $('installer'), lien = location.href.split('#')[0];
  d.replaceChildren(el('div', { class: 'tete-titre' }, el('h2', { id: 't-installer' }, `${NOM} sur ton écran d’accueil`), el('button', { type: 'button', class: 'rond', 'aria-label': 'Fermer', onclick: () => d.close() }, picto('fermer'))),
    ios && !integre ? el('p', { class: 'note' }, 'Apple ne laisse pas une page s’ajouter toute seule. Il faut trois touches :') : '', el('ol', { class: 'etapes-guide' }, etapes()), memoire() || '',
    el('div', { class: 'rang pleins' }, integre ? el('button', { type: 'button', class: 'principal', onclick: async () => { try { await navigator.clipboard.writeText(lien); dire('Lien copié'); } catch { prompt('Copie ce lien :', lien); } } }, 'Copier le lien') : el('button', { type: 'button', class: 'principal', onclick: () => d.close() }, 'Compris')));
  d.showModal();
}
export const majInstaller = () => { for (const id of ['mettre-accueil', 'reglages-accueil']) $(id).hidden = installee(); };
addEventListener('appinstalled', () => { globalThis.invitation = null; majInstaller(); dire('L’app est sur ton écran d’accueil'); });
$('installer').addEventListener('click', ev => { if (ev.target === $('installer')) $('installer').close(); });
