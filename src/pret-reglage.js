// Le prêt de matériel reste caché tant que tout n'est pas prêt pour de vrais inconnus : règles Firestore en ligne, contact publié, clé de modération créée.
// `moderation` : la clé publique (65 octets en base64) qui ferme les messages joints à un signalement. La clé privée ne va jamais dans ce dépôt.
export const PRET = { ouvert: false, contact: 'nicowebdev.dev@gmail.com', moderation: '' };
const ESSAI = typeof __ESSAI__ === 'undefined' ? '' : __ESSAI__;
export const pretOuvert = !!ESSAI || (PRET.ouvert && !!PRET.contact && !!PRET.moderation);
export const contactPret = PRET.contact || (ESSAI ? 'contact@exemple.fr' : '');
