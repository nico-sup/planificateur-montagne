// La sauvegarde dans le compte : la question posée une fois, l'envoi discret de ce qui change, et le retour de tout après une réinstallation. Les calculs sont dans sauvegarde.js.
import { cadre, quiSuisJe, relireProfil, session } from './compte-vue.js';
import { garderApart, lireApart } from './journal.js';
import { uidGarde } from './mien.js';
import { coffreTel } from './natif.js';
import { dispo, enClair, serveur } from './nuage.js';
import { pretOuvert } from './pret-reglage.js';
import { aEnvoyer, cleActivite, empreinte, lireCles, lireEtat, lireReglages, noterEtat, propre, salir, surChangement, unirCles, unirReglages } from './sauvegarde.js';
import { enCours } from './sejour.js';
import { garder, idsGardes, lister } from './stock.js';
import { ecrire, lireStock } from './stockage.js';
import { $, dire, el, nb } from './ui.js';
const ATTENTE = 2e4, REDEMANDER = 7 * 864e5, clair = t => Object.assign(new Error(t), { clair: true });
// `bloque` : le serveur refuse pour l'instant (règles pas en ligne, quota du jour). On réessaie à la prochaine ouverture.
let minuteur = null, encours = null, bloque = false, liens = {}, dit = '';
const S = async () => (await serveur()).sauvegarde, marche = () => !!lireStock(localStorage, 'pm-activite'), compteSur = u => !!u && !u.invite && u.uid === uidGarde();
// `coffreEssai` : un trousseau de remplacement, dans la version de test seulement.
const coffre = coffreTel || (typeof __ESSAI__ !== 'undefined' && __ESSAI__ ? globalThis.coffreEssai : null) || null, tiroir = uid => `groupes-${uid}`;
async function garderCles(uid) { if (!coffre) return; const t = lireCles(), e = empreinte(t); if (lireEtat().cles === e) return; if (await coffre(tiroir(uid), t) === t && uidGarde() === uid) noterEtat({ cles: e }); }
async function rendreCles(uid) { if (!coffre) return; const la = await coffre(tiroir(uid)).catch(() => ''), r = la && uidGarde() === uid ? unirCles(lireCles(), la) : null; if (r) ecrire(localStorage, 'pm-cles', r); }
// Sauvegarde arrêtée, compte effacé, ou appareil vidé : le trousseau se vide aussi.
export const oublierCles = async (uid = uidGarde()) => { if (coffre && uid) await coffre(tiroir(uid), '').catch(() => {}); };
const objet = x => !!x && typeof x === 'object' && !Array.isArray(x);

// ---- Envoyer ----
async function sauver(tout = false) {
  const u = quiSuisJe(), uid = u?.uid; let e = lireEtat(); if (!dispo || bloque || !compteSur(u) || !e.oui || !e.pret || marche() || !navigator.onLine) return;
  const meme = () => uidGarde() === uid, s = await S(), [sejours, activites] = await Promise.all([lister(), lireApart()]); if (!meme()) return;
  const l = aEnvoyer({ sejours, activites, reglages: lireReglages() }, e.faits, tout), ici = new Set([...sejours.map(x => `s${x.id}`), ...activites.map(x => cleActivite(x.id))]); let lourds = 0;
  for (const x of l) {
    propre(x.cle); let n; try { n = await s.envoyer(uid, x.cle, x.texte, lireEtat().faits[x.cle]?.[1]); } catch (err) { if (err.code === 'trop-lourd') { lourds++; continue; } salir(x.cle); throw err; }
    if (!meme()) return; noterEtat({ faits: { ...lireEtat().faits, [x.cle]: [x.e, n] } });
  }
  for (const cle of lireEtat().retraits) {
    const f = lireEtat().faits; if (!ici.has(cle) && f[cle]) await s.retirer(uid, cle, f[cle][1]); if (!meme()) return;
    e = lireEtat(); const { [cle]: _, ...reste } = e.faits; noterEtat({ faits: ici.has(cle) ? e.faits : reste, retraits: e.retraits.filter(y => y !== cle) });
  }
  noterEtat({ le: Date.now(), lourds: tout ? lourds : Math.max(lourds, lireEtat().lourds || 0) });
}

// ---- Retrouver ----
// Rien n'est effacé ni remplacé sur le téléphone. Coupé au milieu, le prochain essai reprend ce qui manque, et rien ne part vers le compte d'ici là.
export async function retrouver(uid, avance = () => {}) {
  const s = await S(), l = await s.liste(uid), meme = () => { if (uidGarde() !== uid) throw clair('Ce n’est plus le même compte.'); };
  const [ids, apart, affaires] = [await idsGardes(), new Set((await lireApart()).map(a => a.id)), lireStock(localStorage, 'pm-materiel')], vide = lireEtat().vide ?? (!(await lister()).length && !apart.size && !affaires), faits = {}; let n = 0, revenus = 0;
  noterEtat({ vide }); // un second essai garde la réponse du premier
  // Les réglages en dernier : ils parlent des séjours.
  for (const [cle, parts] of [...l].sort(([a], [b]) => (a === 'reglages') - (b === 'reglages'))) {
    avance(n++, l.size); const id = +cle.slice(1); faits[cle] = ['', parts]; if ((cle[0] === 's' && ids.has(id)) || (cle[0] === 'a' && apart.has(id))) continue;
    const x = await s.lire(uid, cle, parts); meme(); if (!objet(x)) continue;
    if (cle === 'reglages') for (const [k, v] of Object.entries(unirReglages(lireReglages(), x, vide))) { if (!ecrire(localStorage, `pm-${k}`, v)) throw clair('Il n’y a plus assez de place sur ce téléphone.'); }
    else if (!await (cle[0] === 's' ? garder(x) : garderApart(x))) throw clair('Il n’y a plus assez de place sur ce téléphone.');
    faits[cle] = [empreinte(JSON.stringify(x)), parts]; revenus++;
  }
  await rendreCles(uid); meme(); noterEtat({ oui: true, pret: true, vide: undefined, faits, le: Date.now() }); return revenus;
}
// À la connexion, avant d'entrer. Rend vrai si quelque chose est revenu : l'app doit alors se relire en entier.
export async function aRetrouver(uid) { const e = lireEtat(); if (e.pret || e.oui === false) return false; if (!await (await S()).existe(uid).catch(() => false)) return false; noterEtat({ oui: true, pret: false }); return true; }

// ---- La question, et le réglage ----
async function accepter() {
  await session(); const u = quiSuisJe(); if (!compteSur(u)) throw clair('Connecte-toi d’abord.'); const s = await S(); bloque = false;
  if (await s.existe(u.uid)) { noterEtat({ oui: true, pret: false }); await retrouver(u.uid); liens.compter(); } else { await s.ouvrir(u.uid); noterEtat({ oui: true, pret: true, faits: {}, retraits: [] }); }
  await lancer(true, true);
}
async function arreter() { const uid = quiSuisJe().uid; noterEtat({ oui: false }); try { await (encours || Promise.resolve()).catch(() => {}); await (await S()).effacer(uid); await oublierCles(uid); } catch (e) { noterEtat({ oui: true }); throw e; } noterEtat({ oui: false, pret: false, faits: {}, retraits: [], le: null, cles: null }); }
const bouton = (classe, id, texte, faire) => { const b = el('button', { type: 'button', class: classe, id, onclick: async () => { if (b.disabled) return; b.disabled = true; b.textContent = 'Un instant…'; try { await faire(); } catch (e) { dire(enClair(e)); } b.disabled = false; b.textContent = texte; } }, texte); return b; };
const explique = () => [el('p', {}, 'Garde dans ton compte une copie de tes séjours, activités, timbres, affaires et réglages, avec ta taille, ton sexe et ton sport. Si tu supprimes l’app ou changes de téléphone, tu te reconnectes et tout revient.'), el('p', { class: 'note' }, 'Personne d’autre ne les voit dans l’app. Tes traces montrent où tu marches : elles ne sont pas chiffrées de bout en bout, donc le gestionnaire d’Upfar pourrait techniquement les lire. Tu peux tout arrêter et effacer dans « Mon compte ».')];
function proposer() {
  const d = $('sauvegarde'); noterEtat({ demande: Date.now() });
  cadre(d, 'Ne perds rien', ...explique(), el('div', { class: 'rang pleins' }, bouton('principal', 'sauvegarde-oui', 'Sauvegarder', async () => { await accepter(); d.close(); dire('Tout est sauvegardé dans ton compte'); }), bouton('second', 'sauvegarde-non', 'Non merci', () => { noterEtat({ oui: false }); d.close(); }))); d.showModal();
}
// Dans « Mon compte ».
export function blocSauvegarde() {
  const e = lireEtat(), b = el('div', { class: 'bloc', id: 'ma-sauvegarde' }), refaire = () => b.replaceWith(blocSauvegarde()), quand = q => new Date(q).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  b.append(el('h3', {}, 'Ma sauvegarde'), ...(e.oui ? [el('p', {}, dit || (!e.pret ? 'Je n’ai pas encore tout retrouvé. Je réessaie dès qu’il y a du réseau.' : e.le ? `Dernière sauvegarde : ${quand(e.le)}.` : 'La première sauvegarde part dès qu’il y a du réseau.')), e.lourds ? el('p', { class: 'note' }, 'Un séjour est trop lourd pour être sauvegardé. Télécharge-le dans Réglages, « Mes données ».') : null, el('p', { class: 'note' }, coffre ? 'Tes groupes reviennent aussi sur cet iPhone. Sur un autre téléphone, rouvre leur lien d’invitation.' : 'Après une réinstallation, rouvre le lien d’invitation de tes groupes.'),
    pretOuvert ? el('p', { class: 'note', id: 'sauvegarde-prets' }, 'Tes messages et tes accords de prêt ne reviennent pas si tu supprimes l’app : ils sont chiffrés, et seul ce téléphone peut les lire.') : null,
    bouton('second', 'sauver-maintenant', 'Sauvegarder maintenant', async () => { await lancer(true, true); refaire(); }), el('details', { class: 'plus' }, el('summary', {}, 'Arrêter la sauvegarde'), el('p', {}, 'La copie dans ton compte est effacée. Tout reste sur ce téléphone.'), bouton('danger', 'arreter-sauvegarde', 'Arrêter et effacer la copie', async () => { await arreter(); refaire(); dire('Sauvegarde effacée'); }))]
    : [...explique(), bouton('second', 'activer-sauvegarde', 'Sauvegarder', async () => { await accepter(); refaire(); dire('Tout est sauvegardé dans ton compte'); })]).filter(Boolean)); return b;
}

// ---- Le tour de garde ----
const occupe = () => !!document.querySelector('dialog[open]') || document.body.classList.contains('sur-terrain') || document.documentElement.classList.contains('ferme') || !!enCours();
async function tour(tout) {
  await session(); const u = quiSuisJe(); if (!compteSur(u) || marche()) return; const e = lireEtat(); if (e.oui === false) return;
  if (e.oui == null) { if (await aRetrouver(u.uid)) return tour(true); if (!occupe() && lireStock(localStorage, 'pm-tuto') && Date.now() - (e.demande || 0) > REDEMANDER && ((await lister()).length || (await lireApart()).length || lireStock(localStorage, 'pm-materiel'))) proposer(); return; }
  if (!e.pret) { const n = await retrouver(u.uid); liens.compter(); if (n) dire('Tes données sont revenues', 'Actualiser', () => location.reload()); }
  await garderCles(u.uid).catch(() => {}); await sauver(tout);
}
// Un seul passage à la fois. `dur` : la personne attend la réponse, l'erreur lui est dite.
async function lancer(tout = false, dur = false) {
  clearTimeout(minuteur); minuteur = null; if (!dispo) return; if (encours) { await encours.catch(() => {}); }
  if (dur) { bloque = false; if (!navigator.onLine) throw clair('Pas de réseau. Réessaie plus tard.'); } else if (bloque || !navigator.onLine) return;
  const p = encours = tour(tout).then(() => { dit = ''; }, async err => {
    if (err.code === 'permission-denied' || err.code === 'resource-exhausted') bloque = true;
    // Arrêtée depuis un autre téléphone : ici aussi, et on le dit.
    if (err.code === 'permission-denied' && lireEtat().oui) { const uid = quiSuisJe()?.uid, la = uid && await S().then(s => s.existe(uid)).catch(() => null); if (la === false) { noterEtat({ oui: false, pret: false, faits: {}, retraits: [], cles: null }); await oublierCles(uid); err = clair('La sauvegarde a été arrêtée depuis un autre téléphone.'); } }
    dit = lireEtat().oui ? enClair(err) : ''; if (dur) throw err;
  }).finally(() => { if (encours === p) encours = null; }); return p;
}
const bientot = () => { if (dispo && uidGarde() && lireEtat().oui !== false) minuteur ??= setTimeout(() => { minuteur = null; if (marche()) return bientot(); lancer().catch(() => {}); }, ATTENTE); };
export function brancherSauvegarde(x) {
  liens = x; surChangement(bientot); addEventListener('online', () => lireEtat().oui && lancer(true).catch(() => {}));
  // L'app est quittée : ce qui attendait part tout de suite.
  document.addEventListener('visibilitychange', () => { if (document.hidden && minuteur && !marche()) lancer().catch(() => {}); });
}
export const veillerSauvegarde = () => { if (dispo && uidGarde() && navigator.onLine && !marche()) lancer(true).catch(() => {}); };
// L'écran d'entrée : tout revient avant d'ouvrir l'app.
export async function rapporter(uid, etat) { const n = await retrouver(uid, (i, sur) => { etat.textContent = `${nb(i + 1)} sur ${nb(sur)}`; }); await relireProfil().catch(() => {}); return n; }
