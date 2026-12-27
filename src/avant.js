// Chargé avant la page : l'univers choisi est posé dès le premier affichage, et la proposition d'installation d'Android est gardée.
import { poser } from './univers.js';
import { lireStock } from './stockage.js';
poser();
// Sans connexion gardée, ni séjour en cours, ni lien de suivi : l'écran d'entrée est là dès la première image. main.js décide ensuite pour de bon.
if (__SERVEUR__ && !lireStock(localStorage, 'pm-profil') && !lireStock(localStorage, 'pm-sejour') && !/[#]suivre=/.test(location.hash)) document.documentElement.classList.add('ferme');
addEventListener('beforeinstallprompt', ev => { ev.preventDefault(); globalThis.invitation = ev; dispatchEvent(new Event('installable')); });
