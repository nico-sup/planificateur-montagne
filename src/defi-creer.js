// Créer son défi : les activités, ce qu'on compte, la durée, l'objectif. `x` : { u, d, l, but }, tenu à jour ici ; `suite(lire)` rend les boutons du bas.
import { cadre } from './compte-vue.js';
import { avecGps, butDepart, butMax, ecrirePerso, lirePerso, sansPresse, unitePerso } from './defi-perso.js';
import { TYPES } from './libre.js';
import { $, el, picto } from './ui.js';
export function montrerCreation(x, { retour, suite, titre = 'Créer mon défi', objectif = 'Mon objectif' }) {
  const d = $('amis'), c = () => ecrirePerso(x), nombre = el('input', { type: 'number', id: 'but-defi', inputmode: 'numeric', min: 1, 'aria-label': objectif }), dit = el('span', {}), types = el('div', { class: 'types-libre', role: 'group', 'aria-label': 'Quelles activités ?' });
  const note = el('p', { class: 'note', id: 'note-prudence' }, 'Ski de rando, via ferrata, alpinisme : sur l’année seulement, pour n’y aller que si les conditions sont bonnes.');
  const groupe = (nom, l, k) => el('div', { class: 'segments boutons', role: 'group', 'aria-label': nom }, l.map(([v, t]) => el('button', { type: 'button', 'data-v': v, onclick: () => { x[k] = v; x.but = null; maj(); } }, t)));
  const compter = groupe('Je compte', [['fois', 'Activités'], ['km', 'Km'], ['m', 'Montée'], ['h', 'Heures']], 'u'), quand = groupe('Sur quelle durée ?', [['sem', 'Par semaine'], ['mois', 'Par mois'], ['an', 'Cette année']], 'd');
  const borner = v => Math.min(butMax(lirePerso(c())), Math.max(1, Math.round(v) || 1)), pas = s => () => { const n = { fois: [1, 5], km: [5, 50], m: [100, 1000], h: [1, 5] }[x.u][x.d === 'an' ? 1 : 0]; x.but = borner(s > 0 ? Math.floor(x.but / n) * n + n : Math.ceil(x.but / n) * n - n); maj(); };
  types.append(...[['tout', 'Toutes', 'feu'], ...Object.entries(TYPES).map(([k, [nom, p]]) => [k, nom, p])].map(([k, nom, p]) => el('button', { type: 'button', 'data-type': k, onclick: () => { x.l = k === 'tout' ? [] : x.l.includes(k) ? x.l.filter(y => y !== k) : [...x.l, k]; maj(); } }, picto(p, 24), nom)));
  nombre.oninput = () => { x.but = +nombre.value; }; nombre.onchange = () => { x.but = borner(+nombre.value); maj(); };
  // Ce qui n'est pas possible est grisé, et le choix revient à ce qui l'est.
  function maj() {
    const p = lirePerso(c()); if (p.u !== x.u || p.d !== x.d) { x.u = p.u; x.d = p.d; x.but = null; } x.but = borner(x.but ?? butDepart(p)); nombre.value = x.but; nombre.max = butMax(p); dit.textContent = unitePerso(p, 2); note.hidden = !sansPresse(x.l);
    for (const b of types.children) b.setAttribute('aria-pressed', String(b.dataset.type === 'tout' ? !x.l.length : x.l.includes(b.dataset.type)));
    for (const [g, k] of [[compter, 'u'], [quand, 'd']]) for (const b of g.children) { b.setAttribute('aria-pressed', String(b.dataset.v === x[k])); b.disabled = k === 'u' ? ['km', 'm'].includes(b.dataset.v) && !avecGps(x.l) : b.dataset.v !== 'an' && sansPresse(x.l); }
  }
  maj(); const bloc = (t, ...l) => el('section', { class: 'choix-defi' }, el('h3', {}, t), ...l), bouton = (s, t, nom) => el('button', { type: 'button', class: 'second', 'aria-label': nom, onclick: pas(s) }, t);
  cadre(d, titre, bloc('Quelles activités ?', types), bloc('Je compte', compter), bloc('Sur quelle durée ?', quand, note), bloc(objectif, el('div', { class: 'regler-duree but-libre' }, bouton(-1, '−', 'Moins'), el('label', {}, nombre, dit), bouton(1, '+', 'Plus'))),
    el('p', { class: 'note' }, 'Blessé, malade ou mauvais temps : repose-toi. Tu peux changer ton objectif quand tu veux.'), ...suite(() => ({ c: c(), but: borner(x.but) })), retour ? el('button', { type: 'button', class: 'lien', id: 'autre-defi', onclick: retour }, 'Voir les autres défis') : null); d.scrollTop = 0;
}
