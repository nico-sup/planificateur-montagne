// La porte d'entrée. Tant qu'on n'est entré ni avec un compte, ni en invité, l'app ne montre rien : ni séjours, ni carte, ni recherche.
// Restent ouverts sans compte : le bouton SOS, et le lien de suivi des proches.
import { accueillir, champ, champPasse, collerLien, formulaire, noter, relireProfil, segments, session } from './compte-vue.js';
import { noterPseudo, pseudoGarde } from './mien.js';
import { ouvrirConditions, ouvrirConfidentialite } from './confidentialite-reglage.js';
import { enClair, serveur } from './nuage.js';
import { champPseudo } from './pseudo-vue.js';
import { faiblesse, GENRES, SPORTS, VIDE } from './profil.js';
import { noterEtat } from './sauvegarde.js';
import { aRetrouver, bientot, rapporter } from './sauvegarde-vue.js';
import { sansCompte } from './stock.js';
import { ecrire, lireStock } from './stockage.js';
import { choixThemes } from './themes-vue.js';
import { tutoAVoir } from './tuto.js';
import { $, el, km, picto } from './ui.js';
const racine = document.documentElement, calme = () => matchMedia('(prefers-reduced-motion:reduce)').matches, attendre = ms => new Promise(ok => setTimeout(ok, ms));
// Le compte d'abord, puis le profil. Les réponses restent en mémoire jusqu'au dernier bouton ; A_FINIR retient qu'un compte attend encore son profil, si l'app est fermée au milieu.
const R = { ...VIDE, mode: 'refuge', personnes: 2, email: '', pseudo: '' };
const A_FINIR = 'pm-a-finir';
let o = null, ici = '', anime = 0, ou = 0;
export const fermee = () => racine.classList.contains('ferme');

// ---- Le sentier du décor : on monte d'un cran à chaque réponse ----
const voie = () => $('porte').querySelector('.voie'), trait = () => voie().querySelector('.fait');
function placer(t) { ou = t; const l = trait(), L = l.getTotalLength(), p = l.getPointAtLength(L * t); l.style.strokeDasharray = `${L * t} ${L}`; voie().querySelector('.grimpeur').setAttribute('transform', `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`); }
function monter(t) { cancelAnimationFrame(anime); voie().querySelectorAll('.halte').forEach((h, i, l) => h.classList.toggle('passee', t >= i / (l.length - 1) - .01)); const de = ou, debut = performance.now(); if (calme() || Math.abs(t - de) < .001) return placer(t); const pas = m => { const k = Math.min(1, (m - debut) / 700), e = 1 - (1 - k) ** 3; placer(de + (t - de) * e); if (k < 1) anime = requestAnimationFrame(pas); }; anime = requestAnimationFrame(pas); }

// ---- Les écrans ----
const ETAPES = ['compte', 'prenom', 'pseudo', 'toi', 'sport', 'sejours', 'theme'];
const suite = f => el('button', { type: 'submit', class: 'principal' }, f || 'Continuer');
function poser(nom, titre, contenu, { retour = null, t = 0 } = {}) {
  const n = ETAPES.indexOf(nom), h = el('h2', { id: 't-porte', tabindex: '-1' }, titre), avant = ici; ici = nom;
  $('feuille-porte').dataset.ecran = nom;
  $('feuille-porte').replaceChildren(...[retour ? el('div', { class: 'fil-porte' }, el('button', { type: 'button', class: 'rond', 'aria-label': 'Revenir en arrière', onclick: retour }, picto('retour', 24)), n >= 0 ? el('span', { class: 'note' }, `Étape ${n + 1} sur ${ETAPES.length}`) : null) : null, h, ...contenu].filter(Boolean));
  // Ni deux-points ni point d'interrogation seuls en début de ligne.
  for (const w = document.createTreeWalker($('feuille-porte'), NodeFilter.SHOW_TEXT); w.nextNode();) w.currentNode.data = w.currentNode.data.replace(/ (?=[:?!;»])|(?<=«) /g, '\u00a0');
  monter(n >= 0 ? n / ETAPES.length : t); if (!avant || avant === nom) return; $('porte').scrollTop = 0; $('feuille-porte').scrollTop = 0; const c = matchMedia('(pointer:fine)').matches && $('feuille-porte').querySelector('input:not([type=radio],[type=range])'); (c || h).focus({ preventScroll: true });
}
const etape = (nom, titre, contenu, garder, avant, bouton) => poser(nom, titre, [el('form', { class: 'pile', novalidate: true, onsubmit: ev => { ev.preventDefault(); const f = ev.target; if (garder(f) === false) return; aller(ETAPES[ETAPES.indexOf(nom) + 1]); } }, contenu, suite(bouton))], { retour: () => aller(avant) });
const cartes = (nom, liste, choisi) => el('div', { class: 'cartes-choix' }, liste.map(([k, t, note]) => el('label', {}, el('input', { type: 'radio', name: nom, value: k, checked: k === choisi }), el('span', {}, el('strong', {}, t), note ? el('small', {}, note) : null))));
const enInvite = premier => el('button', { type: 'button', class: premier ? 'principal' : 'second', id: 'porte-invite', onclick: () => aller('invite') }, premier ? 'Rejoindre en invité' : 'Continuer en invité');
const ECRANS = {
  async accueil() {
    const mot = lireStock(sessionStorage, 'pm-mot'), invite = !!lireStock(sessionStorage, 'pm-invitation'); ecrire(sessionStorage, 'pm-mot', null); const n = await sansCompte(); if (!o) return;
    const phrase = o.pourquoi || (invite ? 'On t’invite dans un groupe. Ton prénom suffit, et le séjour s’ouvre.' : n ? `${n > 1 ? `${n} séjours sont` : 'Un séjour est'} déjà sur ce téléphone. Crée ton compte : tu ${n > 1 ? 'les' : 'le'} retrouves derrière, rangé${n > 1 ? 's' : ''} à ton nom.` : '');
    poser('accueil', invite && !o.pourquoi ? 'On t’attend là-haut' : 'On part quand ?', [mot ? el('p', { class: 'avis', role: 'status' }, mot) : null, navigator.onLine ? null : el('p', { class: 'alerte' }, 'Pas de réseau. La première connexion en demande, les suivantes non. Le bouton SOS marche déjà.'), phrase ? el('p', {}, phrase) : null,
      el('div', { class: 'pile serree' }, invite ? enInvite(true) : null, el('button', { type: 'button', class: invite ? 'second' : 'principal', id: 'porte-creer', onclick: () => aller('compte') }, 'Créer mon compte'), el('button', { type: 'button', class: 'second', id: 'porte-connecter', onclick: () => aller('connecter') }, 'J’ai déjà un compte'), invite ? null : enInvite(false)), o.ensuite ? null : collerLien()]);
  },
  // Sans compte : un prénom, rien d'autre. Mêmes droits dans un groupe, sur ce téléphone seulement.
  invite: () => poser('invite', 'Comment tu t’appelles ?', [formulaire([champ('prenom', { autocomplete: 'given-name', autocapitalize: 'words', maxlength: 30, enterkeyhint: 'go', value: R.prenom || null }, 'Prénom', 'C’est le seul nom que ton groupe et tes proches verront.')], 'Entrer en invité', async f => {
    R.prenom = f.elements.prenom.value.trim(); const c = (await serveur()).compte, p = await c.entrerInvite({ prenom: R.prenom }); await accueillir(await c.qui()); noter(p); session().catch(() => {}); await entrer(true);
  }), el('p', { class: 'note' }, 'Ni e-mail, ni mot de passe. Ta position n’est envoyée que si tu la partages. Tes groupes ne vivent que sur ce téléphone : tu pourras créer un compte plus tard pour tout garder.'), accord()], { retour: () => aller('accueil'), t: .5 }),
  prenom: () => etape('prenom', 'Comment tu t’appelles ?', [el('p', {}, 'Ton compte est créé. Il reste ton profil.'), champ('prenom', { autocomplete: 'given-name', autocapitalize: 'words', maxlength: 30, enterkeyhint: 'next', value: R.prenom || null }, 'Prénom', 'Ton groupe et tes proches le verront.'), el('p', { class: 'alerte', role: 'alert', id: 'sans-prenom', hidden: true }, 'Écris ton prénom pour continuer.')], f => { R.prenom = f.elements.prenom.value.trim(); $('sans-prenom').hidden = !!R.prenom; if (!R.prenom) f.elements.prenom.focus(); return !!R.prenom; }, 'partir'),
  // Revenir avant le prénom, c'est changer de compte : celui-ci garde son adresse, et son profil se finira à la prochaine connexion.
  async partir() { ecrire(localStorage, A_FINIR, null); noterPseudo(null); R.pseudo = ''; await serveur().then(s => s.compte.deconnecter()).catch(() => {}); if (o) aller('accueil'); },
  // Le prénom peut être le même que celui d'un autre, pas le pseudo. Il est réservé tout de suite.
  pseudo() { const c = champPseudo(R.pseudo || pseudoGarde() || ''); poser('pseudo', 'Choisis ton pseudo', [el('p', {}, 'Il est à toi seul : tes amis te reconnaissent, même s’il y a plusieurs personnes du même prénom.'), formulaire([c.boite], 'Continuer', async () => { R.pseudo = await c.lire(); await reserver(); aller('toi'); })], { retour: () => aller('prenom') }); },
  toi() {
    const lu = el('output', { class: 'grand-lu', for: 'taille-porte' }), batons = el('p', { class: 'note', 'aria-live': 'polite' }), r = el('input', { type: 'range', id: 'taille-porte', name: 'taille', min: 120, max: 220, step: 1, value: R.taille || 172, class: 'regle' }), non = el('input', { type: 'checkbox', name: 'sans', checked: R.taille === null && R.vuTaille });
    const maj = () => { r.disabled = non.checked; r.style.setProperty('--r', (r.value - 120) / 100); r.setAttribute('aria-valuetext', `${r.value} centimètres`); lu.textContent = non.checked ? '–' : `${Math.floor(r.value / 100)} m ${String(r.value % 100).padStart(2, '0')}`; batons.textContent = non.checked ? 'Sans ta taille, l’app ne te conseille pas de longueur de bâtons.' : `Tes bâtons : autour de ${Math.round(r.value * .7 / 5) * 5} cm.`; };
    r.addEventListener('input', maj); non.addEventListener('change', maj); maj();
    etape('toi', `Salut ${R.prenom}`, [el('div', { class: 'champ' }, el('label', { for: 'taille-porte' }, 'Ta taille'), lu, r, batons, el('label', { class: 'case' }, non, 'Je préfère ne pas la donner')), el('fieldset', { class: 'champ' }, el('legend', {}, 'Tu es'), segments('genre', GENRES, R.genre), el('p', { class: 'note' }, 'Sert à choisir ton sac de couchage. Personne d’autre ne voit ces réponses.'))], f => { R.vuTaille = true; R.taille = non.checked ? null : +r.value; R.genre = f.elements.genre.value; }, 'pseudo');
  },
  sport: () => etape('sport', 'Tu fais du sport ?', [cartes('sport', SPORTS.map(([k, t]) => { const [n, a, b] = o.allure(k); return [k, t, `Niveau ${n.toLowerCase()}, ${km(a)} à ${km(b)} km par jour`]; }), R.sport), el('p', { class: 'note' }, 'L’app part prudente. Tu changes de niveau quand tu veux, pour chaque séjour.')], f => { R.sport = f.elements.sport.value; }, 'toi'),
  sejours() {
    const i = el('input', { id: 'combien', name: 'personnes', type: 'number', inputmode: 'numeric', min: 1, max: 20, value: R.personnes }), pas = d => () => { i.value = Math.min(20, Math.max(1, (+i.value || 1) + d)); };
    etape('sejours', 'Tes séjours, en général', [el('fieldset', { class: 'champ' }, el('legend', {}, 'Où aimes-tu dormir ?'), cartes('mode', [['refuge', 'En refuge', 'Sac léger, repas chaud, réservation à prévoir'], ['tente', 'Sous la tente', 'Au camping ou près d’un refuge, là où c’est permis'], ['mixte', 'Les deux', 'Selon ce que le parcours permet']], R.mode)), el('div', { class: 'champ' }, el('label', { for: 'combien' }, 'Vous partez à combien ?'), el('div', { class: 'pas' }, el('button', { type: 'button', 'aria-label': 'Une personne de moins', onclick: pas(-1) }, '−'), i, el('button', { type: 'button', 'aria-label': 'Une personne de plus', onclick: pas(1) }, '+')))], f => { R.mode = f.elements.mode.value; R.personnes = Math.min(20, Math.max(1, Math.round(+i.value) || 2)); }, 'sport');
  },
  theme: () => poser('theme', 'Choisis tes couleurs', [choixThemes(), el('p', { class: 'note' }, 'Regarde le décor changer. Tu pourras revenir dessus dans les réglages.'), formulaire([], 'Terminer', async () => {
    const c = (await serveur()).compte, p = await c.ecrireProfil(R); await accueillir(await c.qui()); if (R.pseudo) noterPseudo(R.pseudo); noter(p, R); noterEtat({ info: true }); ecrire(localStorage, A_FINIR, null); session().catch(() => {}); await entrer(true);
  })], { retour: () => aller('sejours') }),
  compte() {
    const juge = el('small', { class: 'juge', 'aria-live': 'polite' }, '10 caractères au moins. Trois mots sans rapport font un bon mot de passe.');
    const f = formulaire([champ('email', { type: 'email', autocomplete: 'email', inputmode: 'email', spellcheck: 'false', autocapitalize: 'none', value: R.email || null }, 'Adresse e-mail'), champPasse(true, juge)], 'Créer mon compte', async f => {
      const email = f.elements.email.value.trim(), passe = f.elements.passe.value; R.email = email; if (!email) throw Object.assign(new Error('Il manque ton adresse e-mail.'), { clair: true });
      const c = (await serveur()).compte; try { await c.inscrire(email, passe); } catch (e) { if (e.code === 'auth/email-already-in-use') throw Object.assign(new Error('Un compte existe déjà avec cette adresse.'), { clair: true, suite: el('button', { type: 'button', class: 'lien', onclick: () => aller('connecter') }, 'Me connecter') }); throw e; }
      ecrire(localStorage, A_FINIR, '1'); noterPseudo(null); c.confirmer().catch(() => {}); aller('prenom');
    }); f.addEventListener('input', ev => { if (ev.target.name === 'email') R.email = ev.target.value.trim(); if (ev.target.name !== 'passe') return; const x = faiblesse(ev.target.value, R.email, R.prenom); juge.textContent = x || 'Bon mot de passe.'; juge.classList.toggle('bon', !x); });
    poser('compte', 'Crée ton compte', [f, el('p', { class: 'note', id: 'info-compte-neuf' }, 'Tes séjours, activités, traces, affaires et réglages, avec ta taille, ton sexe et ton sport, sont sauvegardés automatiquement dans ton compte. Tu peux arrêter dans « Mon compte ».'), el('p', { class: 'note' }, 'Ton compte est gardé chez Google (Firebase). Ta taille, ton sexe et ton sport ne sont visibles que par toi. Ton pseudo est visible par tes groupes. Séjours partagés et positions sont chiffrés. Tu effaces tout quand tu veux, dans « Mon compte ».'), accord()], { retour: () => aller('accueil') });
  },
  connecter() {
    const f = formulaire([champ('email', { type: 'email', autocomplete: 'username', inputmode: 'email', spellcheck: 'false', autocapitalize: 'none', value: R.email || null }, 'Adresse e-mail'), champPasse(), el('button', { type: 'button', class: 'lien', id: 'passe-oublie', onclick: () => { R.email = f.elements.email.value.trim(); aller('oublie'); } }, 'Mot de passe oublié')], 'Me connecter', async f => {
      R.email = f.elements.email.value.trim(); const c = (await serveur()).compte; await c.connecter(R.email, f.elements.passe.value); if (await c.lireProfil()) { await accueillir(await c.qui()); session().catch(() => {}); await relireProfil(); ecrire(localStorage, A_FINIR, null); const { uid } = await c.qui(); return await aRetrouver(uid) ? retour(uid) : entrer(false); }
      // Compte créé, mais profil jamais fini : on reprend les questions.
      ecrire(localStorage, A_FINIR, '1'); noterPseudo(await c.monPseudo().catch(() => null)); aller('prenom');
    }); poser('connecter', 'Te revoilà', [lireMot(), o.pourquoi ? el('p', {}, o.pourquoi) : null, f], { retour: () => aller('accueil'), t: .5 });
  },
  oublie: () => poser('oublie', 'Mot de passe oublié', [el('p', {}, 'Écris ton adresse : tu reçois un lien pour en choisir un nouveau.'), formulaire([champ('email', { type: 'email', autocomplete: 'username', inputmode: 'email', spellcheck: 'false', autocapitalize: 'none', value: R.email || null }, 'Adresse e-mail')], 'Recevoir le lien', async f => { R.email = f.elements.email.value.trim(); if (!R.email) throw Object.assign(new Error('Il manque ton adresse e-mail.'), { clair: true }); await (await serveur()).compte.oublie(R.email); ecrire(sessionStorage, 'pm-mot', 'Si un compte existe avec cette adresse, un e-mail vient de partir. Regarde aussi dans les indésirables.'); aller('connecter'); })], { retour: () => aller('connecter'), t: .5 }),
};
// Pris entre-temps : on le dit, et la personne en choisit un autre. Pour tout autre souci, on continue : « Mon compte » le proposera à nouveau.
const reserver = async () => { try { noterPseudo(await (await serveur()).compte.choisirPseudo(R.pseudo)); } catch (e) { if (e.code === 'pris') throw e; R.pseudo = ''; } };
// L'app a été fermée entre le compte et la fin du profil : on reprend là, sans redemander le mot de passe.
async function reprendreProfil(x) { try { const c = (await serveur()).compte, p = await c.monPseudo(), u = await c.qui(); if (!u || u.invite || o !== x || ici !== 'accueil') return; noterPseudo(p); aller('prenom'); } catch { /* sans réseau ou déconnecté : l'écran d'entrée suffit */ } }
// L'âge et les règles, dits avant d'entrer.
const accord = () => el('p', { class: 'note', id: 'accord-entree' }, 'Dès 15 ans. En entrant, tu acceptes les conditions d’utilisation. ', el('button', { type: 'button', class: 'lien', onclick: ouvrirConditions }, 'Lire les conditions'), ' ', el('button', { type: 'button', class: 'lien', onclick: ouvrirConfidentialite }, 'Lire la confidentialité'));
const lireMot = () => { const m = lireStock(sessionStorage, 'pm-mot'); ecrire(sessionStorage, 'pm-mot', null); return m ? el('p', { class: 'avis', role: 'status' }, m) : null; };
const aller = nom => ECRANS[nom]();

// L'app vient d'être réinstallée : ce que le compte gardait revient, puis la page se relit en entier.
async function retour(uid) {
  const x = o, etat = el('p', { role: 'status', class: 'note' }, 'Un instant…'); poser('retour', 'Je retrouve tes affaires', [el('p', {}, 'Tes séjours, tes activités, tes timbres et tes réglages reviennent. Garde l’app ouverte.'), etat], { t: .8 });
  try { const n = await rapporter(uid, etat); if (o !== x) return; return n ? location.reload() : entrer(false); } catch (e) { if (o !== x) return; poser('retour', 'Tout n’est pas encore revenu', [el('p', { class: 'alerte', role: 'alert' }, enClair(e)), el('p', {}, 'Rien n’est perdu : ta sauvegarde est toujours dans ton compte.'), el('div', { class: 'pile serree' }, el('button', { type: 'button', class: 'principal', onclick: () => retour(uid) }, 'Réessayer'), el('button', { type: 'button', class: 'second', onclick: () => entrer(false) }, 'Entrer, et réessayer plus tard'))], { t: .8 }); }
}
async function entrer(neuf) {
  const x = o; monter(1); if (neuf && !x.retour) tutoAVoir(); if (neuf) poser('bienvenue', `Bienvenue, ${R.prenom}`, [el('p', {}, 'Tout est réglé. En route.')], { t: 1 }); await attendre(calme() ? 300 : neuf ? 1700 : 750);
  if (o !== x) return; fermer(); x.entrer(neuf ? { ...R } : null); bientot();
}
function fermer() { racine.classList.remove('ferme'); $('feuille-porte').replaceChildren(); ici = ''; o = null; scrollTo(0, 0); }
// `retour` : ce qu'il y avait avant, quand la porte s'ouvre par-dessus un séjour en cours.
export function ouvrirPorte(x) { o = x; racine.classList.add('ferme'); $('quitter-porte').hidden = !x.retour; placer(0); const pose = aller(x.ecran || 'accueil'); if (!x.ecran && lireStock(localStorage, A_FINIR)) Promise.resolve(pose).then(() => reprendreProfil(x)); }
export const laisserPorte = fermer;
export function brancherPorte(sos) { $('sos-porte').addEventListener('click', sos); $('quitter-porte').append(picto('fermer')); $('quitter-porte').addEventListener('click', () => { const r = o?.retour; ecrire(sessionStorage, 'pm-invitation', null); fermer(); r?.(); }); addEventListener('online', () => ici === 'accueil' && aller('accueil')); addEventListener('offline', () => ici === 'accueil' && aller('accueil')); }
