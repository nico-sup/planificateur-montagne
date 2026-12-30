// Les bandes d'images des écrans où l'on choisit : massifs, séjours proposés, refuges notés.
import { apercuSejour, cadreDe, illustrerTous, photosLieu, titreDe } from './apercu.js';
import { PHOTOS } from './massifs-photos.js';
import { horsLigne, photo, quandVu, reseauFaible } from './reserve.js';
import { el } from './ui.js';
// Une photo qui ne vient pas, même après deux nouveaux essais, est retirée plutôt que laissée vide.
const vignette = (f, titre) => { const i = el('img', { alt: titre, decoding: 'async' }); return photo(i, f.vignette, () => i.closest('a')?.remove()); };
const image = (f, titre, detail) => el('a', { href: f.page, target: '_blank', rel: 'noopener noreferrer' }, vignette(f, titre), el('strong', {}, titre), detail ? el('span', {}, detail) : null, el('small', {}, `${f.auteur}, ${f.licence}`));
const bande = (nom, l) => el('div', { class: 'photos apercu', role: 'group', 'aria-label': nom }, l);
// Rien n'est demandé tant que la bande n'approche pas de l'écran.
// Sur un réseau faible, les photos attendent qu'on les demande : la recherche et la fiche passent avant.
function bientot(nom, chercher, vide) {
  const zone = el('div', { class: 'zone-apercu' }), attente = () => el('div', { class: 'photos apercu attend', 'aria-hidden': 'true' }, [0, 1].map(() => el('i', {})));
  const lire = () => { zone.replaceChildren(attente()); return chercher().then(l => { if (l.length) zone.replaceChildren(bande(nom, l)); else zone.replaceChildren(...(vide ? [el('p', { class: 'note' }, vide(l))] : [])); }, () => zone.replaceChildren()); };
  zone.append(attente()); return quandVu(zone, () => (reseauFaible() && !horsLigne() ? zone.replaceChildren(el('button', { type: 'button', class: 'second photos-attente', onclick: ev => { ev.stopPropagation(); lire(); } }, 'Réseau faible : voir les photos')) : lire()));
}
export const imagesMassif = m => { const l = PHOTOS[`${m.pays} ${m.lieu}`]; return l?.length ? bande(`Photos : ${m.nom}`, l.map(([fichier, vignette, auteur, licence, titre]) => image({ page: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(fichier)}`, vignette: `https://thumb.wikimedia.org/wikipedia/commons/thumb/${vignette}`, auteur, licence }, titre))) : null; };
export const imagesSejour = (p, ensemble) => bientot(`Photos : ${p.nom}`, async () => { const l = await apercuSejour(p, ensemble); return Object.assign(l.map(f => image(f, titreDe(f), f.lieu.quand)), { panne: l.panne }); }, l => (l.panne ? (navigator.onLine ? 'Le service de photos ne répond pas pour l’instant.' : 'Photos indisponibles sans réseau.') : 'Aucune photo libre trouvée pour les lieux de ce parcours.'));
// `tous` : les refuges de la liste, pour ne demander leurs images qu'une fois. Un refuge que Wikidata ne connaît pas est cherché sur place.
export const imagesRefuge = (r, tous = [r]) => { const lieu = { ...r, genre: 'refuge' }; return bientot(`Photos : ${r.nom}`, async () => { const [f] = await illustrerTous([lieu], cadreDe(tous)).catch(() => [null]); return (f ? [f] : (await photosLieu(lieu)).slice(0, 3)).map(x => image(x, titreDe({ ...x, lieu }))); }); };
