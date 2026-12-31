// Chargé avant la page : le thème choisi est posé dès le premier affichage, et la proposition d'installation d'Android est gardée.
import { poser } from './themes.js';
import { lireStock } from './stockage.js';
import { langue, premiereFois } from './langue.js';
poser();
// L'anglais arrive avant la page : rien ne s'affiche d'abord en français.
if (langue() === 'en') { const s = document.currentScript?.src || 'avant.js'; document.write(`<script src="${s.replace('avant.js', 'en.js')}"></script>`); }
if (premiereFois()) document.documentElement.classList.add('sans-langue');
// Sans connexion gardée, ni séjour en cours, ni lien de suivi : l'écran d'entrée est là dès la première image. main.js décide ensuite pour de bon.
if (__SERVEUR__ && !lireStock(localStorage, 'pm-profil') && !lireStock(localStorage, 'pm-sejour') && !/[#]suivre=/.test(location.hash)) document.documentElement.classList.add('ferme');
addEventListener('beforeinstallprompt', ev => { ev.preventDefault(); globalThis.invitation = ev; dispatchEvent(new Event('installable')); });
// Réglages de l'iPhone > Luminosité > Taille du texte : la page suit, jusqu'à une fois et demie. 17 points est la taille normale d'iOS.
const suivreTexte = () => { if (!/iPhone|iPad|iPod/.test(navigator.userAgent) || !CSS.supports('font', '-apple-system-body')) return; const r = document.documentElement, avant = r.style.font; r.style.font = '-apple-system-body'; const n = parseFloat(getComputedStyle(r).fontSize) / 17; r.style.font = avant; if (n > 0) r.style.setProperty('--gros', String(Math.min(1.5, Math.max(1, n)))); };
suivreTexte(); document.addEventListener('visibilitychange', () => { if (!document.hidden) suivreTexte(); });
