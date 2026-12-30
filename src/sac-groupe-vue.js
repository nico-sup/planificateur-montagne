// Les deux petites feuilles du sac commun : « Ce que j'ai » et « Ajouter un objet ». Rien ne part avant « Enregistrer » : un seul envoi, même avec peu de réseau.
import { cadre } from './compte-vue.js';
import { NOM_MAX, nomPropre, POIDS_MAX } from './sac-groupe.js';
import { direPoids } from './sac.js';
import { $, el } from './ui.js';
export const champ = (nom, titre, i) => { i.id = `obj-${nom}`; return el('div', { class: 'champ' }, el('label', { for: i.id }, titre), i); };
// Moins, un nombre, plus.
function pas(nom, val, min, max, vu = () => {}) {
  const x = el('output', { 'aria-live': 'polite' }, String(val)), moins = el('button', { type: 'button', 'aria-label': `Un de moins : ${nom}`, onclick: () => poser(val - 1) }, '−'), plus = el('button', { type: 'button', 'aria-label': `Un de plus : ${nom}`, onclick: () => poser(val + 1) }, '+');
  const poser = v => { val = Math.max(min, Math.min(max, v)); x.textContent = val; moins.disabled = val <= min; plus.disabled = val >= max; vu(val); }; poser(val); return el('div', { class: 'pas compte' }, moins, x, plus);
}
// `envoyer` rend vrai quand le serveur a accepté. Sinon la feuille reste ouverte, avec ce qui a été rempli.
export function feuille(titre, texte, envoyer, ...x) {
  const d = $('materiel'), alerte = el('p', { class: 'alerte', role: 'alert', hidden: true }), b = el('button', { type: 'submit', class: 'principal' }, texte);
  const f = el('form', { class: 'pile', novalidate: true, onsubmit: async ev => { ev.preventDefault(); if (b.disabled) return; b.disabled = true; alerte.hidden = true; try { await envoyer(); if (f.isConnected) d.close(); } catch (e) { alerte.textContent = e.dit || e.message; alerte.hidden = false; } finally { b.disabled = false; } } }, ...x.filter(Boolean), alerte, b);
  cadre(d, titre, f); if (!d.open) d.showModal(); d.scrollTop = 0;
}
export function direCeQueJai(l, ai, envoyer) {
  const mien = { ...ai }, poser = (o, n) => { if (n) mien[o.id] = n; else delete mien[o.id]; };
  feuille('Ce que j’ai', 'Enregistrer', () => envoyer(mien), el('p', {}, 'Coche ce que tu as chez toi et que tu peux apporter. Tu ne t’engages pas à le porter.'),
    el('ul', { class: 'materiel' }, l.map(o => { const nom = el('span', {}, el('strong', {}, o.nom), el('small', {}, `Environ ${direPoids(o.g)}${o.n > 1 ? `, il en faut ${o.n}` : ''}${o.id === 'te' && o.n > 1 ? '. Une tente pour 4 compte pour deux' : ''}`));
      return el('li', {}, o.n > 1 ? el('div', { class: 'case' }, nom, pas(o.nom, Math.min(9, mien[o.id] || 0), 0, 9, n => poser(o, n))) : el('label', { class: 'case' }, el('input', { type: 'checkbox', checked: !!mien[o.id], onchange: ev => poser(o, ev.target.checked ? 1 : 0) }), nom)); })),
    el('p', { class: 'note' }, 'Rien de tout ça ? Enregistre quand même : le groupe saura que tu as répondu.'));
}
export function ajouterObjet(envoyer) {
  const nom = el('input', { type: 'text', maxlength: NOM_MAX, autocomplete: 'off', placeholder: 'Jeu de cartes, cafetière…' }), poids = el('input', { type: 'text', inputmode: 'numeric', maxlength: 4, autocomplete: 'off', value: '300' }), jai = el('input', { type: 'checkbox', checked: true }); let n = 1;
  feuille('Ajouter un objet', 'Ajouter à la liste', () => { const x = nomPropre(nom.value), g = +poids.value.trim(); if (!x) { nom.focus(); throw new Error('Écris le nom de l’objet.'); } if (!Number.isInteger(g) || g < 1 || g > POIDS_MAX) { poids.focus(); throw new Error('Le poids s’écrit en grammes, de 1 à 9999.'); } return envoyer({ nom: x, g, n }, jai.checked); },
    el('p', {}, 'Tout le groupe le verra dans la liste, et quelqu’un pourra le prendre.'), champ('nom', 'Quel objet ?', nom), champ('poids', 'Son poids, environ, en grammes', poids), el('div', { class: 'champ' }, el('span', { class: 'etiquette' }, 'Combien en faut-il ?'), pas('objet', 1, 1, 9, v => { n = v; })), el('label', { class: 'case' }, jai, 'Je l’ai chez moi'));
}
