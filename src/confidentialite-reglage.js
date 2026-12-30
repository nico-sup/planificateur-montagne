// Les pages légales, écrites dans src/pages et fabriquées par build.mjs. Elles s'ouvrent sur le site : Apple exige ce lien, et il doit marcher aussi hors de l'app.
import { SITE } from './groupe.js';
import { anglais } from './langue.js';
const ouvrir = (fr, en) => window.open(`${SITE}${anglais() ? en : fr}.html`, '_blank', 'noopener');
export const ouvrirConfidentialite = () => ouvrir('confidentialite', 'privacy'), ouvrirConditions = () => ouvrir('conditions', 'terms');
