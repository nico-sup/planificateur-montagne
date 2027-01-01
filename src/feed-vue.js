// Le feed : les activités que leurs auteurs ont choisi de publier, la dernière en haut. Une corde relie les heures ; chaque sortie dessine sa propre montagne, avec son vrai relief.
import { temps } from './activite.js';
import { NOMS, pictoDe } from './defi.js';
import { cordee, moment } from './feed.js';
import { TAGS } from './parcours.js';
import { portrait } from './public-vue.js';
import { el, km, nb, picto, svg } from './ui.js';
const L = 340, H = 230, heure = q => new Date(q).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
const pts = l => l.map(p => p.map(v => v.toFixed(1)).join()).join(' ');
// Le tracé, dans le ciel de l'affiche. Aucune carte à charger.
function ligne(lignes) {
  const p = lignes.flat(), c = Math.cos(p[0][1] * Math.PI / 180), X = p.map(q => q[0] * c), Y = p.map(q => q[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), W = 150, T = 94, e = Math.min(W / Math.max(x1 - x0, 1e-6), T / Math.max(y1 - y0, 1e-6)), mx = L - 18 - W + (W - (x1 - x0) * e) / 2, my = 16 + (T - (y1 - y0) * e) / 2;
  return lignes.map(l => l.map(q => [mx + (q[0] * c - x0) * e, my + (y1 - q[1]) * e]));
}
// Le relief de la sortie devient la crête. Sans altitude : une colline douce, la même pour tous.
function crete(z) { const l = z?.length > 1 ? z : [0, .3, .5, .45, .7, .6, .3, 0], a = Math.min(...l), h = Math.max(Math.max(...l) - a, z?.length > 1 ? 250 : .01); return l.map((v, i) => [L * i / (l.length - 1), 170 - 46 * (v - a) / h]); }
function affiche(x, rejouer) {
  const t = ligne(x.lignes), c = crete(x.relief), trait = (l, k) => svg('polyline', { class: k, points: pts(l), pathLength: 1 });
  return el('button', { type: 'button', class: 'affiche-feed', 'data-ciel': x.ciel || 'jour', 'aria-label': `Rejouer le tracé de ${x.nom}`, onclick: ev => rejouer(ev.currentTarget) },
    svg('svg', { viewBox: x.photos?.length ? `0 ${H - L} ${L} ${L}` : `0 0 ${L} ${H}`, 'aria-hidden': 'true', preserveAspectRatio: 'xMidYMax slice' }, svg('path', { class: 'loin-feed', d: 'M0 150L46 116l30 20 52-44 36 30 34-18 52 34 44-46 46 30V230H0z' }), svg('polygon', { class: 'relief-feed', points: `0,${H} ${pts(c)} ${L},${H}` }), trait(c, 'crete-feed'), ...t.map(l => trait(l, 'trace-feed')), svg('circle', { class: 'bout-feed', cx: t.at(-1).at(-1)[0], cy: t.at(-1).at(-1)[1], r: 4.5 })),
    el('strong', { class: 'nom-feed', translate: 'no' }, x.nom),
    el('span', { class: 'nombres-feed' }, [[km(x.km), 'km'], x.dplus != null && [nb(x.dplus), 'm de montée'], [temps(x.duree), 'dehors']].filter(Boolean).map(([a, b]) => el('span', {}, el('b', {}, a), el('small', {}, b)))));
}
const seance = x => el('div', { class: 'seance-feed' }, picto(pictoDe(x.type), 34), el('strong', { translate: 'no' }, x.nom), x.duree ? el('b', {}, temps(x.duree)) : null);
export function rejouer(b) { b.classList.remove('rejoue'); void b.offsetWidth; b.classList.add('rejoue'); }
// Une photo ne se charge qu'en arrivant à l'écran.
let guet = null; const aCharger = new WeakMap(), voir = (n, f) => { aCharger.set(n, f); (guet ??= new IntersectionObserver(l => { for (const e of l) if (e.isIntersecting) { guet.unobserve(e.target); aCharger.get(e.target)?.(); } }, { rootMargin: '0px 80px' })).observe(n); };
// Elle se regarde dans le feed : elle ne s'agrandit pas et ne se touche pas. Seule une photo pas chargée a un bouton.
function photo(x, f, i, faire) {
  const b = el('div', { class: 'photo-feed' }), attend = () => b.replaceChildren(picto('photo', 30)), charger = async () => { attend(); try { const src = await faire.photo(x, f); if (!src) throw 0; b.replaceChildren(el('img', { src, alt: `Photo ${i + 1} sur ${x.photos.length}`, decoding: 'async', draggable: 'false' })); } catch { b.replaceChildren(picto('photo', 30), el('button', { type: 'button', class: 'second', onclick: charger }, 'Photo pas chargée. Touche pour réessayer.')); } };
  attend(); voir(b, charger); return b;
}
// Le petit tracé de l'encart de l'accueil.
export const vignette = x => (x?.lignes?.length ? svg('svg', { viewBox: '160 4 174 118', 'aria-hidden': 'true' }, ...ligne(x.lignes).map(l => svg('polyline', { points: pts(l) }))) : picto(x ? pictoDe(x.type) : 'groupe', 30));
// Le tracé d'abord, puis les photos, qu'on fait glisser du doigt. Sur un ordinateur, deux flèches.
function carrousel(x, faire) {
  const tete = x.lignes?.length ? affiche(x, rejouer) : seance(x); if (!x.photos?.length) return tete;
  const vues = [tete, ...x.photos.map((f, i) => photo(x, f, i, faire))], piste = el('div', { class: 'piste-feed', role: 'group', 'aria-label': 'Tracé et photos' }, vues), compte = el('span', { class: 'compte-feed', 'aria-hidden': 'true' }), points = el('p', { class: 'points-feed', 'aria-hidden': 'true' }, vues.map(() => el('i')));
  const ici = () => Math.max(0, Math.min(vues.length - 1, Math.round(piste.scrollLeft / (piste.clientWidth || 1)))), dire = () => { const n = ici(); compte.textContent = `${n + 1}/${vues.length}`; [...points.children].forEach((p, i) => p.classList.toggle('la', i === n)); }, pas = d => piste.scrollTo({ left: (ici() + d) * piste.clientWidth, behavior: 'smooth' });
  piste.addEventListener('scroll', dire, { passive: true }); dire(); return el('div', { class: 'carrousel-feed' }, piste, compte, points, ...[[-1, 'Précédent'], [1, 'Suivant']].map(([d, t]) => el('button', { type: 'button', class: 'fleche-feed', 'data-sens': d, 'aria-label': t, onclick: () => pas(d) }, '›')));
}
// `faire` : bravo(x, oui), garder(x, oui), commenter(x), menu(x), personne(x), photo(x, f), preparer(x).
export function carteFeed(x, faire) {
  const bascule = (nom, pic, texte, oui, f) => { const n = el('b', {}), b = el('button', { type: 'button', 'data-geste': nom, 'aria-pressed': String(!!oui) }, picto(pic, 20), texte, n), maj = () => { b.setAttribute('aria-pressed', String(!!x[nom])); n.textContent = nom === 'bravo' && x.nbB ? nb(x.nbB) : ''; }; maj(); b.onclick = async () => { if (b.disabled) return; b.disabled = true; x[nom] = !x[nom]; if (nom === 'bravo') x.nbB = Math.max(0, x.nbB + (x[nom] ? 1 : -1)); maj(); if (await f(x, x[nom]) === false) { x[nom] = !x[nom]; if (nom === 'bravo') x.nbB = Math.max(0, x.nbB + (x[nom] ? 1 : -1)); maj(); } b.disabled = false; }; return b; };
  return el('li', { class: 'post', 'data-post': x.id }, el('article', {},
    el('header', {}, el('button', { type: 'button', class: 'qui-feed', onclick: () => faire.personne(x) }, portrait(x.portrait, 42), el('span', {}, el('strong', { translate: x.moi ? null : 'no' }, x.moi ? 'Toi' : `@${x.pseudo}`), el('small', {}, NOMS[x.type]))), el('time', { datetime: new Date(x.le).toISOString() }, heure(x.le)), el('button', { type: 'button', class: 'rond', 'aria-label': 'Plus de choix', onclick: () => faire.menu(x) }, picto('points', 20))),
    carrousel(x, faire),
    x.texte ? el('p', { class: 'mot-feed', translate: 'no' }, x.texte) : null,
    x.tags?.length ? el('p', { class: 'tags-feed' }, x.tags.map(k => el('span', {}, TAGS.find(t => t[0] === k)[1]))) : null,
    el('footer', {}, x.moi ? el('span', { class: 'recus-feed', 'aria-label': `Bravos reçus : ${x.nbB}` }, picto('coeur', 20), nb(x.nbB)) : bascule('bravo', 'coeur', 'Bravo', x.bravo, faire.bravo),
      x.muet && !x.nbC ? null : el('button', { type: 'button', 'data-geste': 'commenter', 'aria-label': `Commentaires : ${x.nbC}`, onclick: () => faire.commenter(x) }, picto('bulle', 20), nb(x.nbC)),
      x.lignes?.length && !x.moi ? bascule('garde', 'garder', 'À faire', x.garde, faire.garder) : null,
      faire.preparer && x.garde && x.lignes?.length ? el('button', { type: 'button', class: 'preparer-feed', onclick: () => faire.preparer(x) }, 'Préparer cette sortie') : null)));
}
function bandeau(l, ici) {
  const c = cordee(l, ici); if (c.gens < 2) return null;
  return el('section', { class: 'cordee' }, el('div', {}, el('small', {}, 'Ensemble, cette semaine'), el('strong', {}, `${nb(c.m)} m de montée`), el('p', {}, c.suite ? `Encore ${nb(c.suite[1] - c.m)} m et vous dépassez ${c.suite[0]}.` : `Vous avez dépassé ${c.passe[0]}.`)), svg('svg', { viewBox: '0 0 96 72', 'aria-hidden': 'true' }, svg('path', { class: 'mont', d: 'M2 70L34 24l9 11L58 8l36 62z' }), svg('path', { class: 'monte', d: 'M2 70L34 24l9 11L58 8', pathLength: 1, style: `stroke-dasharray:${Math.min(1, c.suite ? c.m / c.suite[1] : 1).toFixed(3)} 2` })));
}
const VIDES = { amis: ['La première trace est pour toi', 'Ici s’affichent les activités que tes amis choisissent de publier. Rien ne part jamais tout seul.'], tous: ['Personne n’a encore publié', 'Ici s’affichent les activités des profils publics.'], afaire: ['Rien à faire pour l’instant', 'Touche « À faire » sous une sortie qui te plaît : tu la retrouves ici, prête à suivre.'] };
// `etat` : '' | 'attend' | le message d'une panne. `l` : les publications.
// « À faire » se range tout seul : une section par activité, avec son nombre. La toucher montre ses sorties.
const sectionsAFaire = (l, ouvrir) => el('ul', { class: 'sections-feed' }, Object.entries(NOMS).map(([k, n]) => [k, n, l.filter(x => x.type === k)]).filter(([, , x]) => x.length).map(([k, n, x]) => el('li', {}, el('button', { type: 'button', 'data-section': k, onclick: () => ouvrir(k) }, el('i', {}, vignette(x.toSorted((a, b) => b.le - a.le)[0])), el('span', {}, el('strong', {}, picto(pictoDe(k), 20), el('span', {}, n)), el('small', {}, x.length > 1 ? `${x.length} sorties` : '1 sortie')), picto('retour', 20)))));
export function pageFeed(l, { ou = 'amis', type = '', etat = '', changer, filtrer, publier, inviter, reprendre, suite = null, faire, ici = Date.now() }) {
  const groupes = [], vus = [...l].sort((a, b) => b.le - a.le).filter(x => !type || x.type === type); for (const x of vus) { const m = moment(x.le, ici); if (groupes.at(-1)?.[0] !== m) groupes.push([m, []]); groupes.at(-1)[1].push(x); }
  const [t, p] = type && ou !== 'afaire' ? ['Rien de ce type pour l’instant', 'Choisis une autre activité, ou montre la tienne.'] : VIDES[ou];
  return [el('header', { class: 'titre tete-feed' }, el('h1', {}, 'Feed'), el('button', { type: 'button', class: 'principal', id: 'publier-feed', onclick: publier }, picto('ajouter', 20), 'Publier')),
    el('div', { class: 'segments boutons', role: 'group', 'aria-label': 'Ce que tu veux voir' }, [['amis', 'Mes amis'], ['tous', 'Tout le monde'], ['afaire', 'À faire']].map(([k, n]) => el('button', { type: 'button', 'data-ou': k, 'aria-pressed': String(k === ou), onclick: () => changer(k) }, n))),
    ou === 'afaire' ? (type && vus.length ? el('div', { class: 'tete-section' }, el('button', { type: 'button', class: 'second', id: 'sections-feed', onclick: () => filtrer('') }, picto('retour', 20), 'À faire'), el('h2', {}, NOMS[type])) : null) : el('div', { class: 'types-feed', role: 'group', 'aria-label': 'Type d’activité' }, [['', 'Tout'], ...Object.entries(NOMS)].map(([k, n]) => el('button', { type: 'button', 'data-type': k, 'aria-pressed': String(k === type), onclick: () => filtrer(k) }, k ? picto(pictoDe(k), 18) : null, n))),
    ...(vus.length && ou === 'afaire' && !type ? [sectionsAFaire(vus, filtrer)] : vus.length ? [ou === 'amis' && !type ? bandeau(l, ici) : null, ...groupes.map(([m, x]) => el('section', { class: 'moment' }, el('h2', {}, m), el('ol', { class: 'corde' }, x.map(p => carteFeed(p, faire)))))]
      : etat ? [] : [el('div', { class: 'vide vide-feed' }, svg('svg', { viewBox: '0 0 300 120', 'aria-hidden': 'true' }, svg('path', { class: 'mont', d: 'M0 118L70 52l26 22L150 14l48 54 24-18 78 68z' }), svg('path', { class: 'monte', d: 'M0 118L70 52l26 22L150 14' }), svg('circle', { class: 'bout-feed', cx: 150, cy: 14, r: 6 })), el('h2', {}, t), el('p', {}, p), ou === 'afaire' ? null : el('button', { type: 'button', class: 'principal', onclick: publier }, 'Publier une activité'), ou === 'amis' && !type ? el('button', { type: 'button', class: 'second', onclick: inviter }, 'Ajouter un ami') : null)]),
    etat === 'attend' ? el('p', { class: 'note', role: 'status' }, 'Un instant…') : etat ? el('div', { class: 'pile', role: 'status' }, el('p', { class: 'alerte' }, etat), el('button', { type: 'button', class: 'second', onclick: reprendre }, 'Réessayer')) : suite ? el('button', { type: 'button', class: 'second', id: 'suite-feed', onclick: suite }, 'Afficher la suite') : null].filter(Boolean);
}
