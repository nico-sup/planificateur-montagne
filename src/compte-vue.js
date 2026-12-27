// La feuille « Mon compte » : inscription, connexion, profil. Le compte reste facultatif, l'app marche entière sans lui.
import { lireLien } from './groupe.js';
import { dispo, enClair, serveur } from './nuage.js';
import { conseils, GENRES, niveauConseille, SPORTS, VIDE } from './profil.js';
import { enCours } from './sejour.js';
import { ecrire, lireStock } from './stockage.js';
import { $, dire, el, picto } from './ui.js';
const CLE = 'pm-profil'; let moi = null, profil = null, suite = null, pret = null, liens = {}; try { profil = JSON.parse(lireStock(localStorage, CLE)); } catch { /* premier passage */ }
export const monProfil = () => profil, quiSuisJe = () => moi;
const noter = p => { profil = p; ecrire(localStorage, CLE, p ? JSON.stringify(p) : null); $('ouvrir-moi').setAttribute('aria-label', p ? `Mon compte, ${p.prenom}` : 'Mon compte'); };
// La session n'est relue qu'au premier besoin : l'ouverture de l'app n'attend jamais le serveur.
export const session = () => pret ??= serveur().then(s => new Promise(ok => { s.compte.suivre(async u => { moi = u; if (u) { try { const p = await s.compte.lireProfil(); if (p) noter(p); } catch { /* sans réseau : le profil gardé suffit */ } s.groupe.menage().catch(() => {}); } else noter(null); ok(u); }); })).catch(e => { pret = null; throw e; });
export const relireProfil = async () => { const p = await (await serveur()).compte.lireProfil(); if (p) noter(p); return p; };
const champ = (nom, attrs, titre, aide) => el('label', {}, titre, el('input', { name: nom, ...attrs }), aide ? el('small', {}, aide) : null);
const segments = (nom, liste, choisi) => el('div', { class: 'puces choix' }, liste.map(([k, t]) => el('label', {}, el('input', { type: 'radio', name: nom, value: k, checked: k === choisi }), el('span', {}, t))));
const cadre = (d, titre, ...x) => { d.replaceChildren(el('div', { class: 'tete-feuille' }, el('h2', { id: `t-${d.id}` }, titre), el('button', { type: 'button', class: 'rond', 'aria-label': 'Fermer', onclick: () => d.close() }, picto('fermer'))), ...x.filter(Boolean)); };
export { cadre };
const champsProfil = p => [
  champ('prenom', { autocomplete: 'given-name', maxlength: 30, required: true, value: p.prenom || null }, 'Prénom', 'C’est le seul nom que ton groupe et tes proches verront.'),
  champ('taille', { inputmode: 'numeric', maxlength: 3, placeholder: '175', value: p.taille || null }, 'Taille en cm (facultatif)'),
  el('fieldset', {}, el('legend', {}, 'Tu es'), segments('genre', GENRES, p.genre || '')), el('fieldset', {}, el('legend', {}, 'Tu fais du sport'), segments('sport', SPORTS, p.sport || ''))];
const lireChamps = f => ({ prenom: f.elements.prenom.value, taille: f.elements.taille.value, genre: f.elements.genre.value, sport: f.elements.sport.value });
// Un formulaire : un bouton qui dit ce qu'il fait, et l'erreur juste au-dessus.
function formulaire(champs, bouton, faire, classe = 'principal') {
  const souci = el('p', { class: 'alerte', role: 'alert', hidden: true }), b = el('button', { type: 'submit', class: classe }, bouton);
  return el('form', { class: 'pile', novalidate: true, onsubmit: async ev => { ev.preventDefault(); if (b.disabled) return; b.disabled = true; b.textContent = 'Un instant…'; souci.hidden = true; try { await faire(ev.target); } catch (e) { souci.textContent = enClair(e); souci.hidden = false; souci.scrollIntoView({ block: 'nearest' }); } finally { b.disabled = false; b.textContent = bouton; } } }, champs, souci, b);
}
const apres = () => { const f = suite; suite = null; if (f) { $('moi').close(); f(); } else montrerCompte(); };
const email = () => champ('email', { type: 'email', autocomplete: 'email', inputmode: 'email', spellcheck: 'false', autocapitalize: 'none' }, 'Adresse e-mail'), passe = neuf => champ('passe', { type: 'password', autocomplete: neuf ? 'new-password' : 'current-password' }, 'Mot de passe', neuf ? '10 caractères au moins. Trois mots sans rapport font un bon mot de passe.' : null);
function entrer(mode = 'creer') {
  const d = $('moi'), s = serveur, onglets = el('div', { class: 'segments boutons', role: 'group', 'aria-label': 'Compte' }, [['creer', 'Créer un compte'], ['connecter', 'J’en ai un']].map(([k, t]) => el('button', { type: 'button', 'aria-pressed': String(k === mode), onclick: () => entrer(k) }, t)));
  const invite = suite?.pourquoi ? el('p', {}, suite.pourquoi) : el('p', {}, 'Le compte sert à marcher en groupe et à te faire suivre par tes proches. Pour chercher un itinéraire, il n’est pas nécessaire.');
  cadre(d, 'Mon compte', invite, onglets, mode === 'creer'
    ? formulaire([email(), passe(true), ...champsProfil(VIDE), el('p', { class: 'note' }, 'Taille, sexe et sport ne servent qu’à régler ton allure et ton sac : personne d’autre ne les voit. Ton compte est gardé chez Google (Firebase). Séjours partagés et positions y sont chiffrés : seuls ceux qui ont ton lien les lisent. Tu peux tout effacer ici.')], 'Créer mon compte', async f => { noter(await (await s()).compte.inscrire(f.elements.email.value, f.elements.passe.value, lireChamps(f))); await session(); apres(); })
    : formulaire([email(), passe(false), el('button', { type: 'button', class: 'lien', onclick: async ev => { const a = ev.target.form.elements.email.value; if (!a) return dire('Écris d’abord ton adresse e-mail'); try { await (await s()).compte.oublie(a); dire('Si un compte existe, un e-mail vient de partir'); } catch (e) { dire(enClair(e)); } } }, 'Mot de passe oublié')], 'Me connecter', async f => { await (await s()).compte.connecter(f.elements.email.value, f.elements.passe.value); await session(); await relireProfil(); apres(); }),
    rejoindre()); if (!d.open) d.showModal();
}
// Dans l'application installée, un lien reçu par message s'ouvre dans le navigateur : on peut aussi le coller ici.
function rejoindre() { return el('details', { class: 'plus' }, el('summary', {}, 'J’ai reçu un lien'), formulaire([champ('lien', { inputmode: 'url', autocomplete: 'off', spellcheck: 'false' }, 'Colle le lien reçu')], 'Ouvrir', async f => { const l = lireLien(f.elements.lien.value); if (!l) throw Object.assign(new Error('Ce lien n’est pas complet. Copie-le en entier.'), { clair: true }); $('moi').close(); liens.ouvrir(l); }, 'second')); }
function montrerCompte() {
  const d = $('moi'), p = profil || VIDE, l = conseils(p), n = niveauConseille(p.sport);
  const effacer = el('details', { class: 'plus' }, el('summary', {}, 'Effacer mon compte'), el('p', {}, 'Ton profil, tes positions et les groupes que tu as créés disparaissent. Les séjours gardés sur ce téléphone restent.'), formulaire([passe(false)], 'Tout effacer', async f => { await (await serveur()).compte.supprimer(f.elements.passe.value); noter(null); liens.efface(); d.close(); dire('Compte effacé'); }, 'danger'));
  cadre(d, p.prenom || 'Mon compte', el('p', { class: 'note' }, moi?.email || ''), formulaire(champsProfil(p), 'Enregistrer', async f => { noter(await (await serveur()).compte.ecrireProfil({ ...lireChamps(f), groupes: (await relireProfil())?.groupes || [] })); montrerCompte(); dire('Profil enregistré'); }),
    l.length ? el('div', { class: 'bloc' }, el('h3', {}, 'Pour ton sac'), el('ul', {}, l.map(x => el('li', {}, x)))) : null,
    n != null ? el('div', { class: 'bloc' }, el('h3', {}, 'Ton allure de départ'), el('p', {}, 'Un réglage prudent d’après ta fréquence de sport. Ta forme en montagne peut être différente : corrige-le après une première sortie.'), el('button', { type: 'button', class: 'second', id: 'regler-allure', onclick: () => { liens.regler(n); d.close(); } }, 'Régler ma recherche')) : null,
    rejoindre(), effacer, el('button', { type: 'button', class: 'second', onclick: async ev => { if (enCours() && !ev.currentTarget.dataset.sur) { ev.currentTarget.dataset.sur = '1'; ev.currentTarget.textContent = 'Séjour en cours : me déconnecter quand même'; return; } await (await serveur()).compte.deconnecter(); noter(null); liens.efface(); d.close(); dire('Déconnecté'); } }, 'Me déconnecter')); if (!d.open) d.showModal();
}
// Avant d'effacer l'appareil : ma position disparaît du serveur, puis la session se ferme. Sans réseau, on n'attend pas.
export const quitterCompte = () => (dispo && (profil || moi) ? Promise.race([serveur().then(async s => { await s.compte.deconnecter(); }), new Promise(ok => setTimeout(ok, 5000))]).catch(() => {}) : Promise.resolve());
// `ensuite` : ce que la personne voulait faire avant qu'on lui demande un compte.
export async function ouvrirCompte(ensuite = null, pourquoi = '') {
  suite = ensuite; if (suite) suite.pourquoi = pourquoi; const d = $('moi'); cadre(d, 'Mon compte', el('p', { role: 'status' }, 'Connexion…')); if (!d.open) d.showModal();
  try { await session(); } catch (e) { cadre(d, 'Mon compte', el('p', { class: 'alerte' }, enClair(e))); return; }
  if (!d.open) return; if (moi && profil) apres(); else if (moi) { cadre(d, 'Termine ton profil', formulaire(champsProfil(VIDE), 'Enregistrer', async f => { noter(await (await serveur()).compte.ecrireProfil(lireChamps(f))); apres(); })); } else entrer(profil ? 'connecter' : 'creer');
}
export function brancherCompte(x) { liens = x; if (!dispo) return; document.body.classList.add('avec-compte'); $('ouvrir-moi').hidden = false; $('ouvrir-moi').append(picto('personne')); $('ouvrir-moi').addEventListener('click', () => ouvrirCompte()); $('moi').addEventListener('click', ev => { if (ev.target === $('moi')) $('moi').close(); }); $('moi').addEventListener('close', () => { if (suite) ecrire(sessionStorage, 'pm-invitation', null); suite = null; }); if (profil) noter(profil); }
