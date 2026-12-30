// Le tuto du premier lancement : cinq écrans, qu'on peut passer. Il se rouvre depuis les réglages. « Comment ça marche » (aide.js) garde le détail.
import { dispo } from './nuage.js';
import { ecrire, lireStock } from './stockage.js';
import { $, el, picto, svg } from './ui.js';
const CLE = 'pm-tuto';
const trace = () => svg('svg', { viewBox: '0 0 240 70', class: 'tuto-trace' }, svg('path', { d: 'M6 62L48 34L74 46L122 12L160 38L190 26L234 60', class: 'fond' }), svg('path', { d: 'M6 62L48 34L74 46L122 12', class: 'fait' }), svg('circle', { cx: 122, cy: 12, r: 7 }));
// Des images faites avec les vrais morceaux de l'app : on reconnaît ensuite les boutons. Décor seulement, donc muettes pour un lecteur d'écran.
const ecrans = () => [
  ['Choisis où partir', 'Touche « Je sais où » et écris un lieu. Ou touche « Propose-moi » : l’app compare les massifs pour toi. Elle trace ensuite l’itinéraire, jour par jour.',
    [el('span', { class: 'tuto-choix' }, el('b', {}, 'Je sais où'), el('span', {}, 'Propose-moi')), el('span', { class: 'tuto-champ' }, 'Chamonix, un refuge, un col')]],
  ['Enregistre ceux qui te plaisent', 'Compare les propositions, puis touche « Enregistrer ». Seuls les séjours enregistrés vont dans « Séjours ». Le reste s’efface tout seul.',
    [trace(), el('span', { class: 'tuto-bouton' }, picto('garder', 22), 'Enregistrer')]],
  ['Le jour J, touche « Démarrer »', 'L’app compte tes kilomètres et te situe sur le chemin. « Terminer » range ta trace dans « Mes activités ». Avant de partir, touche « Garder hors ligne » : la carte marche alors sans réseau.',
    [el('span', { class: 'tuto-rond' }, picto('depart', 44)), trace()]],
  dispo ? ['Partez à plusieurs', 'Crée un groupe depuis un séjour et envoie le lien. Vous votez, vous partagez le sac, et chacun montre sa position s’il le veut. En marchant, tu gagnes aussi des cartes à collectionner.',
    [el('span', { class: 'tuto-gens' }, ...['L', 'T', 'C'].map(x => el('b', {}, x))), el('span', { class: 'tuto-bouton du-groupe' }, picto('groupe', 22), 'Partir en groupe')]]
    : ['Gagne des cartes', 'En marchant, tu gagnes des cartes à collectionner : cols, dénivelé, nuits en refuge.', [el('span', { class: 'tuto-rond' }, picto('collection', 44))]],
  ['En cas de problème, touche SOS', 'Le bouton rouge est toujours en haut. Il te donne le numéro et le texte à lire, avec ta position. L’app peut se tromper : sur place, fie-toi au terrain et à la météo.',
    [el('span', { class: 'tuto-sos' }, 'SOS')]],
];
let i = 0;
// Noté avant de fermer : l'événement « close » arrive trop tard si l'app est quittée juste après.
const quitter = () => { ecrire(localStorage, CLE, '1'); $('tuto').close(); };
function dessiner(sens = 1) {
  const d = $('tuto'), l = ecrans(), [titre, texte, image] = l[i], fin = i === l.length - 1, h = el('h2', { id: 't-tuto', tabindex: '-1' }, titre);
  d.replaceChildren(el('div', { class: 'tete-feuille' }, el('p', { class: 'note', id: 'tuto-ou' }, `${i + 1} sur ${l.length}`), el('button', { type: 'button', class: 'lien', id: 'tuto-passer', onclick: quitter }, fin ? 'Fermer' : 'Passer')),
    el('div', { class: `tuto-scene${sens < 0 ? ' avant' : ''}` }, el('div', { class: 'tuto-image', 'aria-hidden': 'true' }, image), h, el('p', {}, texte)),
    el('div', { class: 'tuto-points', 'aria-hidden': 'true' }, l.map((_, k) => el('i', { class: k === i ? 'ici' : null }))),
    el('div', { class: 'rang pleins' }, i ? el('button', { type: 'button', class: 'second', id: 'tuto-avant', onclick: () => aller(-1) }, 'Retour') : null, el('button', { type: 'button', class: 'principal', id: 'tuto-suite', onclick: () => (fin ? quitter() : aller(1)) }, fin ? 'C’est parti' : 'Suivant')));
  if (d.open) h.focus({ preventScroll: true }); d.scrollTop = 0;
}
function aller(n) { const k = i + n; if (k < 0 || k >= ecrans().length) return; i = k; dessiner(n); }
// Une seule fois sur chaque téléphone, sauf si la personne le redemande.
export function proposerTuto(voulu = false) {
  if (!voulu && lireStock(localStorage, CLE) === '1' || document.querySelector('dialog[open]')) return false; i = 0; dessiner(); $('tuto').showModal(); $('t-tuto').focus({ preventScroll: true }); return true;
}
export function brancherTuto() {
  const d = $('tuto'); let x = null, y = 0; d.addEventListener('close', () => ecrire(localStorage, CLE, '1'));
  d.addEventListener('keydown', ev => { const n = { ArrowRight: 1, ArrowLeft: -1 }[ev.key]; if (n) aller(n); });
  // Au doigt : on glisse d'un écran à l'autre.
  d.addEventListener('touchstart', ev => { x = ev.touches.length === 1 ? ev.touches[0].clientX : null; y = ev.touches[0].clientY; }, { passive: true });
  d.addEventListener('touchend', ev => { if (x == null) return; const t = ev.changedTouches[0], dx = t.clientX - x; x = null; if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(t.clientY - y)) aller(dx < 0 ? 1 : -1); }, { passive: true });
}
