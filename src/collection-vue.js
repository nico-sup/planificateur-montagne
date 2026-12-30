// La page « Collection », la carte en grand, et l'annonce d'une carte gagnée. Les calculs sont dans collection.js.
import { collection, exploits, gagnees, lireCarnet, NIVEAUX, SERIES } from './collection.js';
import { dessin } from './collection-dessin.js';
import { nomPays } from './surprise.js';
import { $, dire, ecrire, el, jourFr, km, lireStock, nb, picto } from './ui.js';
const VUES = 'pm-cartes-vues', lireVues = () => { try { return new Set(JSON.parse(lireStock(localStorage, VUES))); } catch { return new Set(); } };
let liens = {}, r = null, connues = null, fraiches = new Set();
const nomDe = x => (x.type === 'pays' ? nomPays(x.cle) : x.type ? x.cle : x.nom), ditDe = x => (x.type === 'pays' ? 'Un pays où tu as marché en montagne.' : x.type ? 'Un massif où tu as marché.' : x.dit), secrete = x => x.serie === 'secret' && !x.par;
const avance = x => (x.unite === 'km' ? `${km(Math.floor(x.fait * 10) / 10)} sur ${km(x.but)} km` : `${nb(Math.floor(x.fait))} sur ${nb(x.but)} ${x.unite}`);
function carte(x, grande = false) {
  const cache = secrete(x), nom = cache ? 'Carte secrète' : nomDe(x), sous = x.par ? NIVEAUX[x.niveau] : cache ? 'À découvrir' : x.but > 1 ? avance(x) : 'À gagner', dedans = [el('span', { class: 'tableau' }, cache ? el('span', { class: 'mystere', 'aria-hidden': 'true' }, '?') : dessin(x), x.par && fraiches.has(x.id) && !grande ? el('span', { class: 'neuve' }, 'Nouvelle') : null), el('strong', {}, nom), el('small', {}, sous), !x.par && !cache && x.but > 1 ? el('span', { class: 'jauge', 'aria-hidden': 'true' }, el('i', { style: `width:${(x.fait / x.but * 100).toFixed(1)}%` })) : null];
  const classe = `carte-gagnee n-${x.niveau}${x.par ? '' : ' verrou'}`; return grande ? el('div', { class: `${classe} grande` }, dedans.slice(0, 1)) : el('button', { type: 'button', class: classe, 'data-carte': x.id, onclick: () => montrer(x) }, dedans);
}
function montrer(x) {
  const d = $('carte-collection'), cache = secrete(x), g = x.par; d.replaceChildren(...[el('div', { class: 'tete-feuille' }, el('h2', {}, cache ? 'Carte secrète' : nomDe(x)), el('button', { type: 'button', class: 'rond', 'aria-label': 'Fermer', onclick: () => d.close() }, picto('fermer'))), carte(x, true),
    el('p', {}, cache ? 'Elle se dévoilera le jour où tu la gagneras.' : ditDe(x)), g ? el('p', { class: 'note' }, `${NIVEAUX[x.niveau]}. Gagnée le ${jourFr(g.date)}, avec «\u00a0${g.nom}\u00a0»${g.source === 'dit' ? ', d’après les jours que tu as cochés' : ''}.`) : cache ? el('p', { class: 'note' }, 'Un indice : la montagne récompense aussi ceux qui ne se pressent pas.') : el('p', { class: 'note' }, x.but > 1 ? `Tu en es à ${avance(x)}.` : `${NIVEAUX[x.niveau]}, pas encore gagnée.`),
    g && liens.existe(g.sejour) ? el('button', { type: 'button', class: 'second', onclick: () => { d.close(); liens.ouvrir(g.sejour, g.nom); } }, 'Voir ce séjour') : null].filter(Boolean)); if (!d.open) d.showModal();
}
// Le nombre de cartes pas encore vues : sur l'onglet du bas, et sur le volet « Cartes ».
let neuvesVues = 0; const NOM_ONGLET = 'Collection : mes activités et mes cartes';
export const pastilleCartes = () => el('b', { class: 'nombre-neuf', 'aria-label': `${neuvesVues} à découvrir`, hidden: !neuvesVues }, String(neuvesVues));
function direNeuves(n) { neuvesVues = n; $('nombre-cartes').hidden = !n; $('nombre-cartes').textContent = n; $('ouvrir-collection').setAttribute('aria-label', n ? `${NOM_ONGLET}, ${n} nouvelle${n > 1 ? 's' : ''} carte${n > 1 ? 's' : ''}` : NOM_ONGLET); for (const b of document.querySelectorAll('.nombre-neuf')) b.replaceWith(pastilleCartes()); }
// Appelé après chaque enregistrement : la pastille suit, et une carte gagnée s'annonce, jamais par-dessus le guidage ni un bouton « Annuler ».
export function majCollection(sejours) {
  r = collection(exploits(sejours, lireCarnet())); const l = gagnees(r), vues = lireVues(), neuves = l.filter(x => !vues.has(x.id)); direNeuves(neuves.length);
  if (!connues) { connues = new Set(l.map(x => x.id)); } else { const a = l.filter(x => !connues.has(x.id)); if (a.length && !document.body.classList.contains('sur-terrain') && ($('toast').hidden || !$('toast').querySelector('button'))) { connues = new Set(l.map(x => x.id)); dire(a.length > 1 ? `${a.length} nouvelles cartes gagnées` : `Carte gagnée : ${nomDe(a[0])}`, 'Voir', () => { liens.cartes(); if (a.length === 1) montrer(a[0]); }); } }
  if (!$('vue-collection').hidden) dessiner();
}
function dessiner() {
  const t = r.total, l = gagnees(r), vues = lireVues(); for (const x of l) if (!vues.has(x.id)) fraiches.add(x.id); ecrire(localStorage, VUES, JSON.stringify(l.map(x => x.id))); direNeuves(0);
  const n = r.cartes.filter(x => x.par).length, grille = x => el('div', { class: 'grille-cartes' }, x.map(y => carte(y))), bloc = (titre, note, x) => el('section', { class: 'serie' }, el('h2', {}, titre), note ? el('p', { class: 'note' }, note) : null, x.length ? grille(x) : null), pays = r.voyages.filter(x => x.type === 'pays'), massifs = r.voyages.filter(x => x.type === 'massif');
  $('vue-collection').replaceChildren(...[liens.onglets(), el('header', { class: 'titre' }, el('h1', {}, 'Mes cartes'), el('p', { class: 'note' }, 'Des cartes gagnées en marchant, pas en planifiant.')),
    el('section', { class: 'bilan-cartes' }, el('p', { class: 'grand' }, el('strong', {}, String(n)), el('span', {}, `carte${n > 1 ? 's' : ''} sur ${r.cartes.length}`)), el('div', { class: 'jauge', 'aria-hidden': 'true' }, el('i', { style: `width:${n / r.cartes.length * 100}%` })), el('dl', { class: 'chiffres' }, [['Marchés', `${km(t.km)} km`], ['Montée', `${nb(t.dplus)} m`], ['Cols', nb(t.cols.size)], ['Point haut', t.max ? `${nb(t.max)} m` : '0 m']].map(([a, b]) => el('div', {}, el('dt', {}, a), el('dd', {}, b))))),
    t.sorties || n ? null : el('div', { class: 'vide' }, el('h2', {}, 'Ta première carte t’attend'), el('ol', {}, el('li', {}, 'Ouvre un séjour que tu as fait.'), el('li', {}, 'Va dans «\u00a0Stats\u00a0», puis «\u00a0Après le séjour\u00a0».'), el('li', {}, 'Ajoute le GPX de ta montre, ou coche les jours marchés.')), el('button', { type: 'button', class: 'principal', onclick: () => liens.sejours() }, 'Choisir un séjour')),
    ...Object.entries(SERIES).filter(([k]) => k !== 'secret').map(([k, titre]) => bloc(titre, null, r.cartes.filter(x => x.serie === k))), bloc('Pays', pays.length ? null : 'Une carte par pays où tu marches.', pays), bloc('Massifs', massifs.length ? 'Les suivants apparaîtront quand tu y marcheras.' : 'Une carte par massif, chacune avec son dessin.', massifs), bloc(SERIES.secret, null, r.cartes.filter(x => x.serie === 'secret')),
    el('details', { class: 'plus' }, el('summary', {}, 'Comment c’est compté'), el('ul', {}, ['Le GPX de ta montre, s’il contient ses horaires. Sans horaires, ce peut être un simple itinéraire : il ne compte pas.', 'Le suivi «\u00a0Ma position\u00a0», pour les kilomètres faits sur la trace.', 'Les jours que tu coches toi-même : ils comptent comme prévus.', 'Un col ou un refuge ne compte qu’une fois, même si tu y repasses. Seuls les cols nommés du tracé sont reconnus.', 'Le lever de soleil au col se lit seulement dans un GPX ou dans le suivi.', 'En groupe, l’app compte les membres du groupe. Elle ne sait pas qui a vraiment marché.', 'Tout reste sur ton téléphone.'].map(x => el('li', {}, x))))].filter(Boolean));
}
export function listerCollection() { fraiches = new Set(); if (r) dessiner(); }
export function brancherCollection(x) { liens = x; $('ouvrir-collection').prepend(picto('collection')); $('ouvrir-collection').addEventListener('click', () => liens.page()); $('carte-collection').addEventListener('click', ev => { if (ev.target === $('carte-collection')) $('carte-collection').close(); }); }
