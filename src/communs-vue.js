// Les défis communs à l'écran : le bloc « À plusieurs », créer, inviter, rejoindre, suivre, quitter. Tout part d'un appui de la personne.
import { mesAmis } from './amis-vue.js';
import { cadre } from './compte-vue.js';
import { bilanCommun, lireCommuns, maPart, MAX_COMMUNS, MAX_MEMBRES, noterCommuns } from './communs.js';
import { montrerCreation } from './defi-creer.js';
import { duree, lirePerso, nomPerso, unitePerso } from './defi-perso.js';
import { annee } from './defi.js';
import { montee } from './defi-vue.js';
import { initiales } from './groupe.js';
import { estInvite, pseudoGarde } from './mien.js';
import { dispo, enClair, serveur } from './nuage.js';
import { $, dire, el, nb, picto } from './ui.js';
const pret = () => dispo && !estInvite() && !!pseudoGarde(), S = async () => (await serveur()).communs, D = () => $('amis'), lire = () => lireCommuns(pseudoGarde()), FRAIS = 10 * 6e4;
let liens = {}, quand = 0, qui = null, lecture = null, dits = new Set(), envoi = Promise.resolve();
export const brancherCommuns = l => { liens = l; }, perimerCommuns = () => { quand = 0; };
const bouton = (texte, classe, faire, plus = {}) => { const b = el('button', { type: 'button', class: classe, ...plus }, texte); b.addEventListener('click', async () => { b.disabled = true; try { await faire(b); } catch (e) { dire(enClair(e)); } b.disabled = false; }); return b; };
const nomDe = c => (lirePerso(c).l.length ? nomPerso(lirePerso(c)) : 'Toutes nos activités'), but = c => `${nb(c.but)} ${unitePerso(lirePerso(c.choix), c.but)} ${duree(c.choix)}`, gens = n => `${nb(n)} ${n > 1 ? 'personnes' : 'personne'}`;
const signer = p => `${p.an}|${p.debut}|${p.v}|${pseudoGarde()}`;

// ---- Lire et envoyer ----
// Relu au plus toutes les dix minutes, ou dès que la personne y touche.
export async function relireCommuns(force = false) {
  if (!pret()) return; if (qui !== pseudoGarde()) { qui = pseudoGarde(); quand = 0; } if (!force && Date.now() - quand < FRAIS) return; if (lecture) return lecture;
  return lecture = (async () => { const x = await (await S()).liste(); if (!x) return; noterCommuns({ ...lire(), ...x }); quand = Date.now(); const neufs = x.invites.filter(c => !dits.has(c.id)); for (const c of neufs) dits.add(c.id); if (neufs.length && !['activites', 'defi'].includes(document.body.dataset.vue)) dire(`@${neufs[0].de} t’invite à un défi commun`, 'Voir', liens.voir); envoyerParts(await liens.activites()); })().finally(() => { lecture = null; });
}
// Ma part repart seulement si elle a changé.
export function envoyerParts(l) {
  if (!pret()) return; const x = lire(); if (!x.l.length) return; const r = annee(l);
  envoi = envoi.then(async () => { for (const c of x.l) { const p = maPart(r, c.choix), s = signer(p); if (lire().envoyes[c.id] === s) continue; await (await S()).noter(c.id, p); const y = lire(); noterCommuns({ ...y, envoyes: { ...y.envoyes, [c.id]: s } }); } }).catch(() => { /* sans réseau : à la prochaine ouverture */ });
}
const apres = async mot => { await relireCommuns(true).catch(() => {}); if (mot) dire(mot); liens.redessiner(); };

// ---- Le bloc du profil et de la page du défi ----
export function blocCommuns(l) {
  if (!pret()) return null; const x = lire(), r = annee(l), ligne = c => { const b = bilanCommun(c, r, x.moi); return el('li', {}, el('button', { type: 'button', class: 'un-defi', 'data-commun': c.id, onclick: () => voir(c.id) }, picto('groupe', 28), el('span', {}, el('strong', {}, nomDe(c.choix)), el('small', {}, `${nb(b.v)} sur ${but(c)}`), el('small', {}, gens(b.membres.length)), el('span', { class: 'jauge', 'aria-hidden': 'true' }, el('i', { style: `width:${Math.min(100, b.v / c.but * 100).toFixed(1)}%` }))))); };
  const invite = c => el('li', { class: 'invite-defi' }, el('p', {}, el('strong', { class: 'arobase', translate: 'no' }, `@${c.de}`), ' ', el('span', {}, 't’invite à un défi commun')), el('strong', { class: 'quoi-commun' }, nomDe(c.choix)), el('p', {}, `${but(c)}, à ${gens(c.membres.length + 1)}`), el('p', { class: 'note' }, 'Les participants verront ton pseudo et ton total. Jamais un lieu, un tracé ni une heure.'),
    el('div', { class: 'rang' }, bouton('Rejoindre', 'principal', async () => { if (lire().l.length >= MAX_COMMUNS) throw Object.assign(new Error(`${MAX_COMMUNS} défis communs au plus : quittes-en un d’abord.`), { clair: true }); await (await S()).rejoindre(c.id, maPart(r, c.choix)); await apres('Défi rejoint'); }, { 'data-rejoindre': c.id }), bouton('Refuser', 'second', async () => { await (await S()).refuser(c.id); await apres('Invitation refusée'); })));
  return el('section', { class: 'bloc', id: 'defis-communs' }, el('h2', {}, 'Défis communs'), x.invites.length || x.l.length ? el('ul', { class: 'liste-communs' }, x.invites.map(invite), x.l.map(ligne)) : el('p', {}, 'Un objectif à atteindre ensemble : ce que chacun fait s’additionne.'), x.l.length < MAX_COMMUNS ? el('button', { type: 'button', class: x.l.length ? 'second' : 'principal', id: 'creer-commun', onclick: () => creer() }, 'Lancer un défi avec des amis') : null);
}
// ---- Choisir ses amis ----
function choixAmis(l, pris, change = () => {}) { return el('fieldset', { class: 'choix-amis' }, el('legend', {}, 'Avec qui ?'), l.map(a => el('label', { class: 'case' }, el('input', { type: 'checkbox', value: a.b, checked: pris.has(a.b), onchange: ev => { if (ev.target.checked) pris.add(a.b); else pris.delete(a.b); change(); } }), el('strong', { class: 'arobase', translate: 'no' }, `@${a.de}`)))); }
const ouvrir = (titre, ...x) => { const d = D(); cadre(d, titre, ...x); if (!d.open) d.showModal(); d.scrollTop = 0; };
// Les amis, ou null si la fenêtre a été fermée pendant la lecture.
async function demanderAmis(titre) { ouvrir(titre, el('p', { role: 'status' }, 'Un instant…')); try { const l = await mesAmis(true); return D().open ? l : null; } catch (e) { if (D().open) ouvrir(titre, el('p', { class: 'alerte' }, enClair(e))); return null; } }
const sansAmi = titre => ouvrir(titre, el('p', {}, 'Tu n’as pas encore d’ami dans l’app. Ajoute quelqu’un par son pseudo : dès que la demande est acceptée, tu peux l’inviter.'), el('button', { type: 'button', class: 'principal', id: 'commun-vers-amis', onclick: () => { D().close(); liens.amis(); } }, 'Ajouter un ami'));
// Invite chacun, et dit combien d'invitations sont parties.
async function inviter(id, l) { const s = await S(), n = (await Promise.all(l.map(b => s.inviter(id, b).catch(() => false)))).filter(Boolean).length; return n === l.length ? (n > 1 ? `${n} amis invités` : 'Ami invité') : n ? `Invitations envoyées : ${n} sur ${l.length}` : 'Aucune invitation n’est partie. Réessaie depuis le défi.'; }
async function creer() {
  const titre = 'Un défi commun', l = await demanderAmis(titre); if (!l) return; if (!l.length) return sansAmi(titre); const pris = new Set(l.length === 1 ? [l[0].b] : []);
  montrerCreation({ u: 'km', d: 'mois', l: [], but: null }, { titre, objectif: 'Notre objectif, tous ensemble', retour: null, suite: lireChoix => {
    const go = bouton('Lancer le défi', 'principal', async () => { const x = lireChoix(), id = await (await S()).creer(x.c, x.but, maPart(annee(await liens.activites()), x.c)), mot = await inviter(id, [...pris]); D().close(); await apres(mot); voir(id); }, { id: 'lancer-commun' }); go.disabled = !pris.size;
    return [choixAmis(l, pris, () => { go.disabled = !pris.size; }), el('p', { class: 'note' }, 'Ce que chacun fait s’additionne. Les participants voient les pseudos et le total de chacun. Jamais un lieu, un tracé ni une heure.'), go];
  } });
}
async function inviterDans(c) {
  const titre = 'Inviter un ami', tous = await demanderAmis(titre); if (!tous) return; const l = tous.filter(a => !c.membres.some(m => m.b === a.b)); if (!tous.length) return sansAmi(titre);
  const pris = new Set(l.length === 1 ? [l[0].b] : []), go = bouton('Inviter', 'principal', async () => { const mot = await inviter(c.id, [...pris]); D().close(); dire(mot); voir(c.id); }, { id: 'inviter-commun' }); go.disabled = !pris.size;
  ouvrir(titre, ...(l.length ? [choixAmis(l, pris, () => { go.disabled = !pris.size; }), go] : [el('p', {}, 'Tous tes amis sont déjà dans ce défi.')]), el('button', { type: 'button', class: 'lien', onclick: () => voir(c.id) }, 'Revenir au défi'));
}
// ---- Un défi ----
async function voir(id) {
  const l = await liens.activites(), dessiner = () => {
    const x = lire(), brut = x.l.find(c => c.id === id); if (!brut) return false; const c = bilanCommun(brut, annee(l), x.moi), reste = Math.round((c.but - c.v) * 10) / 10, p = lirePerso(c.choix), max = Math.max(c.v, 1); let sur = false;
    ouvrir('Défi commun', el('section', { class: 'carte-defi pleine', id: 'vue-commun', 'data-id': id }, el('div', { class: 'tete-defi' }, el('p', { class: 'nom-defi' }, nomDe(c.choix)), el('p', { class: 'nombre-defi' }, el('b', {}, nb(c.v)), ' ', el('span', {}, `sur ${but(c)}`)), montee(c.v, c.but, [.25, .5, .75].map(k => c.but * k))), el('div', { class: 'pied-defi' }, el('p', { class: 'mot-defi' }, reste <= 0 ? 'Objectif atteint ensemble, bravo !' : c.v ? `Encore ${nb(reste)} ${unitePerso(p, reste)}, tous ensemble.` : 'Le premier qui bouge lance le compteur.'))),
      el('ul', { class: 'liste-defi', id: 'membres-commun' }, c.membres.map(m => el('li', { class: m.moi ? 'moi' : null }, el('span', { class: 'rond-ami', 'aria-hidden': 'true' }, initiales(m.de)), el('div', {}, m.moi ? el('strong', {}, 'Toi') : el('strong', { class: 'arobase', translate: 'no' }, `@${m.de}`), el('small', {}, `${nb(m.v)} ${unitePerso(p, m.v)}`), el('span', { class: 'jauge', 'aria-hidden': 'true' }, el('i', { style: `width:${(m.v / max * 100).toFixed(1)}%` })))))),
      c.membres.length < MAX_MEMBRES ? el('button', { type: 'button', class: 'principal', id: 'plus-d-amis', onclick: () => inviterDans(c) }, 'Inviter un ami') : null, el('p', { class: 'note' }, 'Tes activités comptent toutes seules, dès que tu les termines.'),
      bouton('Quitter ce défi', 'lien', async b => { if (!sur) { sur = true; b.textContent = 'Oui, quitter ce défi'; return; } await (await S()).quitter(id); const y = lire(); noterCommuns({ ...y, l: y.l.filter(z => z.id !== id) }); D().close(); await apres('Défi quitté. Tes activités restent.'); }, { id: 'quitter-commun' })); return true;
  };
  if (!dessiner()) return; const avant = JSON.stringify(lire().l); await relireCommuns(true).catch(() => {}); if (D().open && $('vue-commun')?.dataset.id === id && JSON.stringify(lire().l) !== avant) { dessiner(); liens.redessiner(); }
}
