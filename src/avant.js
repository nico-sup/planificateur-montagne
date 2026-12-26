// Chargé avant la page : l'univers choisi est posé dès le premier affichage, et la proposition d'installation d'Android est gardée.
import { poser } from './univers.js';
poser();
addEventListener('beforeinstallprompt', ev => { ev.preventDefault(); globalThis.invitation = ev; dispatchEvent(new Event('installable')); });
