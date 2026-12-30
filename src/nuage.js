// Porte d'entrée vers le serveur. Rien n'est chargé tant qu'on n'ouvre ni compte, ni groupe, ni lien de suivi.
import { CONFIG } from './serveur-config.js';
import { corpsGarde } from './mien.js';
import { natif, posterNatif } from './natif.js';
const ESSAI = typeof __ESSAI__ === 'undefined' ? '' : __ESSAI__;
export const dispo = typeof __SERVEUR__ !== 'undefined' && __SERVEUR__;
let ouvert = null, traduire = null;
export const serveur = () => (typeof __SERVEUR__ !== 'undefined' && __SERVEUR__ ? (ouvert ??= import('./serveur.js').then(m => { traduire = m.enClair; return m.ouvrirServeur(ESSAI ? { apiKey: 'demo', projectId: 'demo-altisente' } : CONFIG, { essai: ESSAI, sport: () => corpsGarde()?.sport, ...(natif ? { poster: posterNatif } : {}) }); }).catch(e => { ouvert = null; throw e; })) : Promise.reject(new Error('Comptes pas encore ouverts')));
export const enClair = e => (e?.clair ? e.message : traduire ? traduire(e) : 'Pas de réseau. Réessaie plus tard.');
