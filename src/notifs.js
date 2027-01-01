// Les notifications reçues app fermée : ce que la personne a choisi, et ce que ce téléphone a déjà dit au serveur.
import { ecrire, lireStock } from './stockage.js';
export const SORTES = [['demande', 'Une demande d’ami ou d’abonnement'], ['accepte', 'Une demande acceptée'], ['invite', 'Une invitation à partir ensemble'], ['bravo', 'Un « Bravo ! » d’un ami'], ['commentaire', 'Un commentaire sur une de tes publications']];
const CHOIX = 'pm-notifs', DIT = 'pm-notifs-tel', SEMAINE = 7 * 864e5, propre = l => SORTES.map(([k]) => k).filter(k => Array.isArray(l) && l.includes(k));
const lire = k => { try { return JSON.parse(lireStock(localStorage, k)); } catch { return null; } };
export const choixNotifs = () => propre(lire(CHOIX)), noterChoix = l => ecrire(localStorage, CHOIX, propre(l).length ? JSON.stringify(propre(l)) : null);
// `DIT` reste sur le téléphone quand le compte s'en va : on sait qu'il faut encore le faire taire.
export const telephoneDit = () => { const x = lire(DIT); return typeof x?.jeton === 'string' ? x : null; }, noterTelephone = x => ecrire(localStorage, DIT, x ? JSON.stringify(x) : null);
// Redire seulement ce qui a changé, et une fois par semaine : le moins de réseau possible.
export const aRedire = (dit, x, maintenant = Date.now()) => !dit || ['jeton', 'uid', 'langue', 'choix'].some(k => String(dit[k]) !== String(x[k])) || maintenant - dit.le > SEMAINE;
