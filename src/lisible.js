// Des retours à la ligne propres, partout : un guillemet, un deux-points ou une unité ne se retrouvent jamais seuls au bord d'une ligne.
// Seul l'affichage change, une fois le texte posé dans la page. En anglais, la traduction a ses propres signes.
import { langue } from './langue.js';
const F = '\u00a0', NOMBRE = /(\d) (?=(?:km\/h|km|cm|mm|min|m|h|kg|g|L|l|°C|%|€|jours?|nuits?|heures?|personnes?|étoiles?)(?![\p{L}\d]))/gu;
export const lisible = s => s.replace(/« /g, `«${F}`).replace(/ (?=[»:;!?])/g, F).replace(NOMBRE, `$1${F}`).replace(/(\d\u00a0h) (?=\d\d(?!\d))/g, `$1${F}`);
const SAUF = 'script,style,textarea,.leaflet-container,[translate=no]';
export function brancherLisible(racine = document.body) {
  if (langue() !== 'fr') return;
  const poser = t => { const s = t.data; if (s.length < 3 || !s.includes(' ') || t.parentElement?.closest(SAUF)) return; const n = lisible(s); if (n !== s) t.data = n; };
  const lire = n => { if (n.nodeType === 3) return poser(n); if (n.nodeType !== 1) return; for (const w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT); w.nextNode();) poser(w.currentNode); };
  lire(racine); new MutationObserver(l => { for (const m of l) if (m.type === 'characterData') poser(m.target); else m.addedNodes.forEach(lire); }).observe(racine, { subtree: true, childList: true, characterData: true });
}
