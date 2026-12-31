// Le haut de l'onglet « Profil » : qui je suis, et ses trois volets (activités, matériel, cartes).
import { monProfil, ouvrirCompte } from './compte-vue.js';
import { lireCercle, liste, profilPublic } from './amis.js';
import { onglets } from './journal-vue.js';
import { estInvite, portraitGarde, pseudoGarde } from './mien.js';
import { dispo } from './nuage.js';
import { portrait, portraitTouchable } from './public-vue.js';
import { initiales } from './groupe.js';
import { SPORTS } from './profil.js';
import { $, el, picto } from './ui.js';
let versAmis = () => {};
// Mes amis et mes abonnés, d'un coup d'œil. Chaque nombre ouvre sa liste.
const compteurs = () => { const c = lireCercle(), n = (k, v, un, l) => el('button', { type: 'button', 'data-cercle': k, onclick: () => { Object.assign(liste, { voir: k, ici: true }); versAmis('amis'); } }, el('b', {}, String(v)), ' ', el('span', {}, v > 1 ? l : un)); return el('div', { class: 'cercle-profil', id: 'mes-abonnes', role: 'group', 'aria-label': 'Amis et abonnés' }, n('amis', c.amis, 'ami', 'amis'), n('abonnes', c.abonnes, 'abonné', 'abonnés'), n('suivis', c.suivis, 'abonnement', 'abonnements')); };
function moi() {
  const p = monProfil(), pseudo = p && !estInvite() ? pseudoGarde() : null, sport = SPORTS.find(([k]) => k === p?.sport)?.[1], dit = estInvite() ? 'En invité, sur ce téléphone' : sport ? `Sport : ${sport.toLowerCase()}` : p ? 'Mon profil' : 'Sur cet appareil', ouvert = profilPublic();
  return el('div', { class: 'moi-profil' }, pseudo && portraitGarde() ? portraitTouchable(portraitGarde(), 76) : el('span', { class: 'initiales', 'aria-hidden': 'true' }, p ? initiales(p.prenom) : picto('personne', 30)), pseudo ? compteurs() : null,
    el('div', { class: 'qui-suis-je' }, el('strong', {}, p?.prenom || 'Mon profil'), pseudo ? el('small', {}, el('span', { class: 'arobase', translate: 'no' }, `@${pseudo}`), ' ', el('span', { id: 'profil-ouvert', class: ouvert ? null : 'ferme' }, ouvert ? null : picto('cadenas', 15), ouvert ? 'Profil public' : 'Profil privé')) : el('small', {}, dit)),
    dispo ? el('button', { type: 'button', class: 'second', id: 'modifier-profil', onclick: () => ouvrirCompte() }, 'Modifier le profil') : null);
}
export const hautProfil = (actif, aller) => { versAmis = aller; return [moi(), onglets(actif, aller)]; };
// Le bouton « Profil », en haut de l'écran : ma photo, sinon mes initiales.
function majRond() { const p = monProfil(); $('rond-moi').replaceChildren(p && !estInvite() && pseudoGarde() && portraitGarde() ? portrait(portraitGarde(), 44) : p ? initiales(p.prenom) : picto('personne', 26)); }
document.addEventListener('profil', majRond); majRond();
// Le prénom vient de changer dans « Mon compte ».
export const majHautProfil = () => { majRond(); for (const x of document.querySelectorAll('.moi-profil')) x.replaceWith(moi()); };
