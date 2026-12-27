// L'onglet Trajets : où reste la voiture, puis les moyens de rejoindre l'autre bout, avec les horaires du jour.
import { completerVoyage, placeDe, PLACES, voyageComplet, voyager } from './trajet.js';
import { SOURCES_HORAIRES } from './transports.js';
import { el, jourFr, picto, web } from './ui.js';
const bloc = (titre, ...x) => el('section', { class: 'bloc' }, el('h2', {}, titre), ...x);
export function vueMoyen(m) {
  return el('li', { class: 'moyen', 'data-moyen': m.id }, el('h3', {}, m.titre), m.texte ? el('p', {}, m.texte) : null,
    m.horaires?.length ? el('ul', { class: 'horaires' }, m.horaires.map(h => el('li', {}, el('details', {}, el('summary', {}, el('strong', {}, h.titre), el('small', {}, h.note)), el('ol', {}, h.trajets.map(x => el('li', {}, x.texte, el('small', {}, x.note, x.url ? [' ', web(x.url, 'Site du transporteur')] : null)))))))) : null,
    ...(m.lignes || []).map(g => el('div', { class: 'lignes-bus' }, el('p', { class: 'note' }, g.ou), el('ul', {}, g.l.map(l => el('li', {}, el('strong', {}, l.nom), el('small', {}, l.texte, l.url ? [' ', web(l.url, 'Site')] : null)))))),
    m.taxis?.length ? el('ul', { class: 'taxis' }, m.taxis.map(x => el('li', {}, el('a', { class: 'second', href: x.appel }, `${x.nom} ${x.texte}`), el('small', {}, x.km ? `à ${x.km} km` : 'sur place')))) : null,
    m.liens?.length ? el('p', { class: 'rang' }, m.liens.map(l => web(l.url, l.texte, 'second'))) : null);
}
// `apres(v)` : le voyage vient d'être recalculé. `sauver` : garder le séjour.
export function ongletTrajets(t, c, { coche, sauver, apres }) {
  const boite = el('div', { class: 'pan', id: 'trajets' }), etat = el('p', { class: 'note', role: 'status', id: 'etat-trajets' }); let ouvert = false, tour = 0;
  const choisir = p => { if (placeDe(t, c) === p) return; t.voiture = p; sauver(); calculer(true); };
  const choix = () => { const p = placeDe(t, c), l = t.bilan.estBoucle ? [['depart', 'En voiture'], ['sans', PLACES.sans]] : Object.entries(PLACES); return el('fieldset', { class: 'champ', id: 'choix-voiture' }, el('legend', {}, t.bilan.estBoucle ? 'Tu viens comment ?' : 'Où laisses-tu la voiture ?'), el('div', { class: 'segments' }, l.map(([k, nom]) => el('label', {}, el('input', { type: 'radio', name: 'place-voiture', value: k, checked: p === k, onchange: () => choisir(k) }), el('span', {}, nom))))); };
  function montrer(v) {
    const foyer = boite.contains(document.activeElement) && document.activeElement.name === 'place-voiture', reels = v.moyens.some(m => m.horaires?.length);
    boite.replaceChildren(...[choix(),
      v.navette && bloc(v.navette.titre, el('p', { class: 'trajet-fait' }, picto('car', 20), el('strong', {}, v.navette.trajet)), el('p', {}, v.navette.texte), el('p', { id: 'quand-transfert' }, v.navette.quand), el('p', { class: 'note' }, v.navette.conseil)),
      etat, v.moyens.length ? bloc(v.navette ? 'Moyens de le faire' : 'Venir et repartir sans voiture', el('ul', { class: 'moyens' }, v.moyens.map(vueMoyen)), reels ? el('p', { class: 'note' }, 'Horaires : ', web(SOURCES_HORAIRES, 'Transitous et ses transporteurs'), '. Revérifie-les la veille.') : null) : null,
      bloc(v.vehicule.titre, el('p', {}, v.vehicule.texte)), bloc(v.aller.titre, el('p', {}, v.aller.texte)), bloc(v.retour.titre, el('p', {}, v.retour.texte)),
      bloc('À réserver ou vérifier', el('ul', { class: 'coches' }, v.actions.map(a => el('li', {}, el('label', {}, coche(a), a))))),
      bloc('Liens utiles', el('ul', { class: 'liens' }, v.liens.map(l => el('li', {}, web(l.url, l.texte), l.note ? el('small', {}, l.note) : null))), el('p', { class: 'note' }, 'Confirme les horaires, les places et les prix avant de réserver les refuges.'))].filter(Boolean));
    if (foyer) boite.querySelector('[name=place-voiture]:checked')?.focus();
  }
  // Les bus ne sont demandés qu'à l'ouverture de l'onglet : inutile de solliciter les serveurs pour rien.
  async function completer() {
    if (voyageComplet(t, c)) { etat.textContent = ''; return; } const n = ++tour; etat.textContent = 'Recherche des bus, des taxis et des horaires…';
    const r = await completerVoyage(t, c).catch(() => null); if (n !== tour) return; if (r) { montrer(r.voyage); apres(r.voyage); sauver(); }
    const p = r ? r.pannes : ['lignes']; etat.replaceChildren(...(p.length ? [p.includes('horaires') ? 'Horaires indisponibles pour l’instant.' : 'Lignes de bus indisponibles pour l’instant.', ' ', el('button', { type: 'button', class: 'lien', onclick: completer }, 'Réessayer')] : r.lu ? [`Horaires lus le ${jourFr(new Date(r.lu).toISOString().slice(0, 10), false)}.`] : []));
  }
  async function calculer(change) { const n = ++tour; try { const v = await voyager(t, c); if (n !== tour) return; montrer(v); apres(v, change); sauver(); if (ouvert) completer(); } catch { if (n === tour) boite.replaceChildren(choix(), el('p', { class: 'alerte' }, 'Trajets indisponibles pour l’instant.')); } }
  boite.append(el('p', { role: 'status' }, 'Calcul des trajets par la route…')); calculer(false);
  return { boite, ouvrir() { if (ouvert) return; ouvert = true; if (t.voyage) completer(); } };
}
