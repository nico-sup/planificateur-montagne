// Le matériel du groupe : ce que chacun a chez soi, les objets ajoutés, et qui porte quoi. Calculs seulement, l'écran est dans sac-vue.js et sac-groupe-vue.js.
// Tout tient dans la fiche chiffrée de chaque membre, que lui seul peut écrire : `sac` ce qu'il porte, `ai` ce qu'il a, `plus` les objets qu'il a ajoutés.
import { ecrirePrises, lirePrises } from './sac.js';
export const CONNUS = ['te', 're', 'po', 'fi', 'ph', 'ca', 'bo', 'ba', 'co', 'to', 'ki'], MAX_PLUS = 4, NOM_MAX = 24, POIDS_MAX = 9999;

// ---- Ce que j'ai ----
// `null` : pas encore répondu. « ? » en tête : a ajouté un objet, sans avoir encore répondu pour le reste.
export const lireAi = x => (typeof x === 'string' ? (x[0] === '?' ? '?' : '') + ecrirePrises(lirePrises(x)) : null);
export const aRepondu = x => typeof x.ai === 'string' && x.ai[0] !== '?';

// ---- Les objets ajoutés ----
// « zq1350Jeu de cartes » : deux lettres, combien, le poids en grammes, puis « : » et le nom. Séparés par « ; ».
export const nomPropre = t => String(t || '').replace(/[;"\\<>\p{C}]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, NOM_MAX).trim();
export function lirePlus(t) {
  const vus = new Set(); return String(typeof t === 'string' ? t : '').slice(0, 400).split(';').flatMap(x => { const m = x.match(/^([a-z]{2})([1-9])(\d{1,4}):(.+)$/u), nom = m && nomPropre(m[4]); if (!nom || CONNUS.includes(m[1]) || vus.has(m[1]) || !+m[3]) return []; vus.add(m[1]); return [{ id: m[1], n: +m[2], g: +m[3], nom }]; }).slice(0, MAX_PLUS);
}
export const ecrirePlus = l => l.map(o => `${o.id}${o.n}${o.g}:${o.nom}`).join(';');
// Un repère au hasard : deux personnes qui ajoutent en même temps ne doivent pas tomber sur le même.
export function nouveauRepere(pris, hasard = Math.random) { const l = []; for (let i = 0; i < 676; i++) { const id = String.fromCharCode(97 + Math.floor(i / 26), 97 + i % 26); if (!CONNUS.includes(id) && !pris.includes(id)) l.push(id); } return l[Math.floor(hasard() * l.length)]; }

// ---- La liste du groupe ----
// Le matériel prévu par l'app, puis les objets ajoutés par chacun. `par` : qui l'a ajouté.
export function listeCommune(objets, gens) {
  const l = objets.filter(o => o.commun).map(o => ({ id: o.id, nom: o.nom, g: o.g, n: o.n })), vus = new Set(l.map(o => o.id));
  for (const x of gens) for (const o of lirePlus(x.plus)) if (!vus.has(o.id)) { vus.add(o.id); l.push({ ...o, par: x.uid }); } return l;
}
// Des objets retirés par leur auteur ne doivent pas encombrer ma fiche. Ceux que l'app connaît restent : ils reviennent avec l'activité.
export const sansPerdus = (prises, l) => Object.fromEntries(Object.entries(prises).filter(([id]) => CONNUS.includes(id) || l.some(o => o.id === id)));
export const compter = (gens, id, quoi) => gens.reduce((a, x) => a + (lirePrises(x[quoi])[id] || 0), 0);
export const poidsDe = (prises, l) => l.reduce((a, o) => a + (prises[o.id] || 0) * o.g, 0);

// ---- Qui prend quoi ----
// Chaque téléphone fait ce calcul de son côté et doit trouver la même chose. Du plus lourd au plus léger, chaque objet va à la personne la moins chargée,
// ou à celle qui l'a chez elle si cela ne lui fait pas plus de `MARGE` de trop. Ce qui est déjà pris ne bouge pas : quand quelqu'un accepte sa part, celle des autres reste la même.
// Un objet que personne n'a n'est donné à personne : il est dans `manque`.
const MARGE = 300;
export function proposer(l, gens) {
  const P = [...gens].sort((a, b) => (a.uid < b.uid ? -1 : 1)).map(x => { const prises = lirePrises(x.sac); return { uid: x.uid, prises, ai: lirePrises(x.ai), g: poidsDe(prises, l), part: {} }; }), manque = []; if (!P.length) return { parts: {}, manque, reste: 0 };
  let reste = 0; for (const o of [...l].sort((a, b) => b.g - a.g || (a.id < b.id ? -1 : 1))) {
    const pris = compter(gens, o.id, 'sac'), dispo = Math.max(pris, compter(gens, o.id, 'ai')); if (dispo < o.n) manque.push({ ...o, n: o.n - dispo });
    for (let k = pris; k < Math.min(o.n, dispo); k++) {
      const leger = (a, b) => (b.g < a.g ? b : a), min = P.reduce(leger), chez = P.filter(x => (x.ai[o.id] || 0) > (x.prises[o.id] || 0) + (x.part[o.id] || 0) && x.g <= min.g + MARGE), x = chez.length ? chez.reduce(leger) : min;
      x.part[o.id] = (x.part[o.id] || 0) + 1; x.g += o.g; reste++;
    }
  }
  return { parts: Object.fromEntries(P.map(x => [x.uid, x.part])), manque, reste };
}
// Tout est pris, mais mal réparti : l'objet qui, en changeant de sac, rapproche le plus la personne la plus chargée de la moins chargée.
export function equilibrer(l, gens) {
  const P = [...gens].sort((a, b) => (a.uid < b.uid ? -1 : 1)).map(x => { const prises = lirePrises(x.sac); return { uid: x.uid, prises, g: poidsDe(prises, l) }; }); if (P.length < 2) return null;
  const lourd = P.reduce((a, b) => (b.g > a.g ? b : a)), leger = P.reduce((a, b) => (b.g < a.g ? b : a)), ecart = lourd.g - leger.g, apres = o => Math.abs(ecart - 2 * o.g), [o] = l.filter(o => lourd.prises[o.id] && ecart - apres(o) >= 500).sort((a, b) => apres(a) - apres(b)); return o ? { de: lourd.uid, a: leger.uid, o } : null;
}
