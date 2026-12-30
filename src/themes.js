// Thèmes de l'app : seules les couleurs changent. Jamais les alertes, les légendes, le rouge du SOS ni les données.
import { ecrire, lireStock } from './stockage.js';
export const THEMES = {
  clair: { nom: 'Clair', resume: 'Papier et sapin', mode: 'clair' },
  sombre: { nom: 'Sombre', resume: 'Nuit en forêt', mode: 'sombre' },
  crepuscule: { nom: 'Crépuscule', resume: 'Dégradés violets et roses', mode: 'sombre' },
  aurore: { nom: 'Aurore', resume: 'Prune et pêche', mode: 'clair' },
  ocre: { nom: 'Ocre', resume: 'Terre cuite et sable', mode: 'clair' },
  lichen: { nom: 'Lichen', resume: 'Noir, crème et vert vif', mode: 'sombre' },
};
const nuit = globalThis.matchMedia?.('(prefers-color-scheme:dark)');
// Les réglages d'avant (un univers, et clair ou sombre) deviennent le thème le plus proche.
export function traduire(univers, mode) {
  if (univers === 'sorciers') return mode === 'clair' ? 'aurore' : 'crepuscule';
  if (univers === 'quete') return mode === 'sombre' ? 'sombre' : 'ocre';
  if (univers === 'armure' && mode === 'sombre') return 'lichen';
  return ['clair', 'sombre'].includes(mode) ? mode : 'auto';
}
export function reglage() {
  const t = lireStock(localStorage, 'pm-theme'), u = lireStock(localStorage, 'pm-univers'), m = lireStock(localStorage, 'pm-mode');
  return { choix: t === 'auto' || Object.hasOwn(THEMES, t ?? '') ? t : traduire(u, m), vraie: lireStock(localStorage, 'pm-carte-vraie') === '1' };
}
const garderChoix = choix => { ecrire(localStorage, 'pm-theme', choix); for (const k of ['pm-univers', 'pm-mode']) ecrire(localStorage, k, null); };
export const themeDe = choix => (choix === 'auto' ? (nuit?.matches ? 'sombre' : 'clair') : choix);
// Pose le thème sur la page. Appelé avant le premier affichage (avant.js), puis à chaque changement.
export function poser() {
  if (!lireStock(localStorage, 'pm-theme') && (lireStock(localStorage, 'pm-univers') || lireStock(localStorage, 'pm-mode'))) garderChoix(reglage().choix);
  const r = reglage(), d = document.documentElement.dataset; d.theme = themeDe(r.choix); d.mode = THEMES[d.theme].mode; d.carte = r.vraie ? 'vraie' : 'theme'; return r; }
export function changer({ choix, vraie }) {
  if (choix) garderChoix(choix);
  if (vraie != null) ecrire(localStorage, 'pm-carte-vraie', vraie ? '1' : null);
  poser(); document.dispatchEvent(new Event('theme'));
}
nuit?.addEventListener?.('change', () => { if (reglage().choix === 'auto') { poser(); document.dispatchEvent(new Event('theme')); } });

// Carte en relief : ciel, brume, ombre et teintes d'altitude. L'ombrage reste celui du vrai relief.
const JOUR = ['#9cbf8a', '#a9c78d', '#c3d09a', '#ddd6a8', '#d9c6a4', '#cfc3b8', '#f1f1ec', '#ffffff'], NUIT = ['#3a5a48', '#48684f', '#637a58', '#808a68', '#928a74', '#a19a92', '#cdd0cc', '#f4f4ee'];
const RELIEF = {
  clair: ['#7fb0a8', '#eef0dc', '#24382f', JOUR], sombre: ['#0a1512', '#3f6656', '#050a08', NUIT],
  crepuscule: ['#25255c', '#c0617f', '#141234', ['#4a4478', '#575086', '#6c6197', '#8a76a4', '#a68cab', '#c0a6b8', '#e6d3dc', '#fff4f2']],
  aurore: ['#a8788a', '#fbdcc6', '#3a1f33', JOUR], ocre: ['#c9713c', '#fbe6bd', '#3f1d10', JOUR], lichen: ['#191814', '#7b7c6e', '#080806', NUIT],
};
export function relief3d() { const d = document.documentElement.dataset, [ciel, horizon, ombre, rampe] = RELIEF[d.carte === 'vraie' ? 'clair' : d.theme] || RELIEF.clair; return { ciel, horizon, ombre, rampe }; }
