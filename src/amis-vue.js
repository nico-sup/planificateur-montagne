// Les amis : la page du profil, le choix de qui inviter, et l'invitation reçue. Personne n'est visible sans avoir rejoint lui-même.
import { cercles, lireCercle, liste, noterCercle } from './amis.js';
import { direDemandes } from './collection-vue.js';
import { cadre, monProfil, ouvrirCompte, quiSuisJe, session } from './compte-vue.js';
import { TYPES } from './libre.js';
import { initiales } from './groupe.js';
import { choixNotifs } from './notifs.js';
import { blocNotifs } from './notifs-vue.js';
import { estInvite, pseudoGarde } from './mien.js';
import { gpsPossible, partagerTexte } from './natif.js';
import { dispo, enClair, serveur } from './nuage.js';
import { ACTIVITES } from './sac.js';
import { aRefaire } from './parcours.js';
import { majHautProfil } from './profil-vue.js';
import { lirePseudo } from './pseudo.js';
import { $, dire, el, km, nb, picto } from './ui.js';
const clair = t => Object.assign(new Error(t), { clair: true }), arobase = p => el('strong', { class: 'arobase', translate: 'no' }, `@${p}`), A = async () => (await serveur()).amis;
let liens = {}, r = null, quand = 0, qui = null, vues = new Set();
const pret = () => dispo && !estInvite() && !!pseudoGarde();
// Un bouton qui attend la réponse, et dit ce qui ne va pas.
const bouton = (texte, classe, faire, plus = {}) => { const b = el('button', { type: 'button', class: classe, ...plus }, texte); b.addEventListener('click', async () => { b.disabled = true; try { await faire(); } catch (e) { dire(enClair(e)); } b.disabled = false; }); return b; };
async function relire(force = false) {
  if (!pret()) return null; if (qui !== pseudoGarde()) { r = null; qui = pseudoGarde(); } if (!force && r && Date.now() - quand < 6e4) return r; await session(); const l = await (await A()).liste(); if (!l) return null;
  r = l; quand = Date.now(); const avant = JSON.stringify(lireCercle()); noterCercle(r); direDemandes(r.demandes.length + r.veulent.length); if (JSON.stringify(lireCercle()) !== avant) { majHautProfil(); liens.compter?.(); } return r;
}
// Pour le défi : la même liste, sans la relire si elle est fraîche.
export const mesAmis = async (force = false) => (await relire(force))?.amis || [];
export const mesLiens = () => relire();
// Une demande nouvelle se dit une fois.
const releverAmis = () => relire(true).then(x => { const neufs = [...(x?.demandes || []), ...(x?.veulent || [])].filter(d => !vues.has(d.b)); for (const d of neufs) vues.add(d.b); if (x) dessiner(); if (neufs.length && document.body.dataset.vue !== 'amis') dire(neufs.length > 1 ? `${neufs.length} nouvelles demandes` : neufs[0].type === 'ami' ? `@${neufs[0].de} te demande en ami` : `@${neufs[0].de} veut s’abonner à toi`, 'Voir', () => liens.page()); });
// La pastille vit toute seule : au lancement, au retour dans l'app, et pendant qu'elle est ouverte.
let veille = null, ronde = 0, empreinte = null;
export async function veillerDemandes() {
  // Une demande en attente a pu être acceptée pendant l'absence : rien ne le dit en direct, donc on relit.
  const n = ++ronde; if (r?.attente.length) empreinte = null; veille?.(); veille = null; if (!pret() || document.hidden) return;
  const lire = async e => { if (n !== ronde || (e !== null && e === empreinte && qui === pseudoGarde() && r)) return; try { await releverAmis(); empreinte = e; } catch { /* sans réseau : au retour */ } };
  try { if (!await session() || n !== ronde) return; const f = await (await A()).suivreDemandes(lire); if (n !== ronde) f(); else veille = f; } catch { /* sans réseau : au retour */ }
}
// ---- La page ----
const apres = async mot => { dire(mot); await relire(true).catch(() => {}); dessiner(); dessinerCercle(); };
const rond = p => el('span', { class: 'rond-ami', 'aria-hidden': 'true', translate: 'no' }, initiales(p));
const personne = (x, ...actions) => el('li', { class: 'ami' }, el('button', { type: 'button', class: 'voir-profil', 'aria-label': `Profil de @${x.de}`, onclick: () => (x.uid ? liens.profil(x.uid) : liens.profilDe(x.de)) }, rond(x.de), arobase(x.de)), actions.some(Boolean) ? el('div', { class: 'rang' }, actions) : null);
const groupe = (titre, l, ligne, id) => (l.length ? el('section', { class: 'cercle', id }, el('h2', {}, titre), el('ul', {}, l.map(ligne))) : null);
// Un seul bloc, gardé d'un dessin à l'autre : ni le texte tapé ni le message d'erreur ne se perdent quand la liste arrive.
let ajout = null, avertir = null;
function ajouterQuelquun() {
  const i = el('input', { id: 'ami-pseudo', type: 'text', autocomplete: 'off', autocapitalize: 'none', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'send', placeholder: '@pseudo', 'aria-describedby': 'aide-ami' }), souci = el('p', { class: 'alerte', role: 'alert', hidden: true });
  const envoyer = type => async () => { souci.hidden = true; try { const x = lirePseudo(i.value); if (!i.value.trim()) throw clair('Écris le pseudo de la personne.'); if (x.souci) throw clair(x.souci); await lier(x.pseudo, type); i.value = ''; } catch (e) { souci.textContent = enClair(e); souci.hidden = false; } };
  return el('div', { class: 'bloc', id: 'ajouter-ami' }, el('div', { class: 'champ' }, el('label', { for: 'ami-pseudo' }, 'Ajouter quelqu’un'), i, el('small', { id: 'aide-ami' }, 'Le pseudo exact, demandé à la personne.')), souci, el('div', { class: 'rang' }, bouton('Demander en ami', 'principal', envoyer('ami'), { id: 'demander-ami' }), bouton('S’abonner', 'second', envoyer('suit'), { id: 's-abonner' })),
    el('details', { class: 'plus' }, el('summary', {}, 'Ami ou abonné ?'), el('p', {}, 'Ami : vous êtes d’accord tous les deux, et vous pouvez partir ensemble. Abonné : tu retrouves les itinéraires que la personne partage. Si son profil est privé, elle accepte d’abord ta demande. Elle voit ton pseudo et ton profil visible, jamais ta position.')));
}
async function lier(pseudo, type) { const x = await (await A()).demander(pseudo, type); await apres(x === 'ami' ? `@${pseudo} et toi êtes amis` : x === 'demande' || x === 'veut' ? `Demande envoyée à @${pseudo}` : `Tu es abonné à @${pseudo}`); }
const S = (texte, faire, mot, classe = 'lien') => bouton(texte, classe, async () => { await faire(await A()); await apres(mot); });
const bloquer = x => el('details', { class: 'plus' }, el('summary', {}, 'Bloquer cette personne'), el('p', {}, 'Elle ne pourra plus te demander en ami, s’abonner ni rien t’envoyer. Elle n’en sera pas prévenue.'), S('Bloquer', a => a.bloquer(x.b, x.de), `@${x.de} est bloqué`, 'danger'));
function dessiner(souci = '') {
  if (document.body.dataset.vue !== 'amis') return; const v = $('vue-amis'), foyer = document.activeElement?.id === 'ami-pseudo', tete = [...liens.haut(), el('header', { class: 'titre' }, el('h1', {}, 'Mes amis'))];
  if (!pret()) return v.replaceChildren(...tete, el('div', { class: 'vide' }, el('h2', {}, 'Il te faut un pseudo'), el('p', {}, 'C’est lui que tes amis cherchent, et le seul nom qu’ils voient.'), dispo ? el('button', { type: 'button', class: 'principal', id: 'amis-compte', onclick: () => ouvrirCompte() }, 'Ouvrir mon compte') : null));
  v.replaceChildren(...[...tete, souci ? el('p', { class: 'alerte', role: 'alert' }, souci) : !r ? el('p', { role: 'status' }, 'Un instant…') : null,
    r && groupe('Demandes reçues', r.demandes, x => { const l = personne(x, S('Accepter', a => a.accepter(x.b, x.de), `@${x.de} et toi êtes amis`, 'principal'), S('Refuser', a => a.retirer(x.b), 'Demande refusée', 'second')); l.append(bloquer(x)); return l; }, 'demandes-amis'),
    r && groupe('Demandes d’abonnement', r.veulent, x => { const l = personne(x, S('Accepter', a => a.accepterAbonne(x.b), `@${x.de} est abonné à toi`, 'principal'), S('Refuser', a => a.oterAbonne(x.b), 'Demande refusée', 'second')); l.append(bloquer(x)); return l; }, 'demandes-abonnes'),
    ajout ||= ajouterQuelquun(), choixNotifs().length ? null : avertir ||= blocNotifs(),
    r && groupe('Demandes envoyées', r.attente, x => personne(x, S('Annuler', a => a.quitter(x.b), 'Demande annulée', 'second')), 'attente-amis'),
    choixNotifs().length ? avertir ||= blocNotifs() : null].filter(Boolean));
  if (foyer) $('ami-pseudo').focus({ preventScroll: true });
}
// Amis, abonnés, abonnements : chaque nombre du profil ouvre sa liste, dans une fenêtre.
const LISTES = [['amis', 'Amis', 'Pas encore d’ami. Ajoute quelqu’un par son pseudo dans « Amis », ou donne-lui le tien.'], ['abonnes', 'Abonnés', 'Personne pour l’instant. Donne ton pseudo, ou partage un itinéraire sur la carte.'], ['suivis', 'Abonnements', 'Abonne-toi à une personne pour retrouver les itinéraires qu’elle partage.']];
let cercle = null;
function dessinerCercle(souci = '') {
  const d = $('amis'), k = cercle; if (!k || !d.open) return; const [, titre, vide] = LISTES.find(([q]) => q === k);
  if (!r) return cadre(d, titre, el('p', souci ? { class: 'alerte', role: 'alert' } : { role: 'status' }, souci || 'Un instant…'));
  const c = cercles(r), ami = x => r.amis.includes(x), sorties = x => el('button', { type: 'button', class: 'second', onclick: () => sesItineraires(x) }, 'Ses itinéraires'), marque = () => el('span', { class: 'est-ami' }, picto('garde', 16), 'Ami');
  const lignes = {
    amis: x => personne(x, sorties(x), S('Retirer', a => a.retirer(x.b), `@${x.de} n’est plus dans tes amis`)),
    abonnes: x => { if (ami(x)) return personne(x, marque()); const l = personne(x, x.retour ? null : bouton('S’abonner aussi', 'second', async () => { const t = await (await A()).suivreAussi(x.b, x.de); await apres(t === 'suit' ? `Tu es abonné à @${x.de}` : `Demande envoyée à @${x.de}`); }), S('Retirer', a => a.oterAbonne(x.b), `@${x.de} n’est plus abonné`)); l.append(bloquer(x)); return l; },
    suivis: x => (ami(x) ? personne(x, marque(), sorties(x)) : personne(x, sorties(x), S('Se désabonner', a => a.quitter(x.b), `Tu n’es plus abonné à @${x.de}`))),
  };
  const haut = d.scrollTop; cadre(d, titre, c[k].length ? el('ul', { class: 'cercle', id: `liste-${k}` }, c[k].map(lignes[k])) : el('p', { class: 'note', id: `liste-${k}` }, vide)); d.scrollTop = haut;
}
liste.ouvrir = k => {
  const d = $('amis'); cercle = k; if (!d.open) { d.showModal(); d.addEventListener('close', () => { cercle = null; }, { once: true }); } d.scrollTop = 0; dessinerCercle();
  if (pret()) relire(true).then(() => dessinerCercle(), e => { if (!r) dessinerCercle(enClair(e)); });
};
export function listerAmis() { ajout = avertir = null; dessiner(); if (pret()) relire(true).then(() => dessiner(), e => dessiner(enClair(e))); }
async function sesItineraires(x) {
  const d = $('amis'); cercle = null; cadre(d, `@${x.de}`, el('p', { role: 'status' }, 'Un instant…')); if (!d.open) d.showModal(); let ferme = false; d.addEventListener('close', () => { ferme = true; }, { once: true });
  try {
    const s = await serveur(), sur = await s.amis.toujours(x.b, x.de), l = sur ? await s.parcours.de(x.de) : []; if (ferme) return;
    cadre(d, `@${x.de}`, !sur ? el('p', {}, 'Cette personne a changé de pseudo. Demande-lui le nouveau, puis abonne-toi à nouveau.') : l.length ? el('ul', { class: 'cercle' }, l.map(p => el('li', { class: 'ami' }, el('div', {}, el('strong', { translate: 'no' }, p.nom), el('small', {}, `${ACTIVITES[p.activite].nom}, ${km(p.km)} km, ${nb(p.dplus)} m de montée`)), el('button', { type: 'button', class: 'second', onclick: () => { d.close(); liens.refaire(aRefaire(p.lignes), p.nom); } }, 'Préparer cette sortie')))) : el('p', {}, 'Aucun itinéraire partagé pour l’instant.'));
  } catch (e) { if (!ferme) cadre(d, `@${x.de}`, el('p', { class: 'alerte' }, enClair(e))); }
}
// ---- Depuis un profil ou un itinéraire de la carte ----
const connu = p => r && [...r.amis, ...r.attente, ...r.suivis].find(x => x.de === p);
// Où j'en suis avec cette personne, dit sur son profil à la place du bouton.
const etat = p => { const y = de => de === p; return !r || p === pseudoGarde() ? null : r.amis.some(x => y(x.de)) ? 'Vous êtes amis' : r.attente.some(x => y(x.de)) ? 'Demande envoyée' : r.suivis.some(x => y(x.de)) ? 'Tu es abonné' : null; };
const direEtat = t => el('p', { class: 'etat-ami', role: 'status' }, picto('garde', 18), t);
export const etatAmi = p => { const t = pret() && etat(p); return t ? direEtat(t) : null; };
export const amiDe = p => (pret() && p !== pseudoGarde() && !(connu(p) && !r.suivis.some(x => x.de === p)) ? bouton('Demander en ami', 'principal', async () => { await lier(p, 'ami'); $('personne').close(); }, { id: 'ami-du-profil' }) : null);
export const abonner = p => { if (p === pseudoGarde() || connu(p)) return null; const b = bouton('S’abonner', 'second', async () => { if (!pret()) return ouvrirCompte(); await lier(p, 'suit'); if ($('personne').contains(b)) $('personne').close(); b.remove(); }, { id: 'abonner-auteur' }); return b; };
// ---- Inviter ----
// `type` : l'activité à lancer. `a` : celle qui tourne déjà. `id` : le groupe d'un séjour, où l'on fait seulement entrer un ami.
export async function choisirAmis({ type = null, a = null, id = null }) {
  const suite = () => choisirAmis({ type, a, id }); if (!quiSuisJe() || !monProfil()) return ouvrirCompte(suite, 'Pour partir ensemble, chacun entre avec son compte ou en invité.');
  const d = $('amis'), titre = 'Inviter un ami', part = !a && !id; cadre(d, titre, el('p', { role: 'status' }, 'Un instant…')); if (!d.open) d.showModal(); let ferme = false, souci = ''; d.addEventListener('close', () => { ferme = true; }, { once: true });
  try { await relire(); } catch (e) { souci = enClair(e); } if (ferme) return; const l = r && pret() ? r.amis : [], pris = new Set(l.length === 1 ? [l[0].b] : []);
  // Le groupe d'abord : sans réseau rien ne démarre, et la personne peut toujours partir seule.
  const lancer = async lien => {
    const G = (await serveur()).groupe, voulus = l.filter(x => pris.has(x.b)); let g = id ? { id } : a?.groupe, acces;
    if (!g) { const neuf = await G.courir(type, TYPES[type][0]); g = { id: neuf.id, fin: neuf.fin }; acces = neuf; } else { const [code, cle] = await Promise.all([G.code(g.id), G.cle(g.id)]); acces = { code, cle }; }
    const partis = lien ? [] : (await Promise.all(voulus.map(async x => { try { await (await A()).appeler(x.b, { id: g.id, code: acces.code, cle: acces.cle, type: id ? 'sejour' : type }); return x; } catch { return null; } }))).filter(Boolean);
    if (!id) g.appels = [...new Set([...(g.appels || []), ...partis.map(x => x.b)])]; if (!lien && !partis.length) throw clair('L’invitation n’est pas partie. Réessaie, ou envoie un lien.');
    d.close(); if (!id && !a?.groupe) liens.course(type, g); if (!lien) return dire(partis.length === voulus.length ? 'Invitation envoyée' : `Invitations envoyées : ${partis.length} sur ${voulus.length}`);
    const texte = await liens.texteLien(g.id); try { if (await partagerTexte(texte) === 'copie') dire('Lien copié : colle-le dans votre conversation'); } catch { dire('Touche « Envoyer le lien »', 'Envoyer le lien', () => partagerTexte(texte).catch(() => {})); }
  };
  const go = bouton(part ? 'Inviter et démarrer' : 'Inviter', 'principal', () => lancer(false), { id: 'envoyer-invitation' }); go.disabled = !pris.size;
  cadre(d, titre, el('p', {}, id ? 'Ton ami recevra le séjour du groupe dans l’app.' : part ? 'Ton activité démarre tout de suite. Vous vous voyez sur la carte dès que ton ami rejoint, jusqu’à « Terminer ».' : 'Vous vous voyez sur la carte dès que ton ami rejoint, jusqu’à « Terminer ».'), souci ? el('p', { class: 'alerte' }, souci) : null,
    l.length ? el('fieldset', { class: 'choix-amis' }, el('legend', {}, 'Avec qui ?'), l.map(x => el('label', { class: 'case' }, el('input', { type: 'checkbox', value: x.b, checked: pris.has(x.b), onchange: ev => { if (ev.target.checked) pris.add(x.b); else pris.delete(x.b); go.disabled = !pris.size; } }), arobase(x.de)))) : souci ? null : el('p', {}, 'Tu n’as pas encore d’ami dans l’app. Envoie un lien, ou ajoute quelqu’un par son pseudo.'),
    l.length ? go : null, l.length ? el('p', { class: 'note' }, 'Ton ami est prévenu s’il a activé les notifications. Sinon, il voit l’invitation en ouvrant l’app : préviens-le, ou envoie-lui le lien.') : null,
    id ? null : bouton(part ? 'Envoyer un lien et démarrer' : 'Envoyer un lien', l.length ? 'second' : 'principal', () => lancer(true), { id: 'envoyer-lien-course' }), el('button', { type: 'button', class: 'lien', id: 'vers-amis', onclick: () => { d.close(); liens.page(); } }, 'Ajouter un ami'));
}
// L'activité est finie : une invitation restée sans réponse n'a plus de sens.
export const retirerAppels = l => { for (const b of l || []) A().then(a => a.annuler(b)).catch(() => {}); };
// ---- L'invitation reçue ----
let arret = null, tour = 0, appels = [], montre = '';
const libre = () => { const a = liens.enMarche?.(); return !a || (a.libre && !a.groupe); };
export async function veillerAppels() {
  const n = ++tour; arret?.(); arret = null; if (!pret() || document.hidden || !libre()) { appels = []; return montrer(); }
  try { if (!await session() || n !== tour) return; const f = await (await A()).suivre(l => { if (n !== tour) return; appels = l; montrer(); }); if (n !== tour) f(); else arret = f; } catch { /* sans réseau : au retour */ }
}
function montrer() {
  const b = $('appel-ami'), x = libre() ? appels.find(y => y.fin > Date.now()) : null, cle = x ? x.id + x.b : ''; document.body.classList.toggle('on-invite', !!x); if (cle === montre) return; montre = cle; b.hidden = !x; if (!x) return b.replaceChildren();
  const course = x.type !== 'sejour', fini = async () => { appels = appels.filter(y => y !== x); montrer(); await (await A()).repondre(x.b).catch(() => {}); };
  const rejoindre = bouton('Rejoindre', 'principal', async () => {
    const l = { type: 'rejoindre', id: x.id, code: x.code, cle: x.cle }; if (!course) { await fini(); return liens.lien(l); } if (!gpsPossible()) throw clair('Cet appareil ne donne pas sa position : l’activité ne peut pas démarrer ici.');
    let g; try { g = await (await serveur()).groupe.rejoindre(x.id, x.code, x.cle); } catch (e) { if (e.code === 'permission-denied') { await fini(); throw clair('Cette activité est déjà terminée.'); } throw e; } await fini(); liens.course(x.type, { id: g.id, fin: g.fin });
  }, { id: 'rejoindre-ami' }); rejoindre.prepend(picto('depart', 20));
  b.replaceChildren(el('div', { class: 'appel-qui' }, el('span', { class: 'rond-groupe', 'aria-hidden': 'true' }, picto('groupe', 24)), el('p', {}, el('span', {}, arobase(x.de), course ? ' t’invite : ' : ' t’invite dans son groupe', course ? TYPES[x.type][0] : null), el('small', {}, !course ? 'Tu recevras le séjour. Ta position ne part pas.' : liens.enMarche() ? 'Vous vous verrez sur la carte jusqu’à « Terminer ».' : 'Si tu rejoins, ton activité démarre et vous vous voyez sur la carte jusqu’à « Terminer ».'))), el('div', { class: 'rang' }, rejoindre, bouton('Refuser', 'second', fini, { id: 'refuser-ami' }))); navigator.vibrate?.(200);
}
export function brancherAmis(x) {
  liens = x; if (!dispo) return; $('amis').addEventListener('click', ev => { if (ev.target === $('amis')) $('amis').close(); }); document.addEventListener('visibilitychange', () => { veillerAppels(); veillerDemandes(); }); addEventListener('online', () => { veillerAppels(); veillerDemandes(); }); setInterval(() => { if (!document.hidden) montrer(); }, 6e4); veillerDemandes();
}
