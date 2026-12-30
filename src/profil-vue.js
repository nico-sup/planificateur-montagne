// Le haut de l'onglet « Profil » : qui je suis, et ses trois volets (activités, matériel, cartes).
import { monProfil, ouvrirCompte } from './compte-vue.js';
import { onglets } from './journal-vue.js';
import { estInvite, portraitGarde, pseudoGarde } from './mien.js';
import { dispo } from './nuage.js';
import { portrait } from './public-vue.js';
import { initiales } from './groupe.js';
import { SPORTS } from './profil.js';
import { $, el, picto } from './ui.js';
function moi() {
  const p = monProfil(), pseudo = p && !estInvite() ? pseudoGarde() : null, sport = SPORTS.find(([k]) => k === p?.sport)?.[1], dit = estInvite() ? 'En invité, sur ce téléphone' : sport ? `Sport : ${sport.toLowerCase()}` : p ? 'Mon profil' : 'Sur cet appareil';
  return el('div', { class: 'moi-profil' }, pseudo && portraitGarde() ? portrait(portraitGarde(), 64) : el('span', { class: 'initiales', 'aria-hidden': 'true' }, p ? initiales(p.prenom) : picto('personne', 28)), el('div', {}, el('strong', {}, p?.prenom || 'Mon profil'), pseudo ? el('small', { class: 'arobase', translate: 'no' }, `@${pseudo}`) : null, el('small', {}, dit)), dispo ? el('button', { type: 'button', class: 'second', id: 'modifier-profil', onclick: () => ouvrirCompte() }, 'Modifier') : null);
}
export const hautProfil = (actif, aller) => [moi(), onglets(actif, aller)];
// Le bouton « Profil », en haut de l'écran : ma photo, sinon mes initiales.
function majRond() { const p = monProfil(); $('rond-moi').replaceChildren(p && !estInvite() && pseudoGarde() && portraitGarde() ? portrait(portraitGarde(), 28) : p ? initiales(p.prenom) : picto('personne', 20)); }
document.addEventListener('profil', majRond); majRond();
// Le prénom vient de changer dans « Mon compte ».
export const majHautProfil = () => { majRond(); for (const x of document.querySelectorAll('.moi-profil')) x.replaceWith(moi()); };
