// Le haut de l'onglet « Profil » : qui je suis, et ses trois volets (activités, matériel, cartes).
import { monProfil, ouvrirCompte } from './compte-vue.js';
import { lireCercle, liste, profilPublic } from './amis.js';
import { lireGouts } from './gouts.js';
import { ouvrirGouts, puces } from './gouts-vue.js';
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
  return el('div', { class: 'moi-profil' }, p && !estInvite() && portraitGarde() ? portraitTouchable(portraitGarde(), 76) : el('span', { class: 'initiales', 'aria-hidden': 'true' }, p ? initiales(p.prenom) : picto('personne', 30)), pseudo ? compteurs() : null,
    el('div', { class: 'qui-suis-je' }, el('strong', {}, p?.prenom || 'Mon profil'), pseudo ? el('small', {}, el('span', { class: 'arobase', translate: 'no' }, `@${pseudo}`), ' ', el('span', { id: 'profil-ouvert', class: ouvert ? null : 'ferme' }, ouvert ? null : picto('cadenas', 15), ouvert ? 'Profil public' : 'Profil privé')) : el('small', {}, dit)),
    puces(lireGouts() || { activites: [], gouts: [] }, 4), el('div', { class: 'gestes-moi' }, dispo ? el('button', { type: 'button', class: 'second', id: 'modifier-profil', onclick: () => ouvrirCompte() }, 'Modifier le profil') : null, el('button', { type: 'button', class: 'second', id: 'mes-gouts', onclick: () => ouvrirGouts() }, 'Mes goûts')));
}
export const hautProfil = (actif, aller) => { versAmis = aller; return [moi(), onglets(actif, aller)]; };
// Le bouton « Profil », en haut de l'écran : ma photo, sinon mes initiales.
// Redessiné seulement s'il change : remplacer une image par la même la ferait disparaître un instant.
let vu = null;
function majRond() { const p = monProfil(), photo = p && !estInvite() ? portraitGarde() : null, neuf = photo || (p ? initiales(p.prenom) : ''); if (neuf === vu) return; vu = neuf; $('rond-moi').replaceChildren(photo ? portrait(photo, 44) : p ? neuf : picto('personne', 26)); }
document.addEventListener('profil', majRond); majRond();
document.addEventListener('portrait', () => majHautProfil());
// Le prénom vient de changer dans « Mon compte ».
export const majHautProfil = () => { majRond(); for (const x of document.querySelectorAll('.moi-profil')) x.replaceWith(moi()); };
