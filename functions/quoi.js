// Qui prévenir, et de quoi. Calculs purs, essayés par tests/notifs.test.mjs.
// Le texte ne dit jamais qui, ni où : il passe par Apple et s'affiche sur un écran verrouillé.
export const TEXTES = {
  demande: { fr: 'Tu as une nouvelle demande.', en: 'You have a new request.' },
  accepte: { fr: 'Ta demande est acceptée.', en: 'Your request was accepted.' },
  bravo: { fr: 'Un ami t’encourage. Bravo !', en: 'A friend is cheering you on. Well done!' },
  commentaire: { fr: 'Tu as un nouveau commentaire.', en: 'You have a new comment.' },
  defi: { fr: 'Un ami t’invite à un défi commun.', en: 'A friend invites you to a shared challenge.' },
  invite: { fr: 'Un ami t’invite à partir ensemble.', en: 'A friend invites you to head out together.' },
};
const JOUR = 864e5, ms = t => t?.toMillis?.() ?? 0;
// Un lien écrit dans la boîte `b` par `par`. `inverse` : ce que `b` a déjà inscrit chez `par`. Rend null quand personne n'attend rien.
export function lienVers(b, par, avant, apres, inverse) {
  if (!apres || avant?.type === apres.type) return null;
  if (apres.type === 'veut') return { a: b, de: par, quoi: 'demande' };
  if (apres.type === 'suit') return avant?.type === 'veut' && apres.chez ? { a: par, de: b, quoi: 'accepte' } : null;
  if (apres.type !== 'ami') return null;
  if (inverse?.type !== 'ami') return { a: b, de: par, quoi: 'demande' };
  // Déjà amis des deux côtés : seul le second lien est un accord. Le premier, vu en retard, n'a plus rien à dire.
  return ms(inverse.le) <= ms(apres.le) ? { a: b, de: par, quoi: 'accepte' } : null;
}
export const appelVers = (b, par, avant, apres, maintenant) => (apres && ms(apres.le) !== ms(avant?.le) && ms(apres.fin) > maintenant ? { a: b, de: par, quoi: 'invite', fin: ms(apres.fin) } : null);
// « Bravo » : les règles n'en laissent passer qu'un par ami et par demi-journée.
export const bravoVers = (b, par, avant, apres) => (apres && ms(apres.le) !== ms(avant?.le) ? { a: b, de: par, quoi: 'bravo' } : null);
// Un défi commun : l'invitation seulement, pas ce que la personne inscrit chez elle. Elle suit le réglage des invitations.
export const defiVers = (b, x) => (x && x.oui === false && x.par !== b ? { a: b, de: x.par, quoi: 'defi', reglage: 'invite' } : null);
// Un commentaire reçu : jamais pour le sien. `a` et `de` : les boîtes de l'auteur de la publication et de qui écrit.
export const commentaireVers = (uid, par, a, de) => (uid !== par && a && de ? { a, de, quoi: 'commentaire' } : null);
// Demander, annuler, redemander ne fait pas sonner deux fois. Trente par jour au plus, toutes personnes confondues.
const PAUSE = { demande: JOUR, accepte: JOUR, invite: 2 * 6e4, defi: 10 * 6e4, bravo: JOUR / 4, commentaire: 10 * 6e4 }, MAX = 30;
export function noterEnvoi(vus, { de, quoi }, maintenant) {
  const garde = Object.fromEntries(Object.entries(vus || {}).filter(([, t]) => maintenant - t < JOUR)), k = `${de}|${quoi}`;
  if (maintenant - (garde[k] || 0) < PAUSE[quoi] || Object.keys(garde).length >= MAX) return null;
  return { ...garde, [k]: maintenant };
}
export const message = (quoi, langue) => ({ aps: { alert: { title: 'Upfar', body: TEXTES[quoi][langue === 'en' ? 'en' : 'fr'] }, sound: 'default' }, quoi });
