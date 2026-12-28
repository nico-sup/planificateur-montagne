// Le texte tapé ressemble-t-il à ce nom ? « aigulle rouge » doit mener aux Aiguilles Rouges.
import { simple } from './envies.js';
const mots = t => simple(t).split(/[^\p{L}\p{N}]+/u).filter(m => m.length > 1);
// Lettres à ajouter, enlever, changer ou permuter pour passer de `a` au début de `b`.
function fautes(a, b) {
  let avant = null, ligne = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) { const l = [i]; for (let j = 1; j <= b.length; j++) { l[j] = Math.min(ligne[j] + 1, l[j - 1] + 1, ligne[j - 1] + (a[i - 1] !== b[j - 1])); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) l[j] = Math.min(l[j], avant[j - 2] + 1); } avant = ligne; ligne = l; }
  return Math.min(...ligne);
}
// 2 : chaque mot tapé commence un mot du nom. 1 : pareil, à une faute près (deux dans un mot long). 0 : autre chose.
// La première lettre doit être juste, et les mots de moins de quatre lettres aussi : « col » n'est pas « cos ».
export function aPeuPres(texte, nom) {
  const c = mots(texte), n = mots(nom); if (!c.length) return 0; if (c.every(m => n.some(x => x.startsWith(m)))) return 2;
  return c.every(m => n.some(x => x.startsWith(m) || (m.length > 3 && x[0] === m[0] && fautes(m, x) <= (m.length > 7 ? 2 : 1)))) ? 1 : 0;
}
