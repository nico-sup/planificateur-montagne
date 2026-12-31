// Le tuto du premier lancement : quelques écrans, qu'on peut passer, sur toute la hauteur du téléphone. Il se rouvre depuis les réglages. « Comment ça marche » (aide.js) garde le détail.
import { profilGarde } from './mien.js';
import { dispo } from './nuage.js';
import { ecrire, lireStock } from './stockage.js';
import { $, el, picto, svg } from './ui.js';
const CLE = 'pm-tuto';
const trace = () => svg('svg', { viewBox: '0 0 240 70', class: 'tuto-trace' }, svg('path', { d: 'M6 62L48 34L74 46L122 12L160 38L190 26L234 60', class: 'fond' }), svg('path', { d: 'M6 62L48 34L74 46L122 12', class: 'fait' }), svg('circle', { cx: 122, cy: 12, r: 7 }));
// Un morceau de fiche ou de liste, dessiné comme dans l'app.
const fiche = (pic, titre, sous) => el('span', { class: 'tuto-fiche' }, el('i', {}, picto(pic, 24)), el('span', {}, el('b', {}, titre), el('small', {}, sous))), bouton = (pic, texte, plus = '') => el('span', { class: `tuto-bouton ${plus}` }, picto(pic, 22), texte);
const prenom = () => profilGarde()?.prenom || '', nomDuProfil = () => prenom() || 'Mon profil';
// Des images faites avec les vrais morceaux de l'app : on reconnaît ensuite les boutons. Décor seulement, donc muettes pour un lecteur d'écran.
// Chaque écran : un titre, une phrase, l'image, puis quelques repères à lire si on veut.
const ecrans = () => [
  ['Choisis où partir', 'L’app trace ton itinéraire, jour par jour.',
    [el('span', { class: 'tuto-choix' }, el('b', {}, 'Je sais où'), el('span', {}, 'Propose-moi')), el('span', { class: 'tuto-champ' }, 'Chamonix, un refuge, un col')],
    ['« Je sais où » : écris un lieu, ou touche la carte.', '« Propose-moi » : l’app compare les massifs pour toi.', 'Règle les jours, la distance et la difficulté. Le reste est facultatif.']],
  ['Garde ceux qui te plaisent', 'Compare les propositions, puis enregistre la bonne.',
    [trace(), bouton('garder', 'Enregistrer')],
    ['Touche « Enregistrer » : le séjour va dans « Séjours ».', 'Le reste s’efface tout seul.', 'Chaque séjour a ses rubriques : étapes, météo, accès, budget, sac.']],
  ['Touche la carte', 'Chaque repère ouvre une fiche en bas de l’écran.',
    [el('span', { class: 'tuto-reperes' }, el('b', { class: 'nuit' }, '1'), el('b', {}, picto('col', 20)), el('b', {}, picto('lac', 20)), el('b', { class: 'doute' }, '!')), fiche('lac', 'Lac Blanc', 'Photos, Maps, passer par ici')],
    ['Un refuge, un col, un lac : photos, avis et réservation.', 'Un « ! » : un passage délicat, avec son détour quand il existe.', 'En haut, choisis ce que la carte montre : pente, difficulté, un seul jour.']],
  ['Trouve un itinéraire', 'L’onglet « Carte » montre ceux que d’autres ont partagés.',
    [fiche('carte', 'Crête du soir', '4 étoiles sur 5'), bouton('carte', 'Carte')],
    ['Tu y vois aussi les circuits connus : approche la carte.', 'Pour partager le tien, ouvre-le et touche « Noter et partager ».', 'Rien n’est partagé sans toi : tes séjours restent privés.']],
  ['Prépare chaque jour', 'Tout se passe dans la rubrique « Étapes ».',
    [fiche('trace', 'Deux chemins', 'Un tranquille, un sportif'), fiche('refuge', 'Refuge complet ?', 'Où dormir à la place')],
    ['Deux chemins : pas le même niveau, mais le même refuge le soir.', 'Refuge complet ? L’app cherche un autre toit et refait les étapes.', 'Avant de partir, touche « Garder hors ligne » : la carte marche sans réseau.']],
  ['Le jour J, touche « Démarrer »', 'L’app te situe sur le chemin et compte tes kilomètres.',
    [el('span', { class: 'tuto-rond plein' }, picto('depart', 44)), trace()],
    ['Elle te prévient si tu t’éloignes de la trace.', '« Terminer » range ta trace dans « Mes activités ».', 'Tu la retrouves en haut, dans « Profil », avec le temps et le dénivelé.']],
  ...(dispo ? [['Partez à plusieurs', 'Crée un groupe depuis un séjour et envoie le lien.',
    [el('span', { class: 'tuto-gens' }, ...['L', 'T', 'C'].map(x => el('b', {}, x))), bouton('groupe', 'Partir en groupe', 'du-groupe')],
    ['Vous hésitez ? Le groupe vote entre deux ou trois séjours.', 'Démarrez ensemble : chacun voit les autres sur la carte, seulement s’ils le veulent.', 'Tes proches peuvent te suivre avec un simple lien.']],
  ['Partagez le sac', 'Une seule tente, une seule pharmacie : inutile de tout porter en double.',
    [fiche('sac', 'Le sac du groupe', 'Il reste 3 objets à prendre'), bouton('groupe', 'Je prends ma part', 'du-groupe')],
    ['Note ton matériel dans « Profil », « Mes affaires » : le groupe voit ce que tu peux apporter.', 'L’app propose qui porte quoi, à poids égal. Vous ajustez.', 'Tu le retrouves en haut du séjour et en bas, dans « Groupes ».']]] : []),
  ['Rends ton app unique', 'Chaque sortie raconte ton histoire, et ton profil l’écrit pour toi.',
    [fiche('personne', nomDuProfil(), 'Ton profil n’appartient qu’à toi'), el('span', { class: 'tuto-themes' }, ...['#faf7ee', '#16211b', '#3d2a55', '#0f4c5c', '#c8793a', '#7c8f5a'].map(c => el('i', { style: `background:${c}` })))],
    ['Un col, une nuit en refuge, un beau dénivelé : tu gagnes un timbre, sans rien faire de plus.', 'Tes sorties et tes affaires se rangent dans « Profil », le rond en haut. Personne n’aura le même que toi.', 'Choisis tes couleurs dans « Réglages ». Tu peux aussi y revoir ce tuto.']],
  ['En cas de problème, touche SOS', 'Le bouton rouge est en haut de chaque page.',
    [el('span', { class: 'tuto-sos' }, 'SOS')],
    ['Il te donne le numéro à appeler et le texte à lire, avec ta position.', 'L’app peut se tromper : sur place, fie-toi au terrain et à la météo.']],
];
let i = 0, vise = null, arret = 0;
const doux = () => (matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth'), piste = () => $('tuto').querySelector('.tuto-piste');
// Noté avant de fermer : l'événement « close » arrive trop tard si l'app est quittée juste après.
const quitter = () => { ecrire(localStorage, CLE, '1'); $('tuto').close(); };
// Tous les écrans sont posés côte à côte : le doigt fait glisser la piste elle-même, comme des photos. Rien n'est redessiné en route.
function dessiner() {
  const d = $('tuto'), l = ecrans();
  d.replaceChildren(el('div', { class: 'tete-feuille' }, el('p', { class: 'note', id: 'tuto-ou' }), el('button', { type: 'button', class: 'lien', id: 'tuto-passer', onclick: quitter }, 'Passer')),
    el('div', { class: 'tuto-piste' }, l.map(([titre, texte, image, points], k) => el('section', { class: 'tuto-scene', 'aria-labelledby': `t-tuto-${k}` }, el('div', { class: 'tuto-image', 'aria-hidden': 'true' }, image), el('h2', { id: `t-tuto-${k}`, tabindex: '-1' }, titre), el('p', { class: 'tuto-dit' }, texte), el('ul', { class: 'tuto-liste' }, points.map(x => el('li', {}, x)))))),
    el('div', { class: 'tuto-points', 'aria-hidden': 'true' }, l.map(() => el('i', {}))),
    el('div', { class: 'rang pleins' }, el('button', { type: 'button', class: 'second', id: 'tuto-avant', onclick: () => aller(-1) }, 'Retour'), el('button', { type: 'button', class: 'principal', id: 'tuto-suite', onclick: () => (i === l.length - 1 ? quitter() : aller(1)) }, 'Suivant')));
  const p = piste(); p.addEventListener('scroll', suivre, { passive: true }); for (const e of ['touchstart', 'wheel']) p.addEventListener(e, () => { vise = null; }, { passive: true }); dire(0);
}
// Ce qui entoure la piste : le compte, les points et les deux boutons.
function dire(k) {
  const d = $('tuto'), s = [...d.querySelectorAll('.tuto-scene')], n = s.length; i = k; d.setAttribute('aria-labelledby', `t-tuto-${k}`); $('tuto-ou').textContent = `${k + 1} sur ${n}`;
  s.forEach((x, j) => { x.inert = j !== k; x.classList.toggle('ici', j === k); }); d.querySelectorAll('.tuto-points i').forEach((x, j) => x.classList.toggle('ici', j === k));
  $('tuto-avant').hidden = !k; $('tuto-suite').textContent = k === n - 1 ? 'C’est parti' : 'Suivant'; $('tuto-passer').textContent = k === n - 1 ? 'Fermer' : 'Passer';
}
function suivre() {
  const p = piste(); if (!p?.clientWidth) return; const x = p.scrollLeft / p.clientWidth; if (vise != null) { if (Math.abs(x - vise) < .02) arriver(); return; }
  const k = Math.max(0, Math.min(p.children.length - 1, Math.round(x))); if (k !== i) { dire(k); p.children[k].scrollTop = 0; }
}
const arriver = () => { clearTimeout(arret); vise = null; $('tuto').querySelector('.tuto-scene.ici h2')?.focus({ preventScroll: true }); };
function aller(n) {
  const p = piste(), k = i + n; if (k < 0 || k >= p.children.length) return; p.children[k].scrollTop = 0; dire(k); vise = k; clearTimeout(arret); p.scrollTo({ left: k * p.clientWidth, behavior: doux() });
  arret = setTimeout(() => { if (vise !== k) return; p.scrollLeft = k * p.clientWidth; arriver(); }, 700);
}
// Au premier lancement, un mot d'accueil avant de commencer. Il s'efface tout seul, ou d'un toucher.
function accueillir() {
  const nom = prenom(), v = el('div', { class: 'tuto-accueil', role: 'status' }, el('span', { class: 'tuto-rond' }, picto('col', 44)), el('strong', {}, nom ? `Salut ${nom} !` : 'Bienvenue !'), el('p', {}, 'Je te fais découvrir l’app. Ça prend une minute.')), finir = () => { clearTimeout(t); v.classList.add('part'); setTimeout(() => v.remove(), 350); }, t = setTimeout(finir, 2800);
  v.addEventListener('click', finir); $('tuto').append(v);
}
// Une seule fois sur chaque téléphone, sauf si la personne le redemande.
export function proposerTuto(voulu = false) {
  if (!voulu && lireStock(localStorage, CLE) === '1' || document.querySelector('dialog[open]')) return false; vise = null; dessiner(); if (!voulu) accueillir(); $('tuto').showModal(); piste().scrollLeft = 0; $('t-tuto-0').focus({ preventScroll: true }); return true;
}
// Un compte tout neuf voit le tuto, même sur un téléphone où quelqu'un l'avait déjà passé.
export const tutoAVoir = () => ecrire(localStorage, CLE, null);
export function brancherTuto() {
  const d = $('tuto'); d.addEventListener('close', () => { clearTimeout(arret); ecrire(localStorage, CLE, '1'); });
  d.addEventListener('keydown', ev => { const n = { ArrowRight: 1, ArrowLeft: -1 }[ev.key]; if (n) { ev.preventDefault(); aller(n); } });
  // Téléphone tourné : on reste sur le même écran.
  addEventListener('resize', () => { if (d.open) { const p = piste(); vise = null; p.scrollLeft = i * p.clientWidth; } });
}
