// Une portion délicate à l'écran : pourquoi, et par où passer si ça ne passe pas.
import { souligner } from './carte.js';
import { ouvrir } from './bis.js';
import { consignes, portionA, pourquoi } from './doutes.js';
import { gpxPlanB, nomFichier, telecharger } from './export.js';
import { cumul, heures } from './geo.js';
import { badge } from './sections-vue.js';
import { destination, titreSection } from './sections.js';
import { liensPassage } from './lieu-maps.js';
import { photosSpot } from './spots.js';
import { galerie } from './spot-vue.js';
import { el, km, nb } from './ui.js';
const signe = (v, texte) => `${v > 0 ? '+' : v < 0 ? '−' : '±'}${texte}`, duree = h => { const m = Math.round(Math.abs(h) * 12) * 5; return m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${String(m % 60).padStart(2, '0')}` : ''}` : `${m} min`; };
const indice = (d, v) => { let k = 0; while (k < d.length - 1 && d[k] < v * 1000 - 5) k++; return k; };
export const boutDe = (e, a, b) => { const d = cumul(e.coords); return e.coords.slice(Math.max(0, indice(d, a) - 1), indice(d, b) + 1); };
// Un repère sur la trace se lit au dixième, même loin.
export const aKm = v => (+v).toFixed(1).replace('.', ',');
export const longueur = x => (x.m < 950 ? `${nb(Math.max(10, Math.round(x.m / 10) * 10))} m` : `${km(x.m / 1000)} km`);
const lignesDe = (e, x) => [{ coords: boutDe(e, x.km0, x.km1), couleur: '#c92a2a', tirets: '2 11', texte: 'Portion à éviter', croix: true }, { coords: ouvrir(x.detour.trace), couleur: '#1c2b23', texte: `Détour${x.detour.rejoint ? ` vers ${x.detour.rejoint}` : ''}` }];
// Un détour qui ferait une journée de plus de 10 h 30, ou plus difficile que ce qu'il évite, n'est pas une solution : on conseille le demi-tour.
export const tropLong = d => !!d.plusDur || (d.heures > 10.5 && d.dh > 1);
const fichier = (t, j, x, nom) => { const e = t.etapes[j], d = cumul(e.coords); telecharger(`${nom || nomFichier(t.nom)}_j${j + 1}_detour_km${String(x.km0).replace('.', '-')}.gpx`, gpxPlanB({ coords: [...e.coords.slice(0, indice(d, x.km0) + 1), ...ouvrir(x.detour.trace), ...e.coords.slice(indice(d, x.detour.km1))] }, `Jour ${j + 1}, détour au km ${aKm(x.km0)}`), 'application/gpx+xml'); };
// Le détour, en consignes à suivre dans l'ordre.
export function vueDetour(t, j, x, { prendre, nom, surCarte = false, versCarte = f => f() } = {}) {
  const d = x.detour, e = t.etapes[j], bis = (t.planB?.[j] || []).length > 0; if (x.court) return el('p', { class: 'note' }, 'Portion trop courte pour un détour : regarde les panneaux et la trace.');
  if (!d) return el('p', { class: 'aucun-bis' }, `Aucun détour sûr sur la carte depuis ici. Si ça ne passe pas, fais demi-tour${bis ? ' ou suis le plan B de la journée' : ''}.`);
  const l = consignes(d), loin = tropLong(d), dire = p => `${{ montee: 'Monte', descente: 'Descends', traversee: 'Traverse' }[p.type]} ${p.nom ? `vers ${p.nom}` : `jusqu’à ${nb(p.z1)} m`}${p.par.length ? `, par ${p.par.slice(0, 2).join(' et ')}` : ''}`, plus = l.length > 5 ? l.slice(5) : [], ligne = p => el('li', {}, el('span', {}, dire(p)), el('small', {}, [`${km(p.km)} km`, p.type !== 'descente' && p.dplus > 20 && `+${nb(p.dplus)} m`, p.type !== 'montee' && p.dmoins > 20 && `−${nb(p.dmoins)} m`].filter(Boolean).join(', ')));
  const suite = [el('ol', {}, d.retour > .05 ? el('li', {}, el('span', {}, `Reviens sur tes pas, ${km(d.retour)} km`)) : null, ...l.slice(0, 5).map(ligne), plus.length ? el('li', {}, el('span', {}, `Continue jusqu’à ${plus.at(-1).nom || `${nb(plus.at(-1).z1)} m`}`), el('small', {}, `${km(plus.reduce((a, p) => a + p.km, 0))} km`)) : null),
    el('p', { class: 'note' }, `${d.km1 >= e.km - .1 ? `Tu arrives à ${e.points.at(-1).nom} par un autre chemin` : `Tu retrouves la trace au km ${aKm(d.km1)}`}. ${signe(d.dkm, `${km(Math.abs(d.dkm))} km`)}, ${signe(d.ddplus, `${nb(Math.abs(d.ddplus))} m de montée`)}, ${signe(d.dh, duree(d.dh))}, soit ${heures(d.heures)} de marche ce jour-là.`),
    badge({ n: d.n, estime: d.estime }, 'Détour, au plus dur : '), ...[d.flou > 100 && `${nb(Math.round(d.flou / 50) * 50)} m de ce détour sont aussi peu décrits.`, d.saute?.length && `Ne passe plus par ${d.saute.slice(0, 2).join(' et ')}.`, d.alertes?.length && `${d.alertes.join('. ')}.`].filter(Boolean).map(q => el('small', {}, q)),
    el('div', { class: 'rang' }, surCarte ? null : el('button', { type: 'button', class: 'second', onclick: () => versCarte(() => souligner(lignesDe(e, x))) }, 'Voir le détour'), prendre && !loin ? el('button', { type: 'button', class: surCarte ? 'principal' : 'second', onclick: ev => prendre(j, x, ev.currentTarget) }, 'Prendre ce détour') : null, el('button', { type: 'button', class: 'second', onclick: () => fichier(t, j, x, nom) }, 'GPX'))];
  return loin ? el('div', { class: 'detour' }, el('p', { class: 'aucun-bis' }, `Si ça ne passe pas, fais demi-tour${bis ? ' ou suis le plan B de la journée' : ''}. Le seul détour trouvé ${d.plusDur ? 'est plus difficile que cette portion' : `ferait ${heures(d.heures)} de marche ce jour-là`}.`), el('details', { class: 'petites' }, el('summary', {}, d.plusDur ? 'Voir ce détour difficile' : 'Voir ce long détour'), el('div', { class: 'detour' }, ...suite))) : el('div', { class: 'detour' }, el('strong', {}, 'Si ça ne passe pas'), ...suite);
}
const entete = (j, x) => el('div', { class: 'tete-portion' }, el('strong', {}, `Jour ${j + 1}, ${longueur(x)} ${x.dur > x.flou ? 'délicats' : 'à vérifier'}`), el('span', {}, `Du km ${aKm(x.km0)} au km ${aKm(x.km1)}`), x.dur ? badge({ n: x.n, estime: x.estime }) : null);
// Le milieu de la portion, là où la carte pose son « ! ».
export const milieu = (e, x) => { const d = cumul(e.coords), m = (x.km0 + x.km1) * 500; return e.coords[Math.max(0, d.findIndex(v => v >= m))]; };
// À quoi ça ressemble : Maps, la vue Google la plus proche, et les photos libres prises autour, s'il y en a.
function apercu(e, x, photos) {
  const p = milieu(e, x), zone = el('div', { class: 'photos-spot' }); if (photos) photosSpot({ coord: p }, 4).then(l => { if (l.length) zone.replaceChildren(galerie(l, f => `à ${nb(Math.round(f.ecart / 10) * 10)} m, ${f.auteur}, ${f.licence}`)); }, () => {});
  return el('div', { class: 'apercu-portion' }, liensPassage(p), el('p', { class: 'note' }, 'Vue Google la plus proche, parfois à 2 ou 3 km. Rien ne s’affiche ? Google n’a pas de vue à montrer ici.'), photos ? zone : null);
}
// Un appui sur la trace, n'importe où : la portion délicate s'il y en a une, sinon le passage et son chemin bis.
export function vuePortion(t, j, v, actions = {}) {
  const e = t.etapes[j], x = portionA(e, v), boite = (...c) => el('div', { class: 'detour' }, ...c);
  if (x) return { vue: boite(entete(j, x), el('p', {}, pourquoi(x)), apercu(e, x, true), vueDetour(t, j, x, actions)), lignes: x.detour && !tropLong(x.detour) ? lignesDe(e, x) : [lignesDe(e, { ...x, detour: { trace: [] } })[0]] };
  const s = (e.sections || []).find(s => v <= s.km0 + s.km + .01), b = s?.demi || s?.bis;
  return { lignes: null, vue: boite(el('div', { class: 'tete-portion' }, el('strong', {}, `Jour ${j + 1}, km ${aKm(v)}`), s ? el('span', {}, `${titreSection(s)} vers ${destination(s)}`) : null, s?.niveau != null ? badge({ n: s.niveau, estime: s.estime }) : null), ...(e.doutes === undefined ? [el('p', {}, actions.enCours?.() ? 'Je prépare les détours…' : 'Les détours de ce séjour ne sont pas encore calculés.'), actions.calculer && !actions.enCours?.() ? el('button', { type: 'button', class: 'second', onclick: ev => actions.calculer(ev.currentTarget) }, 'Chercher les détours') : null] : [el('p', {}, 'Rien de délicat ici d’après la carte.'),
    b ? el('button', { type: 'button', class: 'second', onclick: () => souligner([{ coords: boutDe(e, s.km0, s.km0 + s.km), couleur: '#c92a2a', tirets: '2 11', texte: 'Passage fermé', croix: true }, { coords: ouvrir(b.voie.trace), couleur: '#1c2b23', texte: 'Chemin bis' }], document.getElementById('portion').getBoundingClientRect()) }, 'Si c’est fermé : voir le chemin bis') : null])) };
}
// Dans la fiche : les portions à préparer avant de partir, une ligne chacune.
export function listeDoutes(t, j, actions) {
  const l = (t.etapes[j].doutes || []).filter(x => !x.court && x.m >= 60); if (!l.length) return null; const gros = l.filter(x => x.m >= 250 || x.n >= 3), petits = l.filter(x => !gros.includes(x));
  const ligne = x => el('li', {}, el('details', {}, el('summary', {}, el('span', { class: `puce-niv ${x.dur > x.flou ? `n${x.n}` : 'flou'}`, 'aria-hidden': 'true' }, '!'), el('strong', {}, `Km ${aKm(x.km0)} : ${longueur(x)} ${x.dur > x.flou ? 'délicats' : 'à vérifier'}`), el('small', {}, !x.detour ? 'Pas de détour sûr' : tropLong(x.detour) ? 'Demi-tour conseillé' : `Détour prêt : ${signe(x.detour.dh, duree(x.detour.dh))}`)), el('div', { class: 'dedans' }, el('p', { class: 'note' }, pourquoi(x)), apercu(t.etapes[j], x, false), vueDetour(t, j, x, actions))));
  return el('div', { class: 'bloc' }, el('h4', {}, l.length > 1 ? `${l.length} portions à préparer` : 'Une portion à préparer'), gros.length ? el('ul', { class: 'sections doutes' }, gros.map(ligne)) : null, petits.length ? (gros.length ? el('details', { class: 'petites' }, el('summary', {}, petits.length > 1 ? `Et ${petits.length} plus courtes` : 'Et une plus courte'), el('ul', { class: 'sections doutes' }, petits.map(ligne))) : el('ul', { class: 'sections doutes' }, petits.map(ligne))) : null);
}
