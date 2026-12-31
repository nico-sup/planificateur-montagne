// Partir ensemble : à qui et jusqu'à quand je montre ma position, et les derniers points du groupe que ce téléphone a vus.
import { dureeSejour } from './calendrier.js';
import { finPrevue } from './groupe.js';
import { profilGarde, uidGarde } from './mien.js';
import { dispo } from './nuage.js';
import { commencer, partage } from './partage.js';
import { ecrire, lireStock } from './stockage.js';
const CLE = 'pm-gens', JOURNEE = 16 * 36e5;
// Le groupe de ce séjour, si l'on peut y marcher ensemble : pas pendant un vote, et seulement sur l'itinéraire partagé.
export const groupeDe = (s, i) => (dispo && s?.groupe && !s.groupe.vote && s.groupe.i === i && profilGarde() && uidGarde() ? s.groupe.id : null);
// Rien ici n'attend le serveur : on part aussi sans réseau, et la position suivra quand ça captera. Lancée avec une activité, elle s'arrête d'elle-même après seize heures.
export function partagerAvec(s, { a = null, proches, fin } = {}) {
  const id = s.groupe.id, bout = fin || memoire(id)?.fin || +finPrevue(s.criteres?.date, dureeSejour(s.props[s.groupe.i])), deja = partage()?.id === id ? partage() : null;
  commencer({ id, uid: uidGarde(), prenom: profilGarde().prenom, sejour: s.id, proches: proches ?? !!deja?.proches, fin: a ? Math.min(bout, a.debut + JOURNEE) : bout, lance: a?.debut, jourLance: a?.j });
}
// Une activité sans itinéraire, à plusieurs : `g` est le groupe { id, fin }, `a` l'activité en cours.
export function courirAvec(g, a) { commencer({ id: g.id, uid: uidGarde(), prenom: profilGarde().prenom, sejour: `libre|${g.id}`, proches: false, fin: Math.min(g.fin, a.debut + JOURNEE), lance: a.debut }); }
// Un seul groupe gardé, le dernier vu. Il reste sur ce téléphone, sert quand l'app se rouvre sans réseau, et part avec le compte.
export function memoire(id) { try { const x = JSON.parse(lireStock(localStorage, CLE)); return x?.id === id && Array.isArray(x.positions) && Array.isArray(x.membres) ? x : null; } catch { return null; } }
export function noterGens(id, e) {
  if (!e) { if (memoire(id)) ecrire(localStorage, CLE, null); return; } const x = JSON.stringify({ id, fin: e.groupe.fin, jours: e.groupe.jours, positions: e.positions.map(({ fil, ...y }) => ({ ...y, fil: '' })), membres: (e.membres.length ? e.membres : memoire(id)?.membres || []).map(({ uid, prenom }) => ({ uid, prenom })) });
  if (x !== lireStock(localStorage, CLE)) ecrire(localStorage, CLE, x);
}
