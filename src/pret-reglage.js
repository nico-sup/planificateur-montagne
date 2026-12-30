import { natif } from './natif.js';
// Où le prêt de matériel se montre : 'app' = l'application installée (TestFlight) seulement, jamais le site ; 'partout' ; '' = nulle part.
// Avant « app » en ligne : règles Firestore publiées. Attention, une app envoyée sur l'App Store public l'aurait aussi : revoir ce réglage ce jour-là.
export const PRET = { ou: 'app', contact: 'nicowebdev.dev@gmail.com' };
const ESSAI = typeof __ESSAI__ === 'undefined' ? '' : __ESSAI__;
export const pretOuvertPour = (ou, app) => ou === 'partout' || (ou === 'app' && app);
export const pretOuvert = !!ESSAI || (!!PRET.contact && pretOuvertPour(PRET.ou, natif));
export const contactPret = PRET.contact || (ESSAI ? 'contact@exemple.fr' : '');
