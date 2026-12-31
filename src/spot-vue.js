// Un beau spot : ce que c'est, les photos prises sur place, et où chercher plus.
import { imagesEnLigne, photosSpot } from './spots.js';
import { liensLieu } from './lieu-maps.js';
import { photo } from './reserve.js';
import { el, nb, web } from './ui.js';
export const galerie = (l, legende = f => `${f.auteur}, ${f.licence}`) => el('div', { class: 'photos' }, l.map(f => el('a', { href: f.page, target: '_blank', rel: 'noopener noreferrer' }, photo(el('img', { alt: f.nom }), f.vignette), el('span', {}, legende(f)))));
export function vueSpot(s, change = () => {}, ...plus) {
  const zone = el('div', { class: 'photos-spot', 'aria-live': 'polite' }), dire = t => zone.replaceChildren(el('span', {}, t)), images = imagesEnLigne(s);
  if (s.type !== 'eau') { dire('Recherche de photos prises ici…');
    photosSpot(s).then(l => (l.length ? zone.replaceChildren(galerie(l, f => `à ${nb(Math.round(f.ecart / 10) * 10)} m, ${f.auteur}, ${f.licence}`)) : dire('Aucune photo libre prise à moins de 1,5 km.')), () => dire(navigator.onLine ? 'Le service de photos ne répond pas. Réessaie dans un instant.' : 'Photos indisponibles sans réseau.')).then(change); }
  return el('div', { class: 'bulle-carte spot-vue' }, el('strong', {}, s.nom), el('span', {}, [`${s.type[0].toUpperCase()}${s.type.slice(1)}`, s.alt && `${nb(s.alt)} m`, `à ${nb(s.ecart)} m du chemin, jour ${s.jour}`].filter(Boolean).join(', ')), s.type === 'eau' ? null : zone,
    images ? web(images, 'Plus de photos sur Google', 'fort') : null, ...plus.filter(Boolean), el('div', { class: 'liens-lieu' }, ...liensLieu(s)));
}
