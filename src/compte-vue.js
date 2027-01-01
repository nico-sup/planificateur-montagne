// Le compte : la session, et la feuille « Mon compte » (profil, conseils, déconnexion). L'inscription et la connexion se font à la porte d'entrée (porte.js).
import { effacerMiennes } from './journal.js';
import { lireLien } from './groupe.js';
import { corpsGarde, estInvite, jeter, noterCorps, noterInvite, noterPortrait, noterProfil, noterPseudo, portraitGarde, profilGarde, pseudoGarde, ranger, reprendre, uidGarde } from './mien.js';
import { quitterNotifs } from './notifs-vue.js';
import { quitterRappels } from './rappels-vue.js';
import { dispo, enClair, serveur } from './nuage.js';
import { lesBloques } from './envoi-vue.js';
import { monPublic } from './public-vue.js';
import { cacher, partage } from './partage.js';
import { champPseudo } from './pseudo-vue.js';
import { en64 } from './public.js';
import { avecCorps, conseils, GENRES, niveauConseille, SPORTS, VIDE } from './profil.js';
import { noterEtat } from './sauvegarde.js';
import { enCours } from './sejour.js';
import { adopter, lister, oublier, rendre } from './stock.js';
import { ecrire, lireStock } from './stockage.js';
import { $, dire, el, picto } from './ui.js';
let moi = null, profil = dispo ? profilGarde() : null, pret = null, depart = false, liens = {};
export const monProfil = () => profil, quiSuisJe = () => moi;
// Connecté une fois, connecté pour de bon : l'app s'ouvre sans réseau et sans attendre le serveur. Un séjour en cours s'ouvre toujours, quoi qu'il arrive au compte.
// Une activité lancée compte autant qu'un séjour : perdre la session au milieu d'une course ne doit ni l'interrompre ni la laisser au compte suivant.
const activite = () => !!lireStock(localStorage, 'pm-activite'), enRoute = () => !!enCours() || activite();
export const dedans = () => !dispo || !!profil || !!enCours();
// `corps` : ce que la personne vient de répondre. Sinon, ce que ce téléphone sait déjà, et à défaut ce qu'un ancien compte avait laissé au serveur.
export const noter = (p, corps = null) => { if (p) { p = avecCorps(p, corps || corpsGarde()); if (corps || p.taille || p.genre || p.sport) noterCorps(p); } profil = p; noterProfil(p); $('ouvrir-moi').setAttribute('aria-label', p ? `Mon compte, ${p.prenom}` : 'Mon compte'); document.dispatchEvent(new Event('profil')); };
// Quelqu'un est là : il retrouve ses réglages et ses séjours, et eux seuls.
export async function accueillir(u) { moi = u; noterInvite(u.invite); if (reprendre(u.uid)) await adopter(u.uid); }
// On referme derrière soi : la page repart de zéro, rien de l'app ne reste à l'écran ni en mémoire.
function sortir(mot, tout = false) { depart = true; liens.efface(); if (tout) jeter(); else ranger(); ecrire(sessionStorage, 'pm-mot', mot); location.replace(location.pathname + location.search); }
// L'invité n'a rien pour se reconnecter : ses séjours sont rendus au téléphone au lieu d'être rangés à un nom perdu.
async function sortirInvite(mot) { depart = true; await rendre(uidGarde()); sortir(mot, true); }
// Ma photo n'est plus sur ce téléphone (reconnexion, app réinstallée) : elle revient du compte, sans attendre que « Mon compte » soit ouvert.
async function retrouverPortrait(s, uid) { if (portraitGarde()) return; const x = await s.compte.publicDe(uid); if (!x?.photo || depart || moi?.uid !== uid) return; noterPortrait(en64(x.photo)); document.dispatchEvent(new Event('portrait')); }
// La session est relue chez Firebase au premier besoin. Fermée là-bas (compte effacé, mot de passe changé), elle se ferme ici, sauf pendant un séjour ou une activité.
export const session = () => pret ??= serveur().then(s => new Promise(ok => { s.compte.suivre(async u => {
  if (depart) return; if (!u) { moi = null; if (profil && !enRoute() && estInvite()) await sortirInvite('Ton passage en invité est terminé. Tes séjours sont encore sur ce téléphone.'); else if (profil && !enRoute()) sortir('Ta connexion a expiré. Reconnecte-toi : tes séjours t’attendent.'); else ok(null); return; }
  await accueillir(u); try { const p = await s.compte.lireProfil(); if (p) noter(p); s.compte.monPseudo().then(p => { if (!p) return; noterPseudo(p); liens.releve?.(); return retrouverPortrait(s, u.uid); }).catch(() => {}); } catch { /* sans réseau : le profil gardé suffit */ } s.groupe.menage().catch(() => {}); ok(u);
}); })).catch(e => { pret = null; throw e; });
export const relireProfil = async () => { const p = await (await serveur()).compte.lireProfil(); if (p) noter(p); return p; };
export const champ = (nom, attrs, titre, aide) => el('label', {}, titre, el('input', { name: nom, ...attrs }), aide ? el('small', {}, aide) : null);
export const segments = (nom, liste, choisi) => el('div', { class: 'puces choix' }, liste.map(([k, t]) => el('label', {}, el('input', { type: 'radio', name: nom, value: k, checked: k === choisi }), el('span', {}, t))));
export const cadre = (d, titre, ...x) => { d.replaceChildren(el('div', { class: 'tete-feuille' }, el('h2', { id: `t-${d.id}` }, titre), el('button', { type: 'button', class: 'rond', 'aria-label': 'Fermer', onclick: () => d.close() }, picto('fermer'))), ...x.filter(Boolean)); };
// Un mot de passe qu'on peut relire avant de l'envoyer : moins d'erreurs avec des gants ou un petit clavier.
export function champPasse(neuf = false, aide = null) {
  const i = el('input', { name: 'passe', type: 'password', autocomplete: neuf ? 'new-password' : 'current-password', autocapitalize: 'none', spellcheck: 'false', id: `passe-${neuf ? 'neuf' : 'su'}` }), b = el('button', { type: 'button', class: 'rond', 'aria-pressed': 'false', 'aria-label': 'Montrer le mot de passe', onclick: () => { const vu = i.type === 'password'; i.type = vu ? 'text' : 'password'; b.setAttribute('aria-pressed', String(vu)); b.replaceChildren(picto(vu ? 'oeil-ferme' : 'oeil')); } }, picto('oeil'));
  return el('div', { class: 'champ secret' }, el('label', { for: i.id }, 'Mot de passe'), el('div', {}, i, b), aide);
}
const champsProfil = p => [
  champ('prenom', { autocomplete: 'given-name', maxlength: 30, required: true, value: p.prenom || null }, 'Prénom', 'Ton groupe et tes proches le verront.'),
  champ('taille', { inputmode: 'numeric', maxlength: 3, placeholder: '175', value: p.taille || null }, 'Taille en cm (facultatif)'),
  el('fieldset', {}, el('legend', {}, 'Tu es'), segments('genre', GENRES, p.genre || '')), el('fieldset', {}, el('legend', {}, 'Tu fais du sport'), segments('sport', SPORTS, p.sport || '')), el('p', { class: 'note' }, 'Taille, sexe et sport ne sont visibles que par toi.')];
const lireChamps = f => ({ prenom: f.elements.prenom.value, taille: f.elements.taille.value, genre: f.elements.genre.value, sport: f.elements.sport.value });
// Un formulaire : un bouton qui dit ce qu'il fait, et l'erreur juste au-dessus.
export function formulaire(champs, bouton, faire, classe = 'principal') {
  const souci = el('p', { class: 'alerte', role: 'alert', hidden: true }), b = el('button', { type: 'submit', class: classe }, bouton);
  return el('form', { class: 'pile', novalidate: true, onsubmit: async ev => { ev.preventDefault(); if (b.disabled) return; b.disabled = true; b.textContent = 'Un instant…'; souci.hidden = true; try { await faire(ev.target); } catch (e) { souci.replaceChildren(enClair(e), ...(e.suite ? [' ', e.suite] : [])); souci.hidden = false; souci.scrollIntoView({ block: 'nearest' }); } finally { b.disabled = false; b.textContent = bouton; } } }, champs, souci, b);
}
// Dans l'application installée, un lien reçu par message s'ouvre dans le navigateur : on peut aussi le coller ici.
export function collerLien() { return el('details', { class: 'plus' }, el('summary', {}, 'J’ai reçu un lien'), formulaire([champ('lien', { inputmode: 'url', autocomplete: 'off', spellcheck: 'false' }, 'Colle le lien reçu')], 'Ouvrir', async f => { const l = lireLien(f.elements.lien.value); if (!l) throw Object.assign(new Error('Ce lien n’est pas complet. Copie-le en entier.'), { clair: true }); if ($('moi').open) $('moi').close(); liens.ouvrir(l); }, 'second')); }
// L'adresse reste facile à corriger tant qu'on s'en souvient : on dit clairement si elle n'est pas confirmée.
function adresse() {
  const boite = el('div', { class: 'adresse' }, el('p', { class: 'note' }, moi?.email || '')); if (!moi || moi.sur) return boite;
  const b = el('button', { type: 'button', class: 'lien', onclick: async () => { b.disabled = true; try { const c = (await serveur()).compte; if (await c.confirmee()) { moi = { ...moi, sur: true }; montrerCompte(); return dire('Adresse confirmée'); } await c.confirmer(); dire('E-mail envoyé. Regarde aussi dans les indésirables'); } catch (e) { dire(enClair(e)); } b.disabled = false; } }, 'Renvoyer l’e-mail');
  boite.append(el('p', { class: 'note' }, 'Adresse pas encore confirmée. Touche le lien de l’e-mail reçu : sans elle, impossible de changer un mot de passe oublié. ', b)); return boite;
}
// Mon pseudo. Les comptes d'avant n'en ont pas : on le propose, sans rien bloquer.
function monPseudo() {
  const p = pseudoGarde(), choix = (mot, bouton) => { const c = champPseudo(); return [el('p', {}, mot), formulaire([c.boite], bouton, async () => { noterPseudo(await (await serveur()).compte.choisirPseudo(await c.lire())); montrerCompte(); $('moi').scrollTop = 0; dire(`Ton pseudo : @${pseudoGarde()}`); })]; };
  return p ? el('details', { class: 'plus', id: 'mon-pseudo' }, el('summary', {}, 'Mon pseudo : ', el('strong', { class: 'arobase', translate: 'no' }, `@${p}`)), ...choix('Change-le quand tu veux. L’ancien redevient libre pour les autres.', 'Changer mon pseudo'))
    : el('div', { class: 'bloc', id: 'mon-pseudo' }, el('h3', {}, 'Choisis ton pseudo'), ...choix('Il est à toi seul : dans un groupe, on te reconnaît même s’il y a plusieurs personnes du même prénom.', 'Prendre ce pseudo'));
}
// L'invité : ce qu'il a, ce qu'il risque de perdre, et comment le garder.
function blocsInvite(marche) {
  const garder = el('div', { class: 'bloc', id: 'garder-invite' }, el('h3', {}, 'Créer mon compte'), el('p', {}, 'Tu gardes tes séjours et tes groupes. Tes séjours, activités, traces, affaires et réglages, avec ta taille, ton sexe et ton sport, seront sauvegardés automatiquement dans ton compte. Tu peux arrêter dans « Mon compte ».'), formulaire([champ('email', { type: 'email', autocomplete: 'email', inputmode: 'email', spellcheck: 'false', autocapitalize: 'none' }, 'Adresse e-mail'), champPasse(true, el('small', {}, '10 caractères au moins. Trois mots sans rapport font un bon mot de passe.'))], 'Créer mon compte', async f => {
    const email = f.elements.email.value.trim(); if (!email) throw Object.assign(new Error('Il manque ton adresse e-mail.'), { clair: true }); const c = (await serveur()).compte; await accueillir(await c.garderInvite(email, f.elements.passe.value)); c.confirmer().catch(() => {}); noterEtat({ info: true }); montrerCompte(); $('moi').scrollTop = 0; dire('Compte créé, tout est gardé'); }));
  return [garder, marche ? null : el('details', { class: 'plus', id: 'quitter-invite' }, el('summary', {}, 'Quitter le mode invité'), el('p', {}, 'Tu sors de tes groupes, ceux que tu as créés s’arrêtent pour tout le monde, et ta position s’efface. Tes séjours restent sur ce téléphone.'), formulaire([], 'Quitter', async () => { depart = true; try { await (await serveur()).compte.supprimer(); } catch (e) { depart = false; throw e; } $('moi').close(); await sortirInvite('À bientôt. Tes séjours restent sur ce téléphone.'); }, 'danger'))];
}
function montrerCompte() {
  const d = $('moi'), p = profil || VIDE, l = conseils(p), n = niveauConseille(p.sport), marche = enRoute(), invite = !!moi?.invite;
  const effacer = el('details', { class: 'plus' }, el('summary', {}, 'Effacer mon compte'), el('p', {}, 'Tout disparaît : ton profil, ton pseudo, ta photo, tes positions, les groupes que tu as créés, ta sauvegarde, et tes séjours sur ce téléphone. Pour garder tes séjours, télécharge-les d’abord dans Réglages, « Mes données ».'), formulaire([champPasse()], 'Tout effacer', async f => { depart = true; try { await (await serveur()).compte.supprimer(f.elements.passe.value); await quitterNotifs(); await quitterRappels(); await liens.oublierCles(); } catch (e) { depart = false; throw e; } for (const s of await lister()) await oublier(s.id); await effacerMiennes(); d.close(); sortir('Ton compte est effacé.', true); }, 'danger'));
  const partir = el('button', { type: 'button', class: 'second', id: 'me-deconnecter', onclick: async ev => { ev.currentTarget.disabled = true; await quitterCompte(); sortir('À bientôt. Tes séjours restent rangés ici, pour ta prochaine connexion.'); } }, 'Me déconnecter');
  cadre(d, p.prenom || 'Mon compte', invite ? el('p', { class: 'note' }, 'Tu es en invité : tout marche, mais seulement sur ce téléphone.') : adresse(), invite || !moi ? null : monPseudo(), invite || !moi || !pseudoGarde() ? null : monPublic(), invite || !moi || !pseudoGarde() ? null : lesBloques(), invite || !moi ? null : liens.sauvegarde(), formulaire(champsProfil(p), 'Enregistrer', async f => { const x = lireChamps(f); noter(await (await serveur()).compte.ecrireProfil({ prenom: x.prenom, groupes: (await relireProfil())?.groupes || [] }), x); montrerCompte(); dire('Profil enregistré'); }),
    l.length ? el('div', { class: 'bloc' }, el('h3', {}, 'Pour ton sac'), el('ul', {}, l.map(x => el('li', {}, x)))) : null,
    n != null ? el('div', { class: 'bloc' }, el('h3', {}, 'Ton allure de départ'), el('p', {}, 'Un réglage prudent d’après ta fréquence de sport. Ta forme en montagne peut être différente : corrige-le après une première sortie.'), el('button', { type: 'button', class: 'second', id: 'regler-allure', onclick: () => { liens.regler(n); d.close(); } }, 'Régler ma recherche')) : null,
    collerLien(), ...(invite ? blocsInvite(marche) : []),
    // Règle : pendant un séjour, on ne se déconnecte pas. Se reconnecter demande du réseau, et là-haut il n'y en a pas.
    ...(marche ? [el('div', { class: 'avis', id: 'compte-en-marche' }, el('strong', {}, enCours() ? 'Séjour en cours : tu restes connecté' : 'Activité en cours : tu restes connecté'), el('p', {}, enCours() ? 'Se reconnecter demande du réseau. Pour te déconnecter ou effacer ton compte, termine d’abord ton séjour.' : 'Se reconnecter demande du réseau. Pour te déconnecter ou effacer ton compte, termine d’abord ton activité.'))] : invite ? [] : [effacer, partir])); if (!d.open) d.showModal();
}
// Ma position disparaît du serveur, puis la session se ferme. Sans réseau, on n'attend pas.
export const quitterCompte = () => { depart = true; return dispo && (profil || moi) ? Promise.race([Promise.all([partage() ? cacher().catch(() => {}) : null, quitterNotifs(), quitterRappels()]).then(serveur).then(s => s.compte.deconnecter()), new Promise(ok => setTimeout(ok, 5000))]).catch(() => {}) : Promise.resolve(); };
// `ensuite` : ce que la personne voulait faire. Sans session, elle passe par la porte, puis reprend là.
export async function ouvrirCompte(ensuite = null, pourquoi = '') {
  const d = $('moi'); let ferme = false; cadre(d, 'Mon compte', el('p', { role: 'status' }, 'Connexion…')); if (!d.open) d.showModal(); d.addEventListener('close', () => { ferme = true; }, { once: true });
  try { await session(); } catch (e) { cadre(d, 'Mon compte', el('p', { class: 'alerte' }, enClair(e))); return; }
  if (ferme) return; if (moi && profil) { if (ensuite) { d.close(); ensuite(); } else montrerCompte(); return; } d.close(); liens.porte({ pourquoi, ensuite, ecran: moi ? (moi.invite ? 'invite' : 'prenom') : profil ? 'connecter' : 'accueil' });
}
// Un moment après l'ouverture, avec du réseau : le compte existe-t-il encore ? Jamais pendant un séjour.
export const verifierSession = () => { if (dispo && profil && navigator.onLine && !enRoute()) session().catch(() => {}); };
export function brancherCompte(x) { liens = x; if (!dispo) return; document.body.classList.add('avec-compte'); $('ouvrir-moi').hidden = false; $('ouvrir-moi').addEventListener('click', () => { $('reglages').close(); ouvrirCompte(); }); $('moi').addEventListener('click', ev => { if (ev.target === $('moi')) $('moi').close(); }); if (profil) noter(profil); }
export { uidGarde };
