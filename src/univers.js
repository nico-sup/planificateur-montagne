// Univers de l'app : couleurs, formes, dessins et mots changent. Jamais les alertes, les légendes ni les données.
// Ambiances originales : aucun logo, personnage, image ou texte d'une œuvre existante.
import { ecrire, lireStock } from './stockage.js';
export const UNIVERS = {
  classique: { nom: 'Classique', resume: 'Sobre et coloré', titre: 'Reste là-haut.', sous: 'Un séjour de col en col, en altitude, à l’écart des grands classiques.', bouton: 'Trouver mes itinéraires', attente: 'On trace ton séjour' },
  sorciers: { nom: 'Sorciers', resume: 'Château, bougies et nuit étoilée', titre: 'La magie est là-haut.', sous: 'Un séjour de col en col, loin des sentiers battus.', bouton: 'Révéler mes itinéraires', attente: 'La carte se dévoile' },
  quete: { nom: 'Quête', resume: 'Collines, porte ronde et vieux parchemin', titre: 'L’aventure est là-haut.', sous: 'De refuge en refuge, loin des grandes routes.', bouton: 'Partir en quête', attente: 'Les éclaireurs sont partis' },
  armure: { nom: 'Armure', resume: 'Viseur, métal rouge et réacteur', titre: 'Cap sur l’altitude.', sous: 'Trajectoire par les cols, à l’écart des axes fréquentés.', bouton: 'Calculer mes trajectoires', attente: 'Analyse du terrain' },
};
export const MODES = { auto: 'Auto', clair: 'Clair', sombre: 'Sombre' };
const nuit = globalThis.matchMedia?.('(prefers-color-scheme:dark)');
export const reglage = () => { const u = lireStock(localStorage, 'pm-univers'), m = lireStock(localStorage, 'pm-mode'); return { univers: UNIVERS[u] ? u : 'classique', mode: MODES[m] ? m : 'auto', vraie: lireStock(localStorage, 'pm-carte-vraie') === '1' }; };
export const teinte = mode => (mode === 'auto' ? (nuit?.matches ? 'sombre' : 'clair') : mode);
// Pose l'univers sur la page. Appelé avant le premier affichage (avant.js), puis à chaque changement.
export function poser() { const r = reglage(), d = document.documentElement.dataset; d.univers = r.univers; d.mode = teinte(r.mode); d.carte = r.vraie ? 'vraie' : 'univers'; return r; }
export function changer(o) {
  if (o.univers) ecrire(localStorage, 'pm-univers', o.univers); if (o.mode) ecrire(localStorage, 'pm-mode', o.mode); if (o.vraie != null) ecrire(localStorage, 'pm-carte-vraie', o.vraie ? '1' : null);
  poser(); document.dispatchEvent(new Event('univers'));
}
nuit?.addEventListener?.('change', () => { if (reglage().mode === 'auto') { poser(); document.dispatchEvent(new Event('univers')); } });

// Pictogrammes propres à un univers. Seuls ceux qui ont un nom écrit à côté, ou une forme sans ambiguïté, changent.
export const TRAITS_UNIVERS = {
  sorciers: {
    refuge: 'M5 20.500V9.500l2.5-5 2.5 5V13h4V9.500l2.5-5 2.5 5v11H5zM10.3 20.500v-3.300a1.7 1.7 0 0 1 3.4 0v3.3', spot: 'M3.5 20.500L14 10M17 3v4.500M14.750 5.250h4.500M20 11v3.500M18.250 12.750h3.500M9 3.500V7M7.250 5.250h3.5',
    historique: 'M6 3.500h12M6 20.500h12M7.8 3.500c0 5.2 8.4 5.3 8.4 8.500s-8.4 3.3-8.4 8.500M16.2 3.500c0 5.2-8.4 5.3-8.4 8.500s8.4 3.3 8.4 8.5', univers: 'M4 20.500L14.5 10M17 3v4.500M14.750 5.250h4.500M20 11v3.500M18.250 12.750h3.500M9 3.500V7M7.250 5.250h3.5',
  },
  quete: {
    refuge: 'M12 3.500a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM8.5 4.300v15.400M15.5 4.300v15.400M12.5 12h.1', spot: 'M12 7.500a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM12 10.700a3.3 3.3 0 1 0 0 6.6 3.3 3.3 0 0 0 0-6.600zM12 2v2.500M6.2 3.700l1.3 2.100M17.8 3.700l-1.3 2.1',
    historique: 'M12 6.500C10 5 7 4.5 3.5 5v14c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.500V5C17 4.5 14 5 12 6.500zM12 6.500v14', univers: 'M12 6.500a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM12 9.800a3.7 3.7 0 1 0 0 7.4 3.7 3.7 0 0 0 0-7.400zM12 1.800v2.200M6 3.300l1.3 2M18 3.300l-1.3 2',
  },
  armure: {
    refuge: 'M12 2.800l8 4.600v9.200l-8 4.6-8-4.600V7.400l8-4.600zM8.3 15.800v-5L12 8l3.7 2.800v5H8.300z', spot: 'M12 5.500a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM12 2.500v5M12 16.500v5M2.5 12h5M16.5 12h5M12 11.950v.1',
    historique: 'M12 3.500a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 8.500a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM12 3.500v5M12 15.500v5M3.5 12h5M15.5 12h5', univers: 'M12 3.500a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 8.500a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM12 3.500v5M12 15.500v5M3.5 12h5M15.5 12h5',
  },
};

// Carte en relief : ciel, brume et teintes d'altitude. L'ombrage reste celui du vrai relief.
const RELIEF = {
  'classique clair': ['#7fb6f0', '#e8f2fd', '#2a3350', ['#9cc48a', '#a9cb8d', '#c3d49a', '#ded9a8', '#dcc9a6', '#cfc4bd', '#f1f3f6', '#ffffff']],
  'classique sombre': ['#0b1236', '#3a4a86', '#05081a', ['#3c5c48', '#4a6b50', '#667f58', '#858f68', '#988e74', '#a59d98', '#cfd4de', '#f4f7fc']],
  'sorciers clair': ['#2b2358', '#e9d3a2', '#3a2614', ['#cfc08c', '#d5c797', '#dccda2', '#e3d4ad', '#e8dabb', '#eee3cb', '#f7f0e0', '#fffaf0']],
  'sorciers sombre': ['#0b0a20', '#4b3a7c', '#07061a', ['#3a3768', '#46417c', '#5a5293', '#766aac', '#9685c0', '#b8a8d4', '#ded5ec', '#fff8e6']],
  'quete clair': ['#e9b85c', '#fbeec6', '#3b3216', ['#8fae6a', '#9fb874', '#b9c486', '#d0cb96', '#d9c296', '#cdb193', '#e9e3d5', '#ffffff']],
  'quete sombre': ['#1a0d0a', '#a8441c', '#0a0704', ['#3f4a2f', '#505936', '#69693d', '#847244', '#977049', '#a47f66', '#c8b5a1', '#f7e9d2']],
  'armure clair': ['#8c1219', '#f3d9b4', '#2a2f36', ['#bfc9d0', '#cad2d8', '#d5dbdf', '#dee3e6', '#e6e9eb', '#edeff1', '#f6f7f8', '#ffffff']],
  'armure sombre': ['#03070c', '#0f5670', '#01060a', ['#123c4e', '#174b61', '#1e6079', '#287793', '#3893b0', '#5cb6d0', '#a3dfee', '#ecfcff']],
};
export function relief3d() { const d = document.documentElement.dataset, [ciel, horizon, ombre, rampe] = RELIEF[d.carte === 'vraie' ? 'classique clair' : `${d.univers} ${d.mode}`] || RELIEF['classique clair']; return { ciel, horizon, ombre, rampe }; }
