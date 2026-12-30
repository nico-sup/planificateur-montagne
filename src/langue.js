// Langue de l'app. Le français est la langue de travail ; l'anglais se pose par-dessus à l'affichage (src/anglais.js).
import { ecrire, lireStock } from './stockage.js';
export const LANGUES = { fr: 'Français', en: 'English' };
export const langueChoisie = () => { const l = lireStock(localStorage, 'pm-langue'); return LANGUES[l] ? l : null; };
export const langueDuTelephone = () => (/^fr\b/i.test(globalThis.navigator?.language || 'fr') ? 'fr' : 'en');
// Un proche ouvre un lien de suivi sans compte : la langue de son téléphone, sans rien lui demander.
const lienDeSuivi = () => /[#]suivre=/.test(globalThis.location?.hash || '');
export const langue = () => langueChoisie() || (lienDeSuivi() ? langueDuTelephone() : 'fr');
// Première ouverture : aucune langue choisie, et rien de gardé. Qui utilise déjà l'app reste en français, sans question.
export const premiereFois = () => !langueChoisie() && !lienDeSuivi() && !['pm-profil', 'pm-sejour', 'pm-tuto', 'pm-criteres', 'pm-moi', 'pm-theme'].some(k => lireStock(localStorage, k));
export const noterLangue = l => ecrire(localStorage, 'pm-langue', l);
export const anglais = () => !!globalThis.__anglais;
// Pour ce qui ne passe pas par la page : PDF, notifications, messages à partager.
export const dit = s => (globalThis.__anglais ? globalThis.__anglais.t(s) : s);
// Le texte français d'origine d'un élément, même affiché en anglais.
export const enFrancais = e => (globalThis.__anglais ? globalThis.__anglais.fr(e) : e.textContent);
