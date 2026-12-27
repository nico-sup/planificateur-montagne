// « Comment ça marche » : trois étapes, les couleurs, les boutons, les mots, et quoi faire si ça tourne mal.
import { NIVEAUX } from './sections.js';
import { ecrire } from './stockage.js';
import { $, el, picto } from './ui.js';
const ETAPES = [['Dis où et combien de jours', 'Un lieu, un nombre de jours, où tu dors. Le reste est facultatif.'], ['Compare les séjours', 'Chacun montre sa trace, ses refuges et ses passages difficiles. Touche la carte pour l’agrandir.'], ['Pars avec', 'L’app te situe sur le chemin, même sans réseau si tu as gardé la carte avant de partir.']];
const BOUTONS = [['trace', 'Trace', 'Cache le tracé pour voir le vrai chemin sur la carte'], ['pente', 'Pente', 'Les zones raides, du jaune (20°) au violet (paroi)'], ['niveau', 'Difficulté', 'Le chemin en vert, bleu, rouge ou noir, comme les pistes de ski'], ['fiable', 'Fiabilité', 'En rouge : chemin mal décrit. Touche-le pour voir un détour'], ['planb', 'Plan B', 'Les chemins de secours'], ['fond', 'Fond de carte', 'Topo, photo aérienne, IGN'], ['position', 'Ma position', 'Où tu es sur le parcours, l’abri le plus proche, les secours'], ['passage', 'Passer ici', 'Ajoute un lieu par lequel passer']];
const MOTS = [['Boucle', 'Tu reviens à ton point de départ.'], ['Traversée', 'Tu arrives ailleurs : il faut un bus, un taxi ou une deuxième voiture.'], ['Montée (dénivelé)', 'Tout ce que tu grimpes dans la journée. Compte environ une heure pour 300 à 400 m.'], ['Refuge gardé', 'Un gardien, des lits, souvent un repas. On réserve.'], ['Cabane', 'Un abri sans gardien. Prends duvet, réchaud et nourriture.'], ['T1 à T6', 'L’échelle suisse des sentiers. T1 : chemin facile. T3 : passages à pic, parfois les mains. À partir de T4, il faut de l’expérience.'], ['Trace GPX', 'Le fichier du parcours, pour une montre, Strava ou une autre app de rando.'], ['Topo', 'La carte détaillée, avec les courbes de niveau et les sentiers.']];
const liste = (l, icone) => el('ul', { class: 'liste-aide' }, l.map(([a, b, c]) => el('li', {}, icone ? el('i', {}, picto(a, 20)) : null, el('span', {}, el('strong', {}, icone ? b : a), el('small', {}, icone ? c : b)))));
export function ouvrirAide() {
  const d = $('aide'); ecrire(localStorage, 'pm-aide', '1'); $('ouvrir-aide').hidden = true;
  d.replaceChildren(el('div', { class: 'tete-feuille' }, el('h2', { id: 't-aide' }, 'Comment ça marche'), el('button', { type: 'button', class: 'rond', 'aria-label': 'Fermer', onclick: () => d.close() }, picto('fermer'))),
    el('ol', { class: 'pas-aide' }, ETAPES.map(([t, x]) => el('li', {}, el('strong', {}, t), el('span', {}, x)))),
    el('h3', {}, 'Les couleurs du chemin'), el('ul', { class: 'liste-aide' }, NIVEAUX.map(n => el('li', {}, el('b', { class: 'trait-aide', style: `--c:${n.couleur}` }), el('span', {}, el('strong', {}, n.nom), el('small', {}, n.aide[0].toUpperCase() + n.aide.slice(1)))))),
    el('details', { class: 'plus' }, el('summary', {}, 'Les boutons de la carte'), liste(BOUTONS, true)), el('details', { class: 'plus' }, el('summary', {}, 'Les mots de la montagne'), liste(MOTS)),
    el('div', { class: 'avis' }, el('strong', {}, 'En cas de problème'), el('p', {}, 'Le 112 marche dans toute l’Europe, même sans réseau de ton opérateur. Donne ta position : l’app l’affiche dans « Ma position ». L’app prépare et guide, mais une carte peut se tromper : sur place, c’est le terrain et la météo qui décident.')),
    el('button', { type: 'button', class: 'principal', onclick: () => d.close() }, 'J’ai compris'));
  if (!d.open) d.showModal(); d.scrollTop = 0;
}
