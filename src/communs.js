// Les défis communs : le même objectif pour un groupe d'amis, où l'on additionne ce que chacun a fait. Calculs purs, et ce que ce téléphone en retient.
import { debutDe, lirePerso, mesurePerso } from './defi-perso.js';
import { ecrire, lireStock } from './stockage.js';
export const MAX_COMMUNS = 5, MAX_MEMBRES = 20;
// Ce que j'envoie : mon total sur la période en cours, rien d'autre.
export const maPart = (r, choix) => { const p = lirePerso(choix); return { an: r.an, debut: debutDe(p.d, r), v: mesurePerso(r, p) }; };
// Ce qui arrive bancal est ignoré. `moi` : ma boîte ; ma part vient de ce téléphone, toujours à jour.
// Une semaine finie repart de zéro, même pour qui n'a pas rouvert l'app.
export function bilanCommun(c, r, moi) {
  const ici = maPart(r, c.choix), membres = c.membres.map(m => ({ ...m, moi: m.b === moi, v: m.b === moi ? ici.v : m.an === ici.an && m.debut === ici.debut && m.v > 0 ? m.v : 0 })).sort((a, b) => b.v - a.v);
  return { ...c, membres, v: Math.round(membres.reduce((n, m) => n + m.v, 0) * 10) / 10 };
}
export const communSain = c => !!lirePerso(c?.choix) && Number.isInteger(c.but) && c.but >= 1;
// Lisible sans réseau. `de` : le pseudo ; un autre compte sur ce téléphone ne voit rien.
const CLE = 'pm-communs';
export const lireCommuns = pseudo => { try { const x = JSON.parse(lireStock(localStorage, CLE)); return x?.de === pseudo && Array.isArray(x.l) ? x : { de: pseudo, moi: null, l: [], invites: [], envoyes: {} }; } catch { return { de: pseudo, moi: null, l: [], invites: [], envoyes: {} }; } };
export const noterCommuns = x => ecrire(localStorage, CLE, JSON.stringify(x));
