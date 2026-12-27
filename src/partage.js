// Envoi de ma position au groupe. Il ne démarre que si la personne l'a demandé, ne tourne que pendant le suivi, et s'éteint avec le groupe.
import { ajouterFil, doitEnvoyer } from './groupe.js';
import { enClair, serveur } from './nuage.js';
import { ecrire, lireStock } from './stockage.js';
const CLE = 'pm-partage'; let p = null, fix = null, enCours = false, attente = 0, tic = null, ecoute = null;
try { p = JSON.parse(lireStock(localStorage, CLE)); } catch { /* rien de gardé */ }
const garder = () => ecrire(localStorage, CLE, p ? JSON.stringify(p) : null);
export const partage = () => (p && p.fin > Date.now() ? p : null);
export function commencer({ id, uid, prenom, fin, proches }) { p = { ...(p?.id === id ? p : { fil: '' }), dernier: null, id, uid, prenom, fin, proches, arret: '' }; attente = 0; garder(); }
export function oublierPartage() { p = null; garder(); fini(); }
// L'état dit à l'écran : jamais « partagé » si rien n'est parti.
const heure = t => new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
function etat() {
  if (p?.arret) return { souci: true, texte: p.arret }; if (!partage()) return null; const qui = p.proches ? 'le groupe et tes proches' : 'le groupe';
  if (!p.dernier) return { souci: !!p.echec, texte: p.echec ? `${p.echec} Ta position n’est pas encore partie. Nouvel essai tout seul.` : `Position partagée avec ${qui}. Premier envoi en cours…` };
  return p.echec ? { souci: true, texte: `${p.echec} Dernière position vue par ${qui} : ${heure(p.dernier.t)}. La suivante partira toute seule.` } : { souci: false, texte: `Position partagée avec ${qui}, envoyée à ${heure(p.dernier.t)}.` };
}
const dire = () => ecoute?.(etat());
async function tenter(force = false) {
  if (!partage() || !fix || enCours || (!force && (Date.now() < attente || !doitEnvoyer(p.dernier, fix.p)))) return false; enCours = true; const x = fix, pour = p;
  try { await (await serveur()).groupe.envoyer(pour.id, { ...x, prenom: pour.prenom, proches: pour.proches, fil: pour.fil }); if (p === pour) { p.dernier = { t: Date.now(), p: x.p }; p.echec = ''; } return true; }
  catch (e) { attente = Date.now() + 3e4; if (p === pour) { if (e.code === 'permission-denied') { p.arret = 'Partage arrêté : le groupe est terminé, ou tu n’en fais plus partie.'; p.fin = 0; } else p.echec = e.code === 'unavailable' ? 'Pas de réseau.' : enClair(e); } return false; }
  finally { enCours = false; if (p === pour) { garder(); dire(); } }
}
// Branché sur le suivi : chaque mesure passe ici, l'envoi décide seul de son rythme.
export function brancher(vu) { ecoute = vu; fix = null; clearInterval(tic); tic = setInterval(() => tenter(), 1e4); dire(); }
// Le réseau revient : on n'attend pas le prochain essai.
addEventListener('online', () => { attente = 0; tenter(); });
export function fini() { ecoute = null; fix = null; clearInterval(tic); tic = null; }
export function mesure(x) { if (!partage()) return; fix = { ...x, etat: 'marche' }; p.fil = ajouterFil(p.fil, x.p, x.quand); tenter(); }
// « Signaler mon arrivée » : dernière position gardée, avec le mot rassurant. « Cacher » : elle disparaît du serveur.
export async function arriver() { if (!partage()) return; if (fix) { fix = { ...fix, etat: 'arrive' }; if (!await tenter(true)) throw new Error(p?.echec || 'Rien n’est parti.'); } oublierPartage(); }
export async function cacher() { const id = p?.id; if (id) await (await serveur()).groupe.effacer(id); oublierPartage(); }
