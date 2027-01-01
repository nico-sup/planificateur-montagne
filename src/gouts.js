// Ce que la personne aime : activités, montagne, loisirs. Des listes fermées, tout est facultatif : aucun texte libre, rien sur la famille, la santé, le travail ou l'endroit où l'on vit.
import { GOUTS, goutsPropres, LOISIRS, pratiquesPropres } from './public.js';
import { ecrire, lireStock } from './stockage.js';
const CLE = 'pm-gouts';
// { activites, gouts, attend : pas encore parti sur le profil }. null : jamais rempli ici.
export const lireGouts = () => { try { const x = JSON.parse(lireStock(localStorage, CLE)); return x && typeof x === 'object' ? { activites: pratiquesPropres(x.activites), gouts: goutsPropres(x.gouts), attend: !!x.attend } : null; } catch { return null; } };
export const noterGouts = x => ecrire(localStorage, CLE, JSON.stringify({ activites: pratiquesPropres(x.activites), gouts: goutsPropres(x.gouts), attend: !!x.attend }));
export { GOUTS, LOISIRS };
