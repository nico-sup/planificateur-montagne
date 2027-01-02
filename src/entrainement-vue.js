// « Entraînement » : les sorties d'un jour, à part des séjours. Dans l'ordre : ce que l'on fait, partir tout de suite, ou préparer sa sortie.
import { ALLURES, allureSortie, CLE } from './classiques-vue.js';
import { PRUDENCE } from './depart-vue.js';
import { dernierType, sansGps, TYPES } from './libre.js';
import { gpsPossible } from './natif.js';
import { saisonDe } from './parcours.js';
import { $, ecrire, el, picto } from './ui.js';
// Cinq activités d'abord, celles de la saison. Les autres sont à un appui.
const DEVANT = { hiver: ['rando', 'trail', 'skirando', 'skifond', 'raquettes'], ete: ['rando', 'trail', 'ferrata', 'alpi', 'escalade'] };
const ligne = (id, dessin, titre, sous, onclick) => el('button', { type: 'button', class: 'ligne-sortie', id, onclick }, picto(dessin, 26), el('span', {}, el('strong', {}, titre), el('small', {}, sous)), picto('retour', 20));
export function ecranEntrainement({ chercher, sorties, tracer, enregistrees, pres, demarrer, carte }) {
  const champ = el('input', { id: 'lieu-sorties', autocomplete: 'off', autocapitalize: 'words', spellcheck: 'false', enterkeyhint: 'search', placeholder: 'Un village, un sommet, un lac', role: 'combobox', 'aria-expanded': 'false', 'aria-controls': 'suggestions-sorties', 'aria-autocomplete': 'list' }), liste = el('ul', { id: 'suggestions-sorties', class: 'suggestions', role: 'listbox', 'aria-label': 'Lieux proposés', hidden: true });
  const avant = dernierType(); let type = avant && !ALLURES[avant] ? avant : allureSortie(), devant = DEVANT[saisonDe(new Date())], tout = false; if (!devant.includes(type)) devant = [...devant.slice(0, 4), type];
  const choisir = k => { type = k; if (ALLURES[k]) ecrire(localStorage, CLE, k); maj(); };
  const types = el('div', { class: 'types-libre types-sortie', role: 'group', 'aria-label': 'Ton activité' }, Object.entries(TYPES).map(([k, [nom, p]]) => el('button', { type: 'button', 'data-k': k, onclick: () => choisir(k) }, picto(p, 24), el('span', {}, nom))),
    el('button', { type: 'button', id: 'toutes-activites', onclick: () => { tout = true; maj(); types.querySelector(`[data-k]:not([hidden]):not([data-k=${devant.join(']):not([data-k=')}])`).focus({ preventScroll: true }); } }, picto('ajouter', 24), el('span', {}, 'Plus de choix')));
  const avis = el('p', { class: 'avis', role: 'status' }), sansPosition = el('p', { class: 'alerte' }, 'Cet appareil ne donne pas sa position : l’activité ne peut pas démarrer ici.'), dit = el('p', { class: 'note' }), go = el('button', { type: 'button', class: 'principal lancer', id: 'demarrer-sortie', onclick: () => demarrer(type) }, picto('depart', 26), el('span', {}, 'Démarrer'));
  const tracee = ligne('ouvrir-tracer', 'trace', '', 'Tes points sur la carte, reliés dans ton ordre', tracer), voirCarte = ligne('carte-sortie', 'carte', 'Voir les itinéraires', 'La carte s’ouvre sur cette activité', () => carte(type)), mienne = ligne('mes-sorties', 'garder', 'Mes sorties enregistrées', '', enregistrees);
  const trouve = el('div', { class: 'chercher-sortie' }, el('div', { class: 'champ' }, el('label', { for: 'lieu-sorties' }, 'Trouver un circuit autour d’un lieu'), el('div', { class: 'recherche' }, champ, liste)), pres ? el('button', { type: 'button', class: 'second', id: 'sorties-pres', onclick: pres }, picto('position', 20), el('span', {}, 'Près de moi')) : null), preparer = el('section', { class: 'preparer-sortie' }, el('h3', {}, 'Ou prépare ta sortie'), tracee, trouve, voirCarte, mienne);
  $('vue-entrainement').append(el('header', { class: 'titre' }, el('h2', {}, 'Que veux-tu faire ?')), types, el('section', { class: 'partir-sortie', 'aria-label': 'Partir maintenant' }, avis, sansPosition, go, dit), preparer);
  chercher(champ, liste, x => { champ.value = ''; champ.blur(); sorties(x); });
  const maj = (enRoute = maj.route, n = maj.n) => {
    if (ALLURES[type]) type = allureSortie(); maj.route = enRoute; maj.n = n; const pied = !!ALLURES[type], sans = sansGps(type), part = sans || gpsPossible();
    for (const b of types.children) { const k = b.dataset.k; b.hidden = tout ? !k : !!k && !devant.includes(k); if (k) b.setAttribute('aria-pressed', String(k === type)); }
    avis.hidden = !PRUDENCE[type]; avis.textContent = PRUDENCE[type] || ''; go.hidden = dit.hidden = !part; sansPosition.hidden = part; dit.textContent = sans ? 'L’app compte ton temps. Le GPS reste éteint.' : 'Sans itinéraire : l’app enregistre ta trace, ta distance et ta montée.';
    tracee.querySelector('strong').textContent = enRoute ? 'Reprendre mon tracé' : 'Tracer mon parcours'; tracee.hidden = trouve.hidden = !pied; voirCarte.hidden = pied || sans; mienne.hidden = !n; mienne.querySelector('small').textContent = `${n} sortie${n > 1 ? 's' : ''}`; preparer.hidden = sans && !n;
  };
  return { maj };
}
