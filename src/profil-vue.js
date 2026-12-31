// Le haut de l'onglet « Profil » : qui je suis, et ses trois volets (activités, matériel, cartes).
import { monProfil, ouvrirCompte } from './compte-vue.js';
import { lireCercle, profilPublic } from './amis.js';
import { onglets } from './journal-vue.js';
import { estInvite, portraitGarde, pseudoGarde } from './mien.js';
import { dispo } from './nuage.js';
import { portrait } from './public-vue.js';
import { initiales } from './groupe.js';
import { SPORTS } from './profil.js';
import { $, el, picto } from './ui.js';
let versAmis = () => {};
// Mes abonnés et mes amis, d'un coup d'œil. Un appui ouvre la liste.
const compteurs = () => { const c = lireCercle(), n = (v, un, l) => el('span', {}, el('b', {}, String(v)), ` ${v > 1 ? l : un}`); return el('button', { type: 'button', class: 'cercle-profil', id: 'mes-abonnes', onclick: () => versAmis('amis') }, n(c.abonnes, 'abonné', 'abonnés'), n(c.amis, 'ami', 'amis'), n(c.suivis, 'abonnement', 'abonnements')); };
function moi() {
  const p = monProfil(), pseudo = p && !estInvite() ? pseudoGarde() : null, sport = SPORTS.find(([k]) => k === p?.sport)?.[1], dit = estInvite() ? 'En invité, sur ce téléphone' : sport ? `Sport : ${sport.toLowerCase()}` : p ? 'Mon profil' : 'Sur cet appareil';
  return el('div', { class: 'moi-profil' }, pseudo && portraitGarde() ? portrait(portraitGarde(), 64) : el('span', { class: 'initiales', 'aria-hidden': 'true' }, p ? initiales(p.prenom) : picto('personne', 28)), el('div', {}, el('strong', {}, p?.prenom || 'Mon profil'), pseudo ? el('small', { class: 'arobase', translate: 'no' }, `@${pseudo}`) : null, el('small', {}, dit), pseudo ? el('small', { id: 'profil-ouvert' }, profilPublic() ? 'Profil public' : 'Profil privé') : null), dispo ? el('button', { type: 'button', class: 'second', id: 'modifier-profil', onclick: () => ouvrirCompte() }, 'Modifier') : null, pseudo ? compteurs() : null);
}
export const hautProfil = (actif, aller) => { versAmis = aller; return [moi(), onglets(actif, aller)]; };
// Le bouton « Profil », en haut de l'écran : ma photo, sinon mes initiales.
function majRond() { const p = monProfil(); $('rond-moi').replaceChildren(p && !estInvite() && pseudoGarde() && portraitGarde() ? portrait(portraitGarde(), 44) : p ? initiales(p.prenom) : picto('personne', 26)); }
document.addEventListener('profil', majRond); majRond();
// Le prénom vient de changer dans « Mon compte ».
export const majHautProfil = () => { majRond(); for (const x of document.querySelectorAll('.moi-profil')) x.replaceWith(moi()); };
