// Le prêt de matériel reste caché tant que tout n'est pas prêt pour de vrais inconnus : règles Firestore en ligne, contact publié, clé de modération créée dans l'app (« Signalements »).
export const PRET = { ouvert: false, contact: 'nicowebdev.dev@gmail.com' };
const ESSAI = typeof __ESSAI__ === 'undefined' ? '' : __ESSAI__;
export const pretOuvert = !!ESSAI || (PRET.ouvert && !!PRET.contact);
export const contactPret = PRET.contact || (ESSAI ? 'contact@exemple.fr' : '');
