// La page « Collection », la carte en grand, et l'annonce d'une carte gagnée. Les calculs sont dans collection.js.
import { CARTES, collection, exploits, gagnees, lireCarnet, NIVEAUX, SERIES } from './collection.js';
import { lireCercle } from './amis.js';
import { datesCorrigees, exploitsDefi, lireDefi, noterDefi } from './defi.js';
import { dessin } from './collection-dessin.js';
import { nomPays } from './surprise.js';
import { $, dire, ecrire, el, jourFr, km, lireStock, nb, picto } from './ui.js';
const VUES = 'pm-cartes-vues', lireVues = () => { try { return new Set(JSON.parse(lireStock(localStorage, VUES))); } catch { return new Set(); } };
let liens = {}, r = null, connues = null, fraiches = new Set();
const nomDe = x => (x.type === 'pays' ? nomPays(x.cle) : x.type ? x.cle : x.nom), ditDe = x => (x.type === 'pays' ? 'Un pays où tu as marché en montagne.' : x.type ? 'Un massif où tu as marché.' : x.dit), secrete = x => x.serie === 'secret' && !x.par;
const avance = x => (x.unite === 'km' ? `${km(Math.floor(x.fait * 10) / 10)} sur ${km(x.but)} km` : `${nb(Math.floor(x.fait))} sur ${nb(x.but)} ${x.unite}`);
// Le grand mot du timbre : le chiffre qui l'a fait gagner, sinon la date.
const grandMot = x => (x.but > 1 ? `${nb(x.but)}${x.unite === 'km' || x.unite === 'm' ? ` ${x.unite}` : ''}` : new Date(`${x.par.date}T12:00:00Z`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }));
const decorDe = x => `decor-${[...x.id].reduce((a, y) => (a * 31 + y.codePointAt(0)) >>> 0, 7) % 3}`;
function timbre(x) { return el('button', { type: 'button', class: `carte-gagnee timbre n-${x.niveau}`, 'data-carte': x.id, onclick: () => montrer(x) }, el('span', { class: `vue-timbre ${decorDe(x)}` }, el('b', {}, grandMot(x)), fraiches.has(x.id) ? el('span', { class: 'neuve' }, 'Nouveau') : null, el('span', { class: 'nom-timbre' }, el('strong', {}, nomDe(x)), el('small', {}, NIVEAUX[x.niveau])))); }
function aGagner(x) { const cache = secrete(x); return el('button', { type: 'button', class: 'carte-gagnee verrou', 'data-carte': x.id, onclick: () => montrer(x) }, el('strong', {}, cache ? 'Timbre secret' : nomDe(x)), el('small', {}, cache ? 'À découvrir' : x.but > 1 ? avance(x) : 'À gagner'), !cache && x.but > 1 ? el('span', { class: 'jauge', 'aria-hidden': 'true' }, el('i', { style: `width:${(x.fait / x.but * 100).toFixed(1)}%` })) : null); }
function carte(x, grande = false) {
  if (!grande) return x.par ? timbre(x) : aGagner(x);
  const cache = secrete(x), nom = cache ? 'Carte secrète' : nomDe(x), sous = x.par ? NIVEAUX[x.niveau] : cache ? 'À découvrir' : x.but > 1 ? avance(x) : 'À gagner', dedans = [el('span', { class: 'tableau' }, cache ? el('span', { class: 'mystere', 'aria-hidden': 'true' }, '?') : dessin(x), x.par && fraiches.has(x.id) && !grande ? el('span', { class: 'neuve' }, 'Nouvelle') : null), el('strong', {}, nom), el('small', {}, sous), !x.par && !cache && x.but > 1 ? el('span', { class: 'jauge', 'aria-hidden': 'true' }, el('i', { style: `width:${(x.fait / x.but * 100).toFixed(1)}%` })) : null];
  const classe = `carte-gagnee n-${x.niveau}${x.par ? '' : ' verrou'}`; return grande ? el('div', { class: `${classe} grande` }, dedans.slice(0, 1)) : el('button', { type: 'button', class: classe, 'data-carte': x.id, onclick: () => montrer(x) }, dedans);
}
function montrer(x) {
  const d = $('carte-collection'), cache = secrete(x), g = x.par; d.replaceChildren(...[el('div', { class: 'tete-feuille' }, el('h2', {}, cache ? 'Timbre secret' : nomDe(x)), el('button', { type: 'button', class: 'rond', 'aria-label': 'Fermer', onclick: () => d.close() }, picto('fermer'))), carte(x, true),
    el('p', {}, cache ? 'Il se dévoilera le jour où tu le gagneras.' : ditDe(x)), g ? el('p', { class: 'note' }, g.cercle ? `${NIVEAUX[x.niveau]}. Gagné le ${jourFr(g.date)}.` : `${NIVEAUX[x.niveau]}. Gagné le ${jourFr(g.date)}, avec «\u00a0${g.nom}\u00a0»${g.source === 'dit' ? ', d’après les jours que tu as cochés' : ''}.`) : cache ? el('p', { class: 'note' }, 'Un indice : la montagne récompense aussi ceux qui ne se pressent pas.') : el('p', { class: 'note' }, x.but > 1 ? `Tu en es à ${avance(x)}.` : `${NIVEAUX[x.niveau]}, pas encore gagné.`),
    g && liens.existe(g.sejour) ? el('button', { type: 'button', class: 'second', onclick: () => { d.close(); liens.ouvrir(g.sejour, g.nom); } }, 'Voir ce séjour') : null].filter(Boolean)); if (!d.open) d.showModal();
}
// Le nombre de timbres pas encore vus : sur l'onglet du bas, et sur le volet « Timbres ».
let neuvesVues = 0; const NOM_ONGLET = 'Profil : mes activités, mon matériel et mes timbres';
export const pastilleCartes = () => el('b', { class: 'nombre-neuf', 'aria-label': `${neuvesVues} à découvrir`, hidden: !neuvesVues }, String(neuvesVues));
// La pastille de « Profil » : activités enregistrées et timbres gagnés depuis la dernière ouverture de l'onglet. Gardée sur le téléphone, même app fermée. `t` : timbres déjà annoncés.
// Les demandes d'ami sans réponse : sur « Profil », et sur le volet « Amis ».
let demandes = 0; export const pastilleAmis = () => el('b', { class: 'nombre-neuf nombre-amis', 'aria-label': `${demandes} en attente`, hidden: !demandes }, String(demandes));
export function direDemandes(n) { demandes = n; for (const b of document.querySelectorAll('.nombre-amis')) b.replaceWith(pastilleAmis()); majPastille(lirePastille()); }
const PASTILLE = 'pm-profil-neuf', lirePastille = () => { try { const { a = 0, t = 0 } = JSON.parse(lireStock(localStorage, PASTILLE)) || {}; return { a, t }; } catch { return { a: 0, t: 0 }; } };
function majPastille(x) { ecrire(localStorage, PASTILLE, JSON.stringify(x)); const n = x.a + Math.max(0, neuvesVues - x.t) + demandes; $('nombre-cartes').hidden = !n; $('nombre-cartes').textContent = n; $('ouvrir-profil').setAttribute('aria-label', n ? `${NOM_ONGLET}, ${n} à découvrir` : NOM_ONGLET); }
export const activiteNeuve = () => { const x = lirePastille(); majPastille({ ...x, a: x.a + 1 }); };
export const profilOuvert = () => majPastille({ a: 0, t: neuvesVues });
function direNeuves(n) { neuvesVues = n; const x = lirePastille(); majPastille({ ...x, t: ['activites', 'materiel', 'amis', 'collection'].includes(document.body.dataset.vue) ? n : Math.min(x.t, n) }); for (const b of document.querySelectorAll('.nombre-neuf:not(.nombre-amis,.nombre-pret)')) b.replaceWith(pastilleCartes()); }
// Une activité a changé de type : ses timbres suivent, avant le nouveau calcul.
export function corrigerTimbres(avant, apres) { noterDefi({ dates: datesCorrigees(CARTES.filter(q => q.serie === 'premieres'), lireDefi().dates, avant, apres) }); }
// Appelé après chaque enregistrement : la pastille suit, et une carte gagnée s'annonce, jamais par-dessus le guidage ni un bouton « Annuler ».
// `activites` : tout le journal, pour les premières distances et le défi. Un timbre atteint est daté une fois pour toutes.
export function majCollection(sejours, libres = [], activites = []) {
  const { dates } = lireDefi(); r = collection(exploits(sejours, lireCarnet(), libres), lireCercle(), { suite: exploitsDefi(activites), dates }); const atteints = r.cartes.filter(x => ['premieres', 'defi'].includes(x.serie) && x.par && !dates[x.id]); if (atteints.length) noterDefi({ dates: { ...dates, ...Object.fromEntries(atteints.map(x => [x.id, x.par.date])) } });
  const l = gagnees(r), vues = lireVues(), neuves = l.filter(x => !vues.has(x.id)); direNeuves(neuves.length);
  if (!connues) { connues = new Set(l.map(x => x.id)); } else { const a = l.filter(x => !connues.has(x.id)); if (a.length && !document.body.classList.contains('sur-terrain') && ($('toast').hidden || !$('toast').querySelector('button'))) { connues = new Set(l.map(x => x.id)); dire(a.length > 1 ? `${a.length} nouveaux timbres gagnés` : `Timbre gagné : ${nomDe(a[0])}`, 'Voir', () => { liens.cartes(); if (a.length === 1) montrer(a[0]); }); } }
  if (!$('vue-collection').hidden) dessiner();
}
function dessiner() {
  const t = r.total, l = gagnees(r), vues = lireVues(); for (const x of l) if (!vues.has(x.id)) fraiches.add(x.id); ecrire(localStorage, VUES, JSON.stringify(l.map(x => x.id))); direNeuves(0);
  const n = r.cartes.filter(x => x.par).length, grille = x => el('div', { class: 'grille-cartes' }, x.map(y => carte(y))), tous = [...r.cartes, ...r.voyages].filter(x => x.par), reste = r.cartes.filter(x => !x.par), proches = reste.filter(x => x.serie !== 'secret').sort((a, b) => b.fait / b.but - a.fait / a.but).slice(0, 4), autres = reste.filter(x => !proches.includes(x));
  const date = x => x.par.date || ''; tous.sort((a, b) => fraiches.has(b.id) - fraiches.has(a.id) || (date(a) < date(b) ? 1 : -1));
  $('vue-collection').replaceChildren(...[...liens.haut(), el('header', { class: 'titre' }, el('h1', {}, 'Mes timbres'), el('p', { class: 'note' }, tous.length ? `${tous.length} timbre${tous.length > 1 ? 's' : ''} gagné${tous.length > 1 ? 's' : ''}` : 'Des timbres gagnés en marchant, pas en planifiant.')),
    tous.length ? grille(tous) : null,
    t.sorties || n || tous.length ? null : el('div', { class: 'vide' }, el('h2', {}, 'Ton premier timbre t’attend'), el('p', {}, 'Touche « Démarrer » au départ d’un séjour. Déjà rentré ? Ouvre-le, puis coche tes jours dans « Stats ».'), el('button', { type: 'button', class: 'principal', onclick: () => liens.sejours() }, 'Choisir un séjour')),
    proches.length ? el('section', { class: 'serie' }, el('h2', {}, 'Les prochains'), grille(proches)) : null,
    autres.length ? el('details', { class: 'plus', id: 'timbres-restants' }, el('summary', {}, `Les ${autres.length} autres à gagner`), Object.entries(SERIES).map(([k, titre]) => [titre, autres.filter(x => x.serie === k)]).filter(([, l]) => l.length).map(([titre, l]) => el('section', { class: 'serie' }, el('h3', {}, titre), grille(l))), el('p', { class: 'note' }, 'S’y ajoute un timbre par pays et par massif où tu marches.')) : null,
    el('details', { class: 'plus', id: 'mes-chiffres' }, el('summary', {}, 'Mes chiffres'), el('section', { class: 'bilan-cartes' }, el('p', { class: 'grand' }, el('strong', {}, String(n)), el('span', {}, `timbre${n > 1 ? 's' : ''} sur ${r.cartes.length}`)), el('div', { class: 'jauge', 'aria-hidden': 'true' }, el('i', { style: `width:${n / r.cartes.length * 100}%` })), el('dl', { class: 'chiffres' }, [['Marchés', `${km(t.km)} km`], ['Montée', `${nb(t.dplus)} m`], ['Cols', nb(t.cols.size)], ['Point haut', t.max ? `${nb(t.max)} m` : '0 m']].map(([a, b]) => el('div', {}, el('dt', {}, a), el('dd', {}, b)))))),
    el('details', { class: 'plus' }, el('summary', {}, 'Comment c’est compté'), el('ul', {}, ['Le GPX de ta montre, s’il contient ses horaires. Sans horaires, ce peut être un simple itinéraire : il ne compte pas.', 'Le suivi «\u00a0Ma position\u00a0», pour les kilomètres faits sur la trace.', 'Tes activités sans itinéraire, pour la distance, la montée, la saison et le massif.', 'Les premières distances comptent une seule sortie à la fois, même celles déjà enregistrées.', 'Les jours que tu coches toi-même : ils comptent comme prévus.', 'Un col ou un refuge ne compte qu’une fois, même si tu y repasses. Seuls les cols nommés du tracé sont reconnus.', 'Le lever de soleil au col se lit seulement dans un GPX ou dans le suivi.', 'En groupe, l’app compte les membres du groupe. Elle ne sait pas qui a vraiment marché.', 'Tes timbres ne sont visibles que par toi.'].map(x => el('li', {}, x))))].filter(Boolean));
}
export function listerCollection() { fraiches = new Set(); if (r) dessiner(); }
export function brancherCollection(x) { liens = x; $('ouvrir-profil').addEventListener('click', () => { if (!liens.fermer()) liens.page(); }); $('carte-collection').addEventListener('click', ev => { if (ev.target === $('carte-collection')) $('carte-collection').close(); }); }
