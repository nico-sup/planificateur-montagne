// Envoi de ma position au groupe. Il ne démarre que si la personne l'a demandé, ne tourne que pendant le guidage ou l'activité du jour, et s'éteint avec eux.
import { doitPartir, REGARD, vitesse } from './direct.js';
import { ajouterFil } from './groupe.js';
import { enClair, serveur } from './nuage.js';
import { moteur, partageMoteur } from './natif.js';
import { ecrire, lireStock } from './stockage.js';
const CLE = 'pm-partage', FIN = 'pm-partage-fin', lire = k => { try { return JSON.parse(lireStock(localStorage, k)); } catch { return null; } };
export const SANS_RESEAU = 'Plus rien ne part. Sans réseau, ton dernier point s’effacera dès que ça capte';
let p = lire(CLE), solde = lire(FIN), fix = null, enCours = 0, attente = 0, tic = null, ecoute = null, tenu = false;
const garder = () => ecrire(localStorage, CLE, p ? JSON.stringify(p) : null), garderSolde = x => { solde = x; ecrire(localStorage, FIN, x ? JSON.stringify(x) : null); };
// L'écran du guidage se redessine quand le partage commence ou s'arrête, d'où que ça vienne.
const annoncer = () => globalThis.dispatchEvent?.(new Event('partage'));
export const partage = () => (p && p.fin > Date.now() ? p : null);
// `sejour` : l'activité de ce séjour envoie aussi, même carte fermée. `lance`, `jourLance` : l'heure et le jour du départ, qui proposent aux autres de rejoindre.
export function commencer({ id, uid, prenom, fin, proches, sejour, lance, jourLance }) {
  const deja = p?.id === id ? p : { fil: '' }; p = { ...deja, dernier: null, id, uid, prenom, fin, proches, sejour: sejour ?? deja.sejour, lance: lance ?? deja.lance, jourLance: jourLance ?? deja.jourLance, arret: '' }; if (solde?.id === id) garderSolde(null); attente = 0; garder(); annoncer();
}
export function oublierPartage() { reprendreLaMain(); p = null; garder(); fini(); annoncer(); }
// L'état dit à l'écran : jamais « partagé » si rien n'est parti.
const heure = t => new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
export function etat() {
  if (p?.arret) return { souci: true, texte: p.arret }; if (!partage()) return null; const qui = p.proches ? 'le groupe et tes proches' : 'le groupe';
  if (!p.dernier) return { souci: !!p.echec, texte: p.echec ? `${p.echec} Ta position n’est pas encore partie. Nouvel essai tout seul.` : `Position partagée avec ${qui}. Premier envoi en cours…` };
  return p.echec ? { souci: true, texte: `${p.echec} Dernière position vue par ${qui} : ${heure(p.dernier.t)}. La suivante partira toute seule.` } : { souci: false, texte: `Position partagée avec ${qui}, envoyée à ${heure(p.dernier.t)}.` };
}
const dire = () => ecoute?.(etat());
// Qui regarde ? L'app ouverte sur le groupe le dit aux autres, avec sa position. Écran éteint, je le lis juste après un envoi : l'antenne est déjà réveillée.
let recents = [], yeux = null, vuJusqua = 0;
export function jeRegarde(id) { if (yeux === id) return; yeux = id; if (confie) partageMoteur.regarder(id === p?.id); if (id) tenter(); }
export function noterYeux(positions, moi) { const l = positions.filter(x => x.uid !== moi).map(x => x.regarde || 0); vuJusqua = Math.min(Math.max(0, ...l), Date.now() + REGARD); if (confie) partageMoteur.vus(vuJusqua); }
const guetter = async x => { if (globalThis.document && !document.hidden && yeux === x.id) return; try { noterYeux(await (await serveur()).groupe.regards(x.id), x.uid); } catch { /* au prochain envoi */ } };
// Une course à plusieurs, sans itinéraire : on court côte à côte, une minute de retard ferait déjà 150 m.
const course = x => String(x.sejour).startsWith('libre|');
// ---- Dans l'application, le moteur du téléphone envoie lui-même pendant l'activité : la page peut dormir. Ici, on lui confie le partage, on montre ce qu'il dit, et on le reprend pour finir. ----
let confie = null, coupure = Promise.resolve();
async function confier() {
  if (!moteur || !p || !tenu || confie === p || p.arret) return; const x = confie = p;
  try {
    const q = await (await serveur()).groupe.passeport(x.id); await coupure; if (confie !== x) return;
    await partageMoteur.tenir({ ...q, id: x.id, prenom: x.prenom || '', fin: x.fin, proches: !!x.proches, course: course(x), lance: x.lance || 0, jourLance: x.jourLance ?? -1, fil: x.fil || '' }); partageMoteur.regarder(yeux === x.id); partageMoteur.vus(vuJusqua);
  } catch (e) { console.error(e); if (confie === x) confie = null; } // la page envoie, comme sur le site ; nouvel essai à la prochaine mesure
}
function reprendreLaMain() { if (!confie) return; confie = null; coupure = partageMoteur.couper().catch(() => {}); }
if (moteur) partageMoteur.ecouter(e => { if (!confie || confie !== p || e.id !== p.id) return; if (e.dernier) p.dernier = e.dernier; p.echec = e.echec; if (e.arret) { p.arret = ARRET; p.fin = 0; reprendreLaMain(); } garder(); dire(); });
const ARRET = 'Partage arrêté : le groupe est terminé, ou tu n’en fais plus partie.';
async function tenter(force = false) {
  if (!force && confie && confie === p) return false;
  // Un envoi resté sans réponse plus d'une minute (app endormie en plein envoi) ne bloque pas les suivants.
  if (!partage() || !fix || Date.now() - enCours < 6e4 || enSolde || (!force && (Date.now() < attente || !doitPartir(p.dernier, { ...fix, v: vitesse(recents) }, Date.now(), { vu: Date.now() < vuJusqua, yeux: yeux === p.id, course: course(p) })))) return false; const tour = enCours = Date.now(), x = { ...fix, v: vitesse(recents), regarde: yeux === p.id ? Date.now() + REGARD : 0 }, pour = p;
  try { await (await serveur()).groupe.envoyer(pour.id, { ...x, prenom: pour.prenom, proches: pour.proches, fil: pour.fil, lance: pour.lance, jourLance: pour.jourLance }); if (p === pour) { p.dernier = { t: Date.now(), quand: x.quand, p: x.p, v: x.v, regarde: x.regarde }; p.echec = ''; } guetter(pour); return true; }
  catch (e) { attente = Date.now() + (course(pour) ? 1e4 : 3e4); if (p === pour) { if (e.code === 'permission-denied') { p.arret = ARRET; p.fin = 0; } else p.echec = e.code === 'unavailable' ? 'Pas de réseau.' : enClair(e); } return false; }
  finally { if (enCours === tour) enCours = 0; if (p === pour) { garder(); dire(); } else if (solde?.id === pour.id) solder(); } // arrêté pendant l'envoi : ce point-là part à son tour
}
// Une journée oubliée ne se partage pas toute la nuit : passé l'heure limite, la position s'efface.
function pouls() { if (p?.lance && !p.arret && !partage()) { clore(); return; } tenter(); }
const battre = () => { clearInterval(tic); tic = ecoute || tenu ? setInterval(pouls, 1e4) : null; };
// Branché sur le guidage : chaque mesure passe ici, l'envoi décide seul de son rythme.
export function brancher(vu) { ecoute = vu; if (!tenu) fix = null; battre(); dire(); }
export const branche = () => !!ecoute;
export function fini() { ecoute = null; if (!tenu) fix = null; battre(); }
// L'activité du jour tient le partage : carte fermée, il continue.
export function tenir(oui) { if (tenu === oui) return; tenu = oui; if (oui) confier(); else reprendreLaMain(); if (!oui && !ecoute) fix = null; battre(); }
export function mesure(x) {
  if (!partage()) return; if (confie !== p) confier(); if (x.precision > 60 && fix && x.quand - fix.quand < 6e4) return; // une mesure floue ferait sauter le point : la suivante arrive
  if (recents.length && x.quand < recents.at(-1).quand) recents = []; if (recents.at(-1)?.quand !== x.quand) recents.push({ p: x.p, quand: x.quand }); recents = recents.filter(y => x.quand - y.quand <= 2e4); fix = { ...x, etat: 'marche' }; p.fil = ajouterFil(p.fil, x.p, x.quand); tenter();
}
// « Signaler mon arrivée » : dernière position gardée, avec le mot rassurant. « Cacher » : elle disparaît du serveur.
export async function arriver() { if (!partage()) return; if (fix) { reprendreLaMain(); await coupure; fix = { ...fix, etat: 'arrive' }; if (!await tenter(true)) throw new Error(p?.echec || 'Rien n’est parti.'); } oublierPartage(); }
export async function cacher() { const id = p?.id; reprendreLaMain(); await coupure; if (id) await (await serveur()).groupe.effacer(id); garderSolde(null); oublierPartage(); }

// ---- Arrêter pour de bon, même sans réseau ----
// Plus rien ne part dès l'appui. Ce qui reste à dire au serveur (« arrivé », ou effacer le point) attend le réseau, même app fermée entre-temps.
let enSolde = false, relance = null;
export function clore(arrive = false) {
  if (!p) return Promise.resolve(true); const x = p, f = fix; if (!x.arret) garderSolde({ id: x.id, fin: Math.max(x.fin, Date.now() + 864e5), point: arrive && f ? { ...f, etat: 'arrive', prenom: x.prenom, proches: x.proches, fil: x.fil } : null }); oublierPartage(); return solder();
}
// Rend vrai si le serveur sait.
async function solder() {
  clearTimeout(relance); if (!solde) return true; if (enSolde || enCours) return false; const x = solde; if (x.fin < Date.now()) { garderSolde(null); return true; } enSolde = true;
  try { await coupure; const { groupe } = await serveur(); await (x.point ? groupe.envoyer(x.id, x.point) : groupe.effacer(x.id)); if (solde === x) garderSolde(null); return true; }
  catch (e) { if (e.code === 'permission-denied' || e.clair) { if (solde === x) garderSolde(null); return true; } relance = setTimeout(solder, 6e4); return false; }
  finally { enSolde = false; }
}
// Le réseau revient : on n'attend pas le prochain essai.
globalThis.addEventListener?.('online', () => { attente = 0; solder(); tenter(); });
if (solde) relance = setTimeout(solder, 3000);
