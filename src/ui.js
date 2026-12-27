import { TRAITS_UNIVERS } from './univers.js';
export { ecrire, lireStock } from './stockage.js';
// Petits outils d'interface partagés. Tout texte venu du web ou de l'IA passe par des nœuds texte, jamais par innerHTML.
export const $ = id => document.getElementById(id);
export function el(nom, attrs = {}, ...enfants) {
  const e = document.createElement(nom);
  for (const [k, v] of Object.entries(attrs)) { if (v == null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'style') e.style.cssText = v; else e.setAttribute(k, v === true ? '' : v); }
  e.append(...enfants.flat(Infinity).filter(x => x != null && x !== false)); return e;
}
export const svg = (n, a = {}, ...x) => { const e = document.createElementNS('http://www.w3.org/2000/svg', n); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); e.append(...x.filter(y => y != null)); return e; };
// Pictogrammes au trait, dessinés sur une grille de 24.
const TRAITS = {
  retour: 'M15 5l-7 7 7 7', fermer: 'M6 6l12 12M18 6L6 18', reglages: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4', historique: 'M4 12a8 8 0 1 0 2.6-5.9M4 4v4h4M12 8v4.4l3 1.8', carte: 'M9 4L3 6.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5L9 4zM9 4v13.5M15 6.5V20',
  soleil: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M18.7 5.3l-1.4 1.4M6.7 17.3l-1.4 1.4', neige: 'M12 2.5v19M3.8 7.2l16.4 9.6M20.2 7.2L3.8 16.8M9.5 4l2.5 2.5L14.5 4M9.5 20l2.5-2.5 2.5 2.5',
  pente: 'M3 19h18L14 5l-4 7-2.5-2L3 19z', fiable: 'M12 3l7.5 3v5.5c0 4.6-3.2 8-7.5 9.5-4.3-1.5-7.5-4.9-7.5-9.500V6L12 3zM8.7 11.900l2.4 2.4 4.3-4.6', raideur: 'M3 19L21 6v13H3zM9 14.700V19M15 10.300V19', spot: 'M12 3.500l2.6 5.4 5.9.8-4.3 4.1 1.1 5.900L12 16.800l-5.3 2.9 1.1-5.900L3.5 9.700l5.9-.8L12 3.500z', photo: 'M4 8h3.500L9 5.500h6L16.5 8H20v11H4V8zM12 10a3.3 3.3 0 1 0 0 6.6 3.3 3.3 0 0 0 0-6.600z',
  refuge: 'M3 12l9-7.5 9 7.500M5.5 10v9.500h13V10M10 19.500v-5h4v5', fond: 'M12 3.500l9 4.8-9 4.8-9-4.8 9-4.800zM3.5 12.500L12 17l8.5-4.500M3.5 16.500L12 21l8.5-4.5', plein: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', reduire: 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5', etoile: 'M12 3.500l2.6 5.4 5.9.8-4.3 4.1 1.1 5.900L12 16.800l-5.3 2.9 1.1-5.900L3.5 9.700l5.9-.8L12 3.500z',
  corbeille: 'M5 7h14M10 7V4.500h4V7M7 7l1 12.500h8L17 7', partager: 'M12 15V4M8 7.500L12 3.500l4 4M5 12v8h14v-8', telecharger: 'M12 4v11M8 11.500l4 4 4-4M5 20h14', lac: 'M3 9c2-1.6 4-1.6 6 0s4 1.6 6 0 4-1.6 6 0M3 14c2-1.6 4-1.6 6 0s4 1.6 6 0 4-1.6 6 0', cascade: 'M6 4v9M10 4v12M14 4v12M18 4v9M4 19.500c2-1.6 3.5-1.6 5.3 0s3.6 1.6 5.4 0 3.3-1.6 5.3 0', 'point de vue': 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z', sommet: 'M3 19L10 6l3.5 6L15.5 9 21 19H3z', eau: 'M12 3.500s6 6.7 6 10.700a6 6 0 0 1-12 0C6 10.2 12 3.5 12 3.500z',
  lune: 'M20 14.500A8.500 8.500 0 1 1 9.500 4a7 7 0 0 0 10.500 10.500z', camping: 'M12 5L3 19.500h18L12 5zM12 5l1.500-2M12 5l-1.500-2M12 12l-4 7.500M12 12l4 7.500',
  haut: 'M3 19L10 6l4 7 2-3 5 9H3zM10 6V2.500M7.5 4.500L10 2.500l2.5 2', planb: 'M6 20V9.500a4 4 0 0 1 4-4h8.500M15 2l3.5 3.500L15 9M6 14.500h7a4 4 0 0 1 4 4V20', gare: 'M7 4h10a2 2 0 0 1 2 2v8a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V6a2 2 0 0 1 2-2zM5 11h14M8.5 17L6 21M15.5 17l2.5 4M9 14h.1M15 14h.1',
  lieu: 'M12 21s7-6.3 7-11.500a7 7 0 0 0-14 0C5 14.7 12 21 12 21zM12 7a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z', alerte: 'M12 4L2.5 20h19L12 4zM12 10v4.500M12 17.300v.1', col: 'M3 18L9 6l3 5 3-5 6 12', univers: 'M12 3.5a8.5 8.5 0 1 0 0 17c1.6 0 2-1 1.6-2.2-.5-1.5.4-2.6 1.9-2.600h2.200a2.8 2.8 0 0 0 2.8-2.800c0-5.2-3.8-9.4-8.5-9.400zM8 10.500h.1M12 7.800h.1M16 10.500h.1', ajouter: 'M5 4.500h14v15H5zM12 8.500v7M8.5 12h7', points: 'M12 5h.1M12 12h.1M12 19h.1', passage: 'M11 21s6-6 6-11a6 6 0 0 0-12 0c0 5 6 11 6 11zM11 7.500v5M8.5 10h5M17 19.500h4', niveau: 'M3 20h18M5 16l4-5 3 3 6-9M18 5h-4M18 5v4', ferme: 'M6 6l12 12M18 6L6 18', oeil: 'M2 12s4-6.500 10-6.500S22 12 22 12s-4 6.500-10 6.500S2 12 2 12zM12 9.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5', position: 'M20.500 3.500L3.500 10.800l7.300 2.400 2.400 7.300 7.300-17z', orage: 'M7 15a4 4 0 0 1-.5-8A6 6 0 0 1 18 8a3.500 3.500 0 0 1 0 7M13 11l-3 5h4l-3 5', vider: 'M4 12a8 8 0 1 0 2.6-5.9M4 4v4h4',
};
export const picto = (nom, taille = 22) => { const propre = TRAITS_UNIVERS[document.documentElement.dataset.univers]?.[nom]; return svg('svg', { viewBox: '0 0 24 24', width: taille, height: taille, 'aria-hidden': 'true', class: 'picto', 'data-p': nom }, svg('path', { d: propre || TRAITS[nom] })); };
export const km = v => v.toLocaleString('fr-FR', { maximumFractionDigits: v < 20 ? 1 : 0 }), nb = v => Math.round(v).toLocaleString('fr-FR'), pc = v => `${Math.round(v * 100)} %`;
export const web = (u, n, classe) => (/^https?:\/\//.test(u || '') ? el('a', { href: u, target: '_blank', rel: 'noopener noreferrer', class: classe }, n) : null);
export const jourFr = (iso, annee = true) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', timeZone: 'UTC', ...(annee ? { year: 'numeric' } : {}) });
export function periode(a, b) { const memeMois = a.slice(0, 7) === b.slice(0, 7), memeAn = a.slice(0, 4) === b.slice(0, 4); return a === b ? jourFr(a) : `du ${memeMois ? +a.slice(8) : jourFr(a, !memeAn)} au ${jourFr(b)}`; }
let minuteur = 0;
// Message bref en bas d'écran, avec une action possible (annuler).
export function dire(texte, action, faire) { const t = $('toast'); clearTimeout(minuteur); t.replaceChildren(...[el('span', {}, texte), action && el('button', { type: 'button', onclick: () => { t.hidden = true; faire(); } }, action)].filter(Boolean)); t.hidden = false; minuteur = setTimeout(() => { t.hidden = true; }, action ? 8000 : 4000); }
