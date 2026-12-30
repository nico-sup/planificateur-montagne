// Les sorties d'un jour autour d'un lieu : circuits balisés et boucles depuis les parkings proches (src/classiques.js).
import { alertes, enBref, hautProp, profil } from './fiche-vue.js';
import { duree } from './geo.js';
import { imagesSejour } from './apercu-vue.js';
import { vitesse } from './tente.js';
import { REGLAGES } from './sac.js';
import { creditTrace } from './traces-vue.js';
import { el, picto, ecrire, lireStock } from './ui.js';
// Course ou marche : seuls le temps et le sac changent, pas les chemins. Le choix est gardé d'une fois à l'autre.
export const ALLURES = { trail: ['Course', 7], rando: ['Marche', 4] }, CLE = 'pm-allure-sortie';
export const allureSortie = () => (ALLURES[lireStock(localStorage, CLE)] ? lireStock(localStorage, CLE) : 'trail');
export const criteresSortie = (lieu, a, personnes) => ({ zone: lieu.nom, point: JSON.stringify({ nom: lieu.nom, coord: lieu.coord, pays: lieu.pays, type: lieu.type }), jours: 1, personnes, forme: 'boucle', activite: a, rythme: ALLURES[a][1], kmMin: 0, kmMax: 40, ...REGLAGES[a] });
export function changerAllure(s, a) {
  ecrire(localStorage, CLE, a); s.criteres = { ...s.criteres, activite: a, rythme: ALLURES[a][1] }; s.fiches = {};
  for (const p of s.props) { for (const e of p.etapes) e.heures = duree(e.km, e.dplus, vitesse(s.criteres)); p.bilan.heures = p.etapes.reduce((x, e) => x + e.heures, 0); }
}
export const saufHiver = t => { const m = t.getMonth(); return m > 3 && m < 10; };
export function listeSorties(s, { voir, choisir, garder, surCarte, allure, reessayer, aujourdhui = new Date() }) {
  const a = s.criteres.activite, course = a === 'trail', carte = (p, i) => el('div', { class: 'proposition sortie', id: `p${i}`, onclick: ev => ev.target.closest('button,summary,a') || voir(i) },
    hautProp(p, el('p', { class: 'variante' }, p.classique === 'camptocamp' ? 'Trace Camptocamp' : p.classique === 'balise' ? 'Circuit balisé' : 'Tracé par l’app'), course ? 'Course' : 'Marche'), p.accroche ? el('p', {}, p.accroche) : null,
    el('dl', { class: 'trajet' }, el('div', {}, el('dt', {}, 'Départ'), el('dd', {}, p.etapes[0].points[0].nom))), imagesSejour(p, s.props), enBref(p), profil(p, false), alertes(p.bilan.graves),
    el('div', { class: 'rang pleins' }, el('button', { type: 'button', class: 'principal', onclick: () => choisir(i) }, 'Voir cette sortie'), el('button', { type: 'button', class: 'second', onclick: () => surCarte(i, p) }, 'Sur la carte'), garder?.(i)), creditTrace(p.camptocamp));
  const ici = s.props.map((p, i) => [p, i]).filter(([p]) => !p.voisin), pres = s.props.map((p, i) => [p, i]).filter(([p]) => p.voisin), haut = Math.max(...s.props.map(p => p.bilan.max));
  return [
    el('div', { class: 'segments boutons', role: 'group', 'aria-label': 'Course ou marche' }, Object.entries(ALLURES).map(([k, [t]]) => el('button', { type: 'button', 'aria-pressed': String(k === a), onclick: () => k !== a && allure(k) }, t))),
    s.sansCircuits ? el('div', { class: 'avis' }, el('strong', {}, 'Circuits balisés non chargés'), el('p', {}, 'Le serveur de cartes est occupé. Ces boucles sont tracées par l’app, sur les sentiers de la carte.'), el('button', { type: 'button', class: 'second', id: 'reessayer-circuits', onclick: reessayer }, 'Réessayer')) : null, !saufHiver(aujourdhui) && haut > 900 ? el('p', { class: 'avis' }, 'En cette saison, il peut y avoir de la neige ou du verglas là-haut. Vérifie les conditions avant de partir.') : null,
    ...ici.map(x => carte(...x)), pres.length ? el('h2', { class: 'separe' }, ici.length ? 'Tout près aussi' : 'Tout près') : null, ...pres.map(x => carte(...x)),
    el('p', { class: 'note' }, 'Circuits balisés et sentiers : © contributeurs OpenStreetMap. L’app ne sait pas combien de personnes suivent chaque parcours. Un sentier peut être fermé : regarde les panneaux au départ.'),
  ].filter(Boolean);
}
// Le bouton qui mène aux sorties, sous le champ du lieu.
export const boutonSorties = (nom, aller) => el('button', { type: 'button', class: 'second sorties-ici', onclick: aller }, picto('trace', 20), el('span', {}, `Sorties d’un jour : ${nom}`));
