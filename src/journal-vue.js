// La page « Mes activités », dans l'onglet « Profil » à côté du matériel et des cartes, et la page d'une activité avec sa trace sur la carte.
import { gpxActivite, journee, morceaux, temps } from './activite.js';
import { nomFichier, telecharger } from './export.js';
import { pastilleAmis, pastilleCartes } from './collection-vue.js';
import { pictoDe } from './defi.js';
import { allure, aRecaler } from './libre.js';
import { boutonType } from './type-vue.js';
import { pastillePret } from './pret-vue.js';
import { $, el, km, nb, picto, svg } from './ui.js';
const quand = q => { const d = new Date(q); return `${d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}, ${d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`; };
const chiffres = l => el('dl', { class: 'chiffres' }, l.filter(Boolean).map(([a, b]) => el('div', {}, el('dt', {}, a), el('dd', {}, b))));
const jour = a => (a.x.etapes ? `Séjour de ${a.x.etapes.length} jours` : a.jours > 1 ? `Jour ${a.x.j + 1}` : null), sousTitre = a => [jour(a), a.titre !== a.nom && a.titre].filter(Boolean).join(' : ');
// Ce qui est préparé d'un côté (« Séjours »), ce qui est à moi de l'autre (« Profil »).
const PREPARE = [['sejours', 'Séjours'], ['sorties', 'Sorties']], PROFIL = [['activites', 'Activités'], ['materiel', 'Mes affaires'], ['amis', 'Amis'], ['collection', 'Timbres']];
export const onglets = (actif, aller) => el('div', { class: 'segments boutons onglets-sejours', role: 'group', 'aria-label': 'Ce que tu veux voir' }, (PROFIL.some(([k]) => k === actif) ? PROFIL : PREPARE).map(([k, n]) => el('button', { type: 'button', 'data-onglet': k, 'aria-pressed': String(k === actif), onclick: () => k !== actif && aller(k) }, n, k === 'collection' ? pastilleCartes() : k === 'amis' ? pastilleAmis() : k === 'materiel' ? pastillePret() : null)));
// Le dessin de la trace, en petit, sans carte ni réseau.
export function vignette(x) {
  const l = morceaux(x), p = l.flat(); if (p.length < 2) return el('span', { class: 'vignette' }, picto(x.salle ? pictoDe(x.type) : 'trace', 28)); const T = 64, B = 8, c = Math.cos(p[0][1] * Math.PI / 180), X = p.map(q => q[0] * c), Y = p.map(q => q[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), e = (T - 2 * B) / Math.max(x1 - x0, y1 - y0, 1e-6), mx = (T - (x1 - x0) * e) / 2, my = (T - (y1 - y0) * e) / 2;
  return el('span', { class: 'vignette' }, svg('svg', { viewBox: `0 0 ${T} ${T}`, 'aria-hidden': 'true' }, ...l.map(m => { const n = Math.max(1, Math.floor(m.length / 120)); return svg('polyline', { points: m.filter((_, k) => k % n === 0 || k === m.length - 1).map(q => `${(mx + (q[0] * c - x0) * e).toFixed(1)},${(T - my - (q[1] - y0) * e).toFixed(1)}`).join(' '), fill: 'none', stroke: 'currentColor', 'stroke-width': 3, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }); })));
}
export function montrerJournal(l, { ouvrir, haut, demarrer, ajouter, defi = null }) {
  const tout = journee(l.map(a => a.x)), carte = a => el('li', {}, el('button', { type: 'button', 'data-journal': a.id, onclick: () => ouvrir(a) }, vignette(a.x), el('span', {}, el('strong', {}, a.nom), el('small', {}, quand(a.x.debut)), sousTitre(a) ? el('small', {}, sousTitre(a)) : null, el('b', {}, a.x.salle ? temps(a.x.duree) : `${km(a.x.km)} km, ${a.x.libre && a.x.max == null && !a.x.dplus ? '' : `${nb(a.x.dplus)} m de montée, `}${temps(a.x.duree)}`)), picto('retour', 20)));
  $('vue-activites').replaceChildren(...[...haut(), defi].filter(Boolean), el('header', { class: 'titre' }, el('h1', {}, 'Mes activités'), el('p', { class: 'note' }, 'Chaque activité terminée est enregistrée ici, avec sa trace.'), el('button', { type: 'button', class: 'second', id: 'ajouter-activite', onclick: ajouter }, picto('ajouter', 20), 'Ajouter une activité oubliée')),
    ...(l.length ? [l.length > 1 ? chiffres([['Activités', nb(l.length)], ['Distance', `${km(tout.km)} km`], ['Montée', `${nb(tout.dplus)} m`]]) : null, el('ul', { class: 'activites' }, l.map(carte))].filter(Boolean) : [el('div', { class: 'vide' }, el('h2', {}, 'Rien pour l’instant'), el('p', {}, 'Touche « Démarrer » au départ, puis « Terminer » à l’arrivée : ta trace se range ici toute seule.'), el('button', { type: 'button', class: 'principal', onclick: demarrer }, 'Démarrer une activité'))]));
}
// `voirSejour` manque quand le séjour a été supprimé.
export function montrerActivite(a, { voirSejour, supprimer, toutes, avis = null, publier = null, proposer = null, gagne = null, changer = null }) {
  const { x } = a, trace = morceaux(x).length > 0, sansAlt = x.libre && x.max == null && !x.dplus;
  $('vue-activite').replaceChildren(...[el('header', { class: 'titre' }, el('h1', {}, a.nom), sousTitre(a) ? el('p', {}, sousTitre(a)) : null, el('p', { class: 'note' }, quand(x.debut)), changer ? boutonType(changer, 'changer-type') : null), ...[gagne].flat(), proposer,
    chiffres(x.salle ? [['Temps', temps(x.duree)]] : [['Distance', `${km(x.km)} km`], ['Montée', sansAlt ? '–' : `${nb(x.dplus)} m`], ['Descente', sansAlt || (x.dit && !trace) ? '–' : `${nb(x.dmoins)} m`], ['Temps', temps(x.duree)], !x.dit && [x.libre ? 'En mouvement' : 'En marche', temps(x.mouvement)], allure(x.km, x.mouvement, x.type) && ['Allure', allure(x.km, x.mouvement, x.type)], Number.isFinite(x.max) && ['Point haut', `${nb(x.max)} m`]]),
    a.prevu ? el('p', { class: 'note' }, `Prévu ce jour-là : ${km(a.prevu.km)} km et ${nb(a.prevu.dplus)} m de montée.`) : null,
    aRecaler(x) ? el('p', { class: 'note', id: 'a-recaler' }, sansAlt ? 'Le téléphone n’a pas donné l’altitude. Je calcule la montée avec le relief dès qu’il y a du réseau.' : 'Montée mesurée par le téléphone. Je l’affine avec le relief dès qu’il y a du réseau.') : null,
    x.estime > .05 ? el('p', { class: 'note' }, `Dont ${km(x.estime)} km estimés, pendant que le téléphone ne mesurait pas ta position.`) : null,
    x.etapes ? el('section', { class: 'bloc', id: 'jours-activite' }, el('h2', {}, 'Jour par jour'), el('ol', { class: 'jours-ajoutes' }, x.etapes.map((e, i) => el('li', {}, el('strong', {}, `Jour ${i + 1}`), el('span', {}, `${km(e.km)} km, ${nb(e.dplus)} m de montée, ${temps(e.duree)}`))))) : null,
    trace || x.salle ? null : el('p', { class: 'note' }, x.dit ? 'Ajoutée après coup, sans trace.' : 'Trop peu de positions reçues : il n’y a pas de trace à dessiner.'),
    el('div', { class: 'rang pleins' }, trace ? el('button', { type: 'button', class: 'principal', id: 'gpx-activite', onclick: () => telecharger(x.libre ? `${nomFichier(a.nom)}_${new Date(x.debut).toLocaleDateString('sv-SE')}.gpx` : `${nomFichier(a.nom)}_j${x.j + 1}_marche.gpx`, gpxActivite(x, a.jours > 1 ? `${a.nom}, J${x.j + 1}` : a.nom), 'application/gpx+xml') }, 'GPX pour Strava') : null, publier, avis, voirSejour ? el('button', { type: 'button', class: 'second', id: 'sejour-activite', onclick: voirSejour }, 'Voir le séjour') : null, el('button', { type: 'button', class: 'second', id: 'toutes-activites', onclick: toutes }, 'Toutes mes activités')),
    el('details', { class: 'plus' }, el('summary', {}, 'Supprimer cette activité'), el('p', { class: 'note' }, x.feed ? 'Les timbres déjà gagnés restent dans ta collection. Ta publication reste dans le feed : retire-la depuis le feed si tu ne veux plus la montrer.' : 'Les timbres déjà gagnés restent dans ta collection.'), el('button', { type: 'button', class: 'second', id: 'supprimer-activite', onclick: supprimer }, 'Supprimer'))].filter(Boolean));
}
