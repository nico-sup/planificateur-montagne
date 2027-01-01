// « Noter et partager » : des étoiles, des tags, quelques mots. Gardé sur le téléphone, et sur la carte seulement si la personne le demande.
import { cadre, formulaire, monProfil, ouvrirCompte, quiSuisJe } from './compte-vue.js';
import { estInvite, pseudoGarde } from './mien.js';
import { dispo, serveur } from './nuage.js';
import { cacherBouts, DISTANCE, DISTANCES, enParcours, MOTIFS, NOM_MAX, noteValable, tagsPropres, TAGS, TEXTE_MAX } from './parcours.js';
import { distance } from './geo.js';
import { simplifier } from './groupe.js';
import { $, dire, ecrire, el, lireStock } from './ui.js';
const clair = t => Object.assign(new Error(t), { clair: true }), RONDS = 'pm-ronds'; export const ronds = () => { try { return JSON.parse(lireStock(localStorage, RONDS)) || []; } catch { return []; } };
const dessin = (n, moyenne) => el('span', { class: 'dessin-etoiles dessin', 'aria-hidden': 'true', style: `--n:${Math.max(0, Math.min(5, moyenne ?? n))}` }, '★★★★★');
export const etoiles = (moyenne, nb = null) => el('span', { class: 'etoiles', role: 'img', 'aria-label': nb == null ? `${moyenne} étoiles sur 5` : `${moyenne.toFixed(1).replace('.', ',')} étoiles sur 5, ${nb} avis` }, dessin(0, moyenne), nb == null ? null : el('small', { 'aria-hidden': 'true' }, `${moyenne.toFixed(1).replace('.', ',')} (${nb})`));
export const choixEtoiles = (note, change = null) => el('fieldset', { class: 'choix-etoiles' }, el('legend', {}, 'Ta note'), el('div', {}, [1, 2, 3, 4, 5].map(n => el('label', {}, el('input', { type: 'radio', name: 'note', value: n, checked: n === note, 'aria-label': `${n} sur 5`, onchange: () => change?.(n) }), el('span', { 'aria-hidden': 'true' })))));
export const avecCompte = suite => { if (!quiSuisJe() || !monProfil() || estInvite() || !pseudoGarde()) { ouvrirCompte(suite, 'Pour partager ou noter sur la carte, il faut un compte et un pseudo.'); return false; } return true; };
// Le bouton de la fiche et de l'activité.
export const boutonAvis = (avis, onclick, id = 'noter-partager') => el('button', { type: 'button', class: 'second', id, onclick }, avis ? etoiles(avis.note) : null, el('span', {}, avis ? 'Modifier mon avis' : 'Noter et partager'));
// Juste après « Terminer », quand il y a une trace. Toucher une étoile ouvre l'avis avec cette note.
export const proposerAvis = (noter, passer) => el('section', { class: 'carton', id: 'proposer-avis' }, el('h2', {}, 'C’était comment ?'), choixEtoiles(null, noter), el('p', { class: 'note' }, 'Note ta sortie. Tu peux ensuite la partager sur la carte, si tu veux.'), el('div', { class: 'rang' }, el('button', { type: 'button', class: 'principal', id: 'noter-activite', onclick: () => noter(0) }, 'Noter et partager'), el('button', { type: 'button', class: 'second', id: 'passer-avis', onclick: passer }, 'Passer')));
// La distance cachée au départ et à l'arrivée. La dernière choisie est proposée la fois suivante, sauf « Tracé complet » : montrer un vrai départ se choisit à chaque fois.
export const distanceDe = f => { const d = new FormData(f), b = d.get('bouts'); return b == null ? null : b === 'complet' ? 0 : +d.get('distance'); };
export const HABITUDE = 'pm-distance-cachee', habitude = () => { const m = +lireStock(localStorage, HABITUDE); return m && DISTANCES.includes(m) ? m : DISTANCE; }, rond10 = m => Math.round(m / 10) * 10;
// Ce que les autres verront, dessiné sans fond de carte : rien à télécharger.
function apercu(lignes, vues, m) {
  const tout = lignes.flat(), [x0, x1, y0, y1] = [0, 1].flatMap(k => [tout.reduce((a, p) => Math.min(a, p[k]), Infinity), tout.reduce((a, p) => Math.max(a, p[k]), -Infinity)]), c = Math.cos((y0 + y1) / 2 * Math.PI / 180), z = Math.min(280 / ((x1 - x0) * c || 1e-6), 130 / (y1 - y0 || 1e-6));
  const q = ([x, y]) => [150 + (x - (x0 + x1) / 2) * c * z, 75 - (y - (y0 + y1) / 2) * z].map(v => v.toFixed(1)), trait = l => l.map(t => `M${simplifier(t, 10).map(q).join('L')}`).join(''), S = (n, a) => { const e = document.createElementNS('http://www.w3.org/2000/svg', n); for (const k in a) e.setAttribute(k, a[k]); return e; };
  const s = S('svg', { viewBox: '0 0 300 150', class: 'apercu-partage', role: 'img', 'aria-label': 'Aperçu du tracé partagé' }); s.append(S('path', { d: trait(lignes), class: 'cache' }), S('path', { d: trait(vues), class: 'bord' }), S('path', { d: trait(vues), class: 'vu' }));
  const bouts = [tout[0], tout.at(-1)], [a, b] = vues.length ? [distance(bouts[0], vues[0][0]), distance(bouts[1], vues.at(-1).at(-1))].map(rond10) : []; if (m) for (const p of bouts) { const [cx, cy] = q(p); s.append(S('circle', { cx, cy, r: 4, class: 'bout' })); }
  return [s, el('p', { class: 'note' }, !vues.length ? 'Une fois le départ et l’arrivée cachés, il ne reste rien à montrer.' : m ? `En jaune, ce que les autres verront : le tracé commence à ${a} m du départ et finit à ${b} m de l’arrivée. En gris, ce qui reste caché.` : 'En jaune, ce que les autres verront : tout le tracé.'), m ? null : el('p', { class: 'avis' }, 'Tout le monde verra le vrai départ et la vraie arrivée. Ne choisis pas « Tracé complet » si tu pars de chez toi ou de chez quelqu’un.')];
}
// Le même choix sert à la carte et au feed. `actuelle` null : déjà partagé avant ce choix, rien n'est coché et le tracé ne bouge que si la personne choisit.
export function choixBouts(lignes, l, actuelle) {
  const vue = el('div', { class: 'pile', role: 'status' }), montrer = m => vue.replaceChildren(...(m == null ? [el('p', { class: 'note' }, 'Cet itinéraire cache aujourd’hui quelques centaines de mètres au départ et à l’arrivée. Il reste ainsi tant que tu ne choisis rien.')] : apercu(lignes, cacherBouts(lignes, l, m), m)).filter(Boolean)); if (dispo) montrer(actuelle);
  const bout = (v, t, aide) => el('label', { class: 'interrupteur-avis' }, el('input', { type: 'radio', name: 'bouts', value: v, checked: actuelle != null && !actuelle === (v === 'complet'), onchange: ev => montrer(distanceDe(ev.target.form)) }), el('span', {}, el('strong', {}, t), el('small', {}, aide)));
  return { vue, champs: el('fieldset', { class: 'distance-cachee' }, el('legend', {}, 'Que veux-tu montrer ?'), bout('complet', 'Tracé complet', 'Pour une sortie qui part d’un parking ou d’un lieu public. Les autres peuvent la suivre du début à la fin.'), bout('cache', 'Cacher le départ et l’arrivée', 'Si tu pars de chez toi ou de chez quelqu’un.'), el('div', { class: 'segments', role: 'group', 'aria-label': 'Distance cachée' }, DISTANCES.slice(1).map(m => el('label', {}, el('input', { type: 'radio', name: 'distance', value: m, checked: m === (actuelle || habitude()), onchange: () => montrer(m) }), el('span', {}, `${m} m`))))) };
}
export const garderBouts = (l, m) => { ecrire(localStorage, RONDS, JSON.stringify(l.slice(-100))); if (m) ecrire(localStorage, HABITUDE, String(m)); };
// `x` : { nom, activite, jours, dplus, lignes }. `garder(avis)` écrit sur le téléphone.
export async function ouvrirAvis(x, avis, garder) {
  const d = $('avis'), fermer = () => d.close(), a = avis || {}; let etat = null; if (a.parcours && dispo) etat = await serveur().then(s => s.parcours.etat(a.parcours)).catch(() => 'inconnu');
  const la = etat === 'la', perdu = etat && !la && etat !== 'inconnu', motif = MOTIFS.find(([k]) => k === etat)?.[1], coche = el('input', { type: 'checkbox', name: 'public', checked: la || etat === 'inconnu', disabled: etat === 'inconnu' });
  const l = ronds(), { champs: cachee, vue } = choixBouts(x.lignes, l, la ? a.distance ?? null : a.distance || habitude());
  const f = formulaire([choixEtoiles(a.note), el('fieldset', {}, el('legend', {}, 'Tags ', el('small', {}, 'facultatif')), el('div', { class: 'puces choix' }, TAGS.map(([k, t]) => el('label', {}, el('input', { type: 'checkbox', name: 'tag', value: k, checked: (a.tags || []).includes(k) }), el('span', {}, t))))),
    el('div', { class: 'champ' }, el('label', { for: 'avis-texte' }, 'Description du parcours ', el('small', {}, 'facultatif')), el('textarea', { id: 'avis-texte', name: 'texte', rows: 3, maxlength: TEXTE_MAX, placeholder: 'Le terrain, les beaux passages, ce qu’il faut savoir' }, a.texte || '')),
    dispo ? el('label', { class: 'interrupteur-avis' }, coche, el('span', {}, el('strong', {}, 'Partager sur la carte'), el('small', {}, 'Tous les utilisateurs verront ton pseudo, ta note, ta description et le tracé.'))) : null,
    dispo ? el('div', { class: 'pile si-public' }, el('div', { class: 'champ' }, el('label', { for: 'avis-nom' }, 'Nom affiché'), el('input', { id: 'avis-nom', name: 'nom', maxlength: NOM_MAX, value: a.nom || x.nom, autocomplete: 'off' })), cachee, vue, el('p', { class: 'note' }, 'Ta date, ton prénom et ta ville ne partent pas. Vérifie que le nom et la description ne disent pas où tu habites.')) : null], 'Enregistrer', async f => {
    const e = f.elements, neuf = { note: +(new FormData(f).get('note') || 0), tags: tagsPropres(new FormData(f).getAll('tag')), texte: e.texte.value.trim().slice(0, TEXTE_MAX), parcours: perdu ? null : a.parcours || null }; if (!noteValable(neuf.note)) throw clair('Choisis de 1 à 5 étoiles.');
    if (dispo) neuf.nom = e.nom.value.trim(); const veut = dispo && etat !== 'inconnu' && coche.checked; let dit = 'Avis enregistré sur ce téléphone';
    if (veut) {
      const choix = distanceDe(f); if (choix !== null) neuf.distance = choix; const r = enParcours({ ...x, nom: neuf.nom }, neuf, l); if (r.souci) throw clair(r.souci); if (!avecCompte(() => ouvrirAvis(x, { ...neuf }, garder))) { await garder(neuf); return fermer(); } const s = (await serveur()).parcours;
      const change = !la || (choix !== null && neuf.distance !== a.distance); if (change) ecrire(localStorage, RONDS, JSON.stringify(l.slice(-100))); if (neuf.distance) ecrire(localStorage, HABITUDE, String(neuf.distance));
      if (la) { await s.modifier(a.parcours, r.parcours, change); if (neuf.note !== a.note) await s.noter(a.parcours, neuf.note); dit = 'Itinéraire mis à jour sur la carte'; } else { neuf.parcours = await s.publier(r.parcours, neuf.note); dit = 'Itinéraire partagé sur la carte'; }
    } else if (la) { await (await serveur()).parcours.retirer(a.parcours); neuf.parcours = null; dit = 'Itinéraire retiré de la carte'; }
    await garder(neuf); fermer(); dire(dit);
  });
  cadre(d, 'Noter et partager', el('p', {}, el('strong', {}, x.nom)), perdu ? el('p', { class: 'avis' }, motif ? `Cet itinéraire a été retiré de la carte par la modération. Raison : ${motif}.` : 'Cet itinéraire n’est plus sur la carte.') : null, etat === 'inconnu' ? el('p', { class: 'note' }, 'Pas de réponse du serveur : le partage ne peut pas changer pour l’instant.') : null, f); if (!d.open) d.showModal();
}
export const brancherAvis = () => $('avis').addEventListener('click', ev => { if (ev.target === $('avis')) $('avis').close(); });
