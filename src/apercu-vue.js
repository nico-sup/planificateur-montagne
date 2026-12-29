// Les bandes d'images des écrans où l'on choisit : massifs, séjours proposés, refuges notés.
import { apercuSejour, cadreDe, illustrerTous, photosLieu, titreDe } from './apercu.js';
import { PHOTOS } from './massifs-photos.js';
import { el } from './ui.js';
// Le serveur d'images refuse parfois quand on en demande beaucoup : deux nouveaux essais, puis la photo est retirée plutôt que laissée vide.
const insister = ev => { const i = ev.target, n = +(i.dataset.essai || 0) + 1; if (n > 2 || !navigator.onLine) return i.closest('a')?.remove(); i.dataset.essai = n; setTimeout(() => { i.src = i.src; }, 1500 * n + Math.random() * 800); };
const image = (f, titre, detail) => el('a', { href: f.page, target: '_blank', rel: 'noopener noreferrer' }, el('img', { src: f.vignette, alt: titre, loading: 'lazy', decoding: 'async', onerror: insister }), el('strong', {}, titre), detail ? el('span', {}, detail) : null, el('small', {}, `${f.auteur}, ${f.licence}`));
const bande = (nom, l) => el('div', { class: 'photos apercu', role: 'group', 'aria-label': nom }, l);
// Rien n'est demandé tant que la bande n'approche pas de l'écran.
const vues = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(l => { for (const x of l) if (x.isIntersecting) { vues.unobserve(x.target); x.target.charger(); } }, { rootMargin: '400px' });
function bientot(nom, chercher, vide) {
  const zone = el('div', { class: 'zone-apercu' }, el('div', { class: 'photos apercu attend', 'aria-hidden': 'true' }, [0, 1].map(() => el('i', {}))));
  zone.charger = () => chercher().then(l => { if (l.length) zone.replaceChildren(bande(nom, l)); else zone.replaceChildren(...(vide ? [el('p', { class: 'note' }, vide(l))] : [])); }, () => zone.replaceChildren()); if (vues) vues.observe(zone); else zone.charger(); return zone;
}
export const imagesMassif = m => { const l = PHOTOS[`${m.pays} ${m.lieu}`]; return l?.length ? bande(`Photos : ${m.nom}`, l.map(([fichier, vignette, auteur, licence, titre]) => image({ page: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(fichier)}`, vignette: `https://thumb.wikimedia.org/wikipedia/commons/thumb/${vignette}`, auteur, licence }, titre))) : null; };
export const imagesSejour = (p, ensemble) => bientot(`Photos : ${p.nom}`, async () => { const l = await apercuSejour(p, ensemble); return Object.assign(l.map(f => image(f, titreDe(f), f.lieu.quand)), { panne: l.panne }); }, l => (l.panne ? (navigator.onLine ? 'Le service de photos ne répond pas pour l’instant.' : 'Photos indisponibles sans réseau.') : 'Aucune photo libre trouvée pour les lieux de ce séjour.'));
// `tous` : les refuges de la liste, pour ne demander leurs images qu'une fois. Un refuge que Wikidata ne connaît pas est cherché sur place.
export const imagesRefuge = (r, tous = [r]) => { const lieu = { ...r, genre: 'refuge' }; return bientot(`Photos : ${r.nom}`, async () => { const [f] = await illustrerTous([lieu], cadreDe(tous)).catch(() => [null]); return (f ? [f] : (await photosLieu(lieu)).slice(0, 3)).map(x => image(x, titreDe({ ...x, lieu }))); }); };
