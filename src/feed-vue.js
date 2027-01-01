// Le feed : les activités que leurs auteurs ont choisi de publier, la dernière en haut. Une corde relie les heures ; chaque sortie dessine sa propre montagne, avec son vrai relief.
import { temps } from './activite.js';
import { NOMS, pictoDe } from './defi.js';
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
    svg('svg', { viewBox: `0 0 ${L} ${H}`, 'aria-hidden': 'true', preserveAspectRatio: 'xMidYMax slice' }, svg('path', { class: 'loin-feed', d: 'M0 150L46 116l30 20 52-44 36 30 34-18 52 34 44-46 46 30V230H0z' }), svg('polygon', { class: 'relief-feed', points: `0,${H} ${pts(c)} ${L},${H}` }), trait(c, 'crete-feed'), ...t.map(l => trait(l, 'trace-feed')), svg('circle', { class: 'bout-feed', cx: t.at(-1).at(-1)[0], cy: t.at(-1).at(-1)[1], r: 4.5 })),
    el('strong', { class: 'nom-feed', translate: 'no' }, x.nom),
    el('span', { class: 'nombres-feed' }, [[km(x.km), 'km'], x.dplus != null && [nb(x.dplus), 'm de montée'], [temps(x.duree), 'dehors']].filter(Boolean).map(([a, b]) => el('span', {}, el('b', {}, a), el('small', {}, b)))));
}
const seance = x => el('div', { class: 'seance-feed' }, picto(pictoDe(x.type), 34), el('strong', { translate: 'no' }, x.nom), el('b', {}, temps(x.duree)));
export function rejouer(b) { b.classList.remove('rejoue'); void b.offsetWidth; b.classList.add('rejoue'); }
// `faire` : bravo(x), garder(x), menu(x), personne(x).
export function carteFeed(x, faire) {
  return el('li', { class: 'post', 'data-post': x.id }, el('article', {},
    el('header', {}, el('button', { type: 'button', class: 'qui-feed', onclick: () => faire.personne(x) }, portrait(x.photo, 42), el('span', {}, el('strong', { translate: 'no' }, x.moi ? 'Toi' : `@${x.pseudo}`), el('small', {}, NOMS[x.type]))), el('time', { datetime: new Date(x.le).toISOString() }, heure(x.le)), el('button', { type: 'button', class: 'rond', 'aria-label': 'Plus de choix', onclick: () => faire.menu(x) }, picto('points', 20))),
    x.lignes?.length ? affiche(x, rejouer) : seance(x),
    x.texte ? el('p', { class: 'mot-feed', translate: 'no' }, x.texte) : null,
    x.tags?.length ? el('p', { class: 'tags-feed' }, x.tags.map(k => el('span', {}, TAGS.find(t => t[0] === k)[1]))) : null,
    el('footer', {}, x.moi ? el('span', { class: 'recus-feed' }, picto('coeur', 20), x.nb ? `${x.nb} bravo${x.nb > 1 ? 's' : ''}` : 'Publié') : el('button', { type: 'button', 'aria-pressed': String(!!x.bravo), onclick: () => faire.bravo(x) }, picto('coeur', 20), 'Bravo', x.nb ? el('b', {}, nb(x.nb)) : null),
      x.lignes?.length && !x.moi ? el('button', { type: 'button', 'aria-pressed': String(!!x.garde), onclick: () => faire.garder(x) }, picto('garder', 20), 'À faire') : null)));
}
const MOMENTS = [[5, 'Cette nuit'], [12, 'Ce matin'], [18, 'Cet après-midi'], [24, 'Ce soir']];
// Le titre au-dessus d'un groupe d'activités : précis aujourd'hui, puis le jour.
export function moment(q, ici = Date.now()) {
  const d = new Date(q), a = new Date(ici), rang = x => Math.round(new Date(x.getFullYear(), x.getMonth(), x.getDate(), 12) / 864e5), n = rang(a) - rang(d);
  return n <= 0 ? MOMENTS.find(([h]) => d.getHours() < h)[1] : n === 1 ? 'Hier' : d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
}
// Ce que les amis ont monté ensemble en sept jours : aucun classement entre eux.
const REPERES = [[300, 'la tour Eiffel', 330], [800, 'le Burj Khalifa', 828], [1465, 'le puy de Dôme', 1465], [1909, 'le mont Ventoux', 1909], [2877, 'le pic du Midi', 2877], [4806, 'le mont Blanc', 4806], [5895, 'le Kilimandjaro', 5895], [8849, 'l’Everest', 8849]].map(([, n, m]) => [n, m]);
export function cordee(l, ici = Date.now()) { const x = l.filter(p => p.dplus && ici - p.le < 7 * 864e5), m = x.reduce((n, p) => n + p.dplus, 0), passe = REPERES.filter(([, h]) => h <= m).at(-1), suite = REPERES.find(([, h]) => h > m); return { m, passe, suite, gens: new Set(x.map(p => p.pseudo)).size }; }
function bandeau(l, ici) {
  const c = cordee(l, ici); if (c.gens < 2) return null;
  return el('section', { class: 'cordee' }, el('div', {}, el('small', {}, 'Ensemble, cette semaine'), el('strong', {}, `${nb(c.m)} m de montée`), el('p', {}, c.suite ? `Encore ${nb(c.suite[1] - c.m)} m et vous dépassez ${c.suite[0]}.` : `Vous avez dépassé ${c.passe[0]}.`)), svg('svg', { viewBox: '0 0 96 72', 'aria-hidden': 'true' }, svg('path', { class: 'mont', d: 'M2 70L34 24l9 11L58 8l36 62z' }), svg('path', { class: 'monte', d: 'M2 70L34 24l9 11L58 8', pathLength: 1, style: `stroke-dasharray:${Math.min(1, c.suite ? c.m / c.suite[1] : 1).toFixed(3)} 2` })));
}
export function pageFeed(l, { ou = 'amis', changer, publier, inviter, faire, ici = Date.now() }) {
  const groupes = []; for (const x of [...l].sort((a, b) => b.le - a.le)) { const m = moment(x.le, ici); if (groupes.at(-1)?.[0] !== m) groupes.push([m, []]); groupes.at(-1)[1].push(x); }
  return [el('header', { class: 'titre tete-feed' }, el('h1', {}, 'Feed'), el('button', { type: 'button', class: 'principal', id: 'publier-feed', onclick: publier }, picto('ajouter', 20), 'Publier')),
    el('div', { class: 'segments boutons', role: 'group', 'aria-label': 'Ce que tu veux voir' }, [['amis', 'Mes amis'], ['tous', 'Tout le monde']].map(([k, n]) => el('button', { type: 'button', 'aria-pressed': String(k === ou), onclick: () => changer(k) }, n))),
    ...(l.length ? [ou === 'amis' ? bandeau(l, ici) : null, ...groupes.map(([m, x]) => el('section', { class: 'moment' }, el('h2', {}, m), el('ol', { class: 'corde' }, x.map(p => carteFeed(p, faire)))))].filter(Boolean)
      : [el('div', { class: 'vide vide-feed' }, svg('svg', { viewBox: '0 0 300 120', 'aria-hidden': 'true' }, svg('path', { class: 'mont', d: 'M0 118L70 52l26 22L150 14l48 54 24-18 78 68z' }), svg('path', { class: 'monte', d: 'M0 118L70 52l26 22L150 14' }), svg('circle', { class: 'bout-feed', cx: 150, cy: 14, r: 6 })), el('h2', {}, 'La première trace est pour toi'), el('p', {}, 'Ici s’affichent les activités que tes amis choisissent de publier. Rien ne part jamais tout seul.'), el('button', { type: 'button', class: 'principal', onclick: publier }, 'Publier une activité'), el('button', { type: 'button', class: 'second', onclick: inviter }, 'Ajouter un ami'))])];
}
