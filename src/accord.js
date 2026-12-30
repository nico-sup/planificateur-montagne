// L'accord de prêt : ce que les deux personnes vérifient et signent, à la remise puis au retour. Calculs seulement.
// Il voyage dans la conversation chiffrée. Son texte ne change plus après la première signature : l'autre signe une empreinte du contenu, clauses comprises.
import { choquant, objetsPropres } from './pret.js';
export const ETATS = { remise: [['neuf', 'Neuf'], ['bon', 'Bon état'], ['use', 'Usé']], retour: [['identique', 'Identique'], ['usure', 'Usure normale'], ['abime', 'Abîmé']] };
// Texte commun avec les conditions d'utilisation (document « Upfar : confidentialité, conditions et App Store »). Le changer demande un nouveau numéro de version.
export const VERSION = 1;
export const CLAUSES = [
  'Le prêt est gratuit. Le matériel reste la propriété du prêteur.',
  'Le prêteur confirme qu’il a le droit de prêter ce matériel et qu’il a signalé tous les défauts qu’il connaît.',
  'L’emprunteur utilise le matériel avec soin, pour l’usage prévu, ne le prête à personne d’autre et le rend à la date convenue.',
  'L’usure normale n’est pas à la charge de l’emprunteur.',
  'En cas de casse ou de perte par sa faute, ou s’il garde le matériel trop longtemps ou s’en sert autrement que prévu, l’emprunteur répare, remplace par un équivalent ou rembourse la valeur du matériel, usure comprise. Les deux personnes cherchent d’abord un arrangement.',
  'Aucun matériel de sécurité n’est prêté ici : ni casque, ni baudrier, ni longe, ni corde, ni crampons, ni piolet, ni DVA, ni pelle ou sonde.',
  'Upfar n’est pas partie à ce prêt. Upfar met les personnes en contact et fournit ce modèle. Il n’a ni vu ni contrôlé le matériel. Cela n’enlève aucun droit que la loi donne à chacun, y compris envers Upfar.',
  'Le droit français s’applique, sans retirer la protection obligatoire du pays où chacun habite.',
];
export const VALEUR = 'Cette valeur est un repère. Elle ne rend pas l’emprunteur responsable d’une perte dont il n’est pas la cause.';
export const COCHES = { preteur: 'J’ai montré le matériel et dit tous les défauts que je connais.', emprunteur: 'J’ai regardé et essayé le matériel. Son état est bien celui décrit ici.', deux: 'J’ai 18 ans ou plus, j’ai lu cet accord et je l’accepte.', bien: 'Le matériel est rendu dans l’état décrit. Le prêt est terminé.', souci: 'Nous notons le problème écrit ici. Signer ne veut pas dire que l’un de nous reconnaît sa faute.' };
const texte = (t, n) => String(t ?? '').replace(/\s+/g, ' ').trim().slice(0, n), jour = d => (/^\d{4}-\d\d-\d\d$/.test(d) ? d : ''), un = (k, g) => (ETATS[g].some(([x]) => x === k) ? k : '');
export const nomPropre = t => texte(t, 40);
// Remis en ordre à l'envoi comme à la réception : rien d'inattendu ne s'affiche ni ne se signe. `preteur` : le carnet de la personne qui prête.
export function contenu(x) {
  if (x?.genre === 'retour') { const c = { v: 1, genre: 'retour', de: texte(x.de, 40), etat: un(x.etat, 'retour'), manque: texte(x.manque, 200), remarques: texte(x.remarques, 300) }; return c.de && c.etat ? c : null; }
  if (x?.genre !== 'remise') return null; const v = Math.round(+x.valeur), c = { v: 1, genre: 'remise', preteur: texte(x.preteur, 20), objets: objetsPropres(x.objets), etat: un(x.etat, 'remise'), defauts: texte(x.defauts, 300), du: jour(x.du), au: jour(x.au), valeur: v > 0 && v < 1e5 ? v : null };
  return c.preteur && c.objets.length && c.etat && c.defauts && c.du && c.au && c.du <= c.au ? c : null;
}
export function manque(x) {
  if ([x.defauts, x.manque, x.remarques].some(t => choquant(t || ''))) return 'Ce texte contient des mots blessants. Reformule-le.';
  if (x.genre === 'retour') return x.etat ? x.etat === 'abime' && !texte(x.remarques, 300) ? 'Décris ce qui est abîmé.' : '' : 'Choisis l’état du matériel.';
  return !objetsPropres(x.objets).length ? 'Choisis au moins un objet.' : !x.etat ? 'Choisis l’état du matériel.' : !texte(x.defauts, 300) ? 'Écris les défauts connus, ou « aucun ».' : !jour(x.du) || !jour(x.au) ? 'Il manque une date.' : x.du > x.au ? 'La date de retour est avant la date du prêt.' : '';
}
// Seize caractères, les mêmes sur les deux copies : un mot changé d'un côté se voit.
export async function empreinte(id, c) { const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify([id, c, c.v === VERSION ? CLAUSES : c.v, c.valeur ? VALEUR : '', COCHES])))); return [...h.slice(0, 8)].map(o => o.toString(16).padStart(2, '0')).join('').replace(/.{4}(?=.)/g, '$& '); }
// La suite des messages donne l'état : { remise, retour }. Une proposition jamais signée laisse sa place à la suivante ; signée, elle ne bouge plus.
// `m.piece` : { type: 'accord', id, c, nom } ou { type: 'signe', id, empreinte, nom }. Personne ne signe à la place de l'autre ni deux fois.
// `depart` : ma copie signée, si les vieux messages ne sont plus là.
export async function etatAccords(messages, depart = null) {
  const e = { remise: depart?.remise || null, retour: depart?.retour || null };
  for (const m of messages) {
    const p = m.piece; if (!p) continue;
    if (p.type === 'accord') { const c = contenu(p.c), nom = nomPropre(p.nom); if (!c || !nom || typeof p.id !== 'string') continue; if (e[c.genre]?.signe && !(c.genre === 'remise' && e.retour?.signe)) continue; if (c.genre === 'retour' && (!e.remise?.signe || c.de !== e.remise.id)) continue; if (c.genre === 'remise') e.retour = null; e[c.genre] = { id: p.id, c, empreinte: await empreinte(p.id, c), demoi: m.moi, noms: { [m.moi ? 'moi' : 'autre']: nom }, dates: { [m.moi ? 'moi' : 'autre']: m.le }, signe: false }; }
    if (p.type === 'signe') { const d = [e.remise, e.retour].find(y => y?.id === p.id), nom = nomPropre(p.nom); if (!d || d.signe || d.demoi === m.moi || !nom || p.empreinte !== d.empreinte) continue; d.noms[m.moi ? 'moi' : 'autre'] = nom; d.dates[m.moi ? 'moi' : 'autre'] = m.le; d.signe = true; }
  }
  return e;
}
// Prêt signé et pas encore rendu : la conversation doit vivre jusqu'au retour, un mois de plus au maximum.
export const enPret = (e, t = Date.now()) => !!e?.remise?.signe && !e.retour?.signe && t < Date.parse(e.remise.c.au) + 30 * 864e5;
