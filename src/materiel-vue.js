// « Mon matériel », dans l'onglet « Profil » : une liste par activité, un appui pour dire « je l'ai », le reste se précise si on veut.
import { direTaille, lireMateriel, lireTaille, mesureDe, modele, NOM_MAX, nomComplet, nomObjet, nomType, poserObjet, POIDS_MAX, retirerObjet, RUBRIQUES, TAILLE_MAX, TYPES, usagesDe } from './materiel.js';
import { feuille, champ } from './sac-groupe-vue.js';
import { accorder, blocPret, pretVisible } from './pret-vue.js';
import { ACTIVITES, direPoids } from './sac.js';
import { dessin } from './dessins.js';
import { $, dire, ecrire, el, lireStock, picto } from './ui.js';
const VU = 'pm-materiel-activite'; let liens = {};
const choisie = () => { const a = lireStock(localStorage, VU); return Object.hasOwn(ACTIVITES, a) ? a : 'rando'; };
const PLEIN = 'Impossible d’enregistrer : la mémoire du téléphone est pleine, ou la liste est trop longue.';
// Un appui suffit. `suite` : redessiner la page d'où l'on vient.
export function jeLAi(type, activite, suite) {
  const o = poserObjet({ type, usages: usagesDe(type, activite) }); if (!o) return dire(PLEIN); suite(); dire(`Noté dans ton profil : ${nomType(type, activite)}`, 'Préciser', () => modifier(o, suite));
}
// Sans `o` : un nouvel objet, dont on choisit le type, sauf s'il est donné (« Un autre »).
export function modifier(o, suite, voulu = null) {
  const neuf = !o, dep = o || (voulu && { type: voulu, usages: usagesDe(voulu, choisie()) }) || { type: '', nom: '', g: null, usages: [choisie()] };
  const type = neuf && !voulu ? el('select', {}, el('option', { value: '' }, 'Choisir'), RUBRIQUES.map(r => el('optgroup', { label: r }, Object.entries(TYPES).filter(([, t]) => t.cat === r).map(([k, t]) => el('option', { value: k }, t.nom)))), el('option', { value: 'autre' }, 'Autre objet')) : null;
  const nom = el('input', { type: 'text', maxlength: NOM_MAX, autocomplete: 'off', value: dep.nom || null, placeholder: 'Atmos, Speedcross…' }), marque = el('input', { type: 'text', maxlength: NOM_MAX, autocomplete: 'off', value: dep.marque || null, placeholder: 'Osprey, Salomon…' }), taille = el('input', { type: 'text', maxlength: TAILLE_MAX, autocomplete: 'off', value: dep.taille == null ? null : String(dep.taille).replace('.', ',') }), poids = el('input', { type: 'text', inputmode: 'numeric', maxlength: 5, autocomplete: 'off', value: dep.g || null, placeholder: '850' });
  const cases = Object.entries(ACTIVITES).map(([k, a]) => el('label', {}, el('input', { type: 'checkbox', value: k, checked: dep.usages.includes(k) }), el('span', {}, a.nom))), cocher = l => { for (const c of cases) c.firstChild.checked = l.includes(c.firstChild.value); };
  // Le champ change avec l'objet : litres pour un sac, pointure pour des chaussures. Pas de clavier à chiffres quand un signe moins peut servir.
  const boiteTaille = champ('taille', '', taille), laTaille = () => { const m = mesureDe(type ? type.value : dep.type); boiteTaille.firstChild.textContent = `${m.titre} (facultatif)`; taille.placeholder = m.ex; taille.inputMode = m.ecrit && m.min >= 0 ? 'decimal' : 'text'; }; laTaille();
  type?.addEventListener('change', () => { taille.value = ''; laTaille(); const t = TYPES[type.value]; if (t) cocher(usagesDe(type.value, t.pour.includes(choisie()) ? choisie() : t.pour[0])); });
  feuille(type ? 'Ajouter un objet' : nomType(dep.type, dep.usages[0]), 'Enregistrer', () => {
    const t = type ? type.value : dep.type, g = poids.value.trim(), usages = cases.map(c => c.firstChild).filter(c => c.checked).map(c => c.value); if (!t) { type.focus(); throw new Error('Choisis d’abord de quel objet il s’agit.'); } if (t === 'autre' && !nom.value.trim()) { nom.focus(); throw new Error('Écris le nom de l’objet.'); }
    const m = mesureDe(t), dim = lireTaille(t, taille.value); if (dim === undefined) { taille.focus(); throw new Error(`${m.titre} : écris un nombre entre ${m.min.toLocaleString('fr-FR')} et ${m.max.toLocaleString('fr-FR')}.`); }
    if (g && (!/^\d+$/.test(g) || +g < 1 || +g > POIDS_MAX)) { poids.focus(); throw new Error('Le poids s’écrit en grammes, en chiffres seulement.'); } if (!usages.length) throw new Error('Choisis au moins une activité.');
    if (!poserObjet({ ...dep, type: t, marque: marque.value, nom: nom.value, taille: dim, g: g ? +g : null, usages })) throw new Error(PLEIN); suite(); dire('Matériel enregistré');
  }, type ? champ('type', 'Quel objet ?', type) : null, champ('marque', 'Marque (facultatif)', marque), champ('nom', type || dep.type === 'autre' ? 'Modèle ou nom' : 'Modèle (facultatif)', nom), boiteTaille, champ('poids', 'Son poids en grammes (facultatif)', poids), el('p', { class: 'note' }, 'Avec le vrai poids, l’app calcule mieux celui de ton sac.'),
  el('fieldset', { class: 'champ' }, el('legend', {}, 'Tu t’en sers pour'), el('div', { class: 'puces choix' }, cases)),
  neuf ? null : el('button', { type: 'button', class: 'second', id: 'retirer-objet', onclick: () => { retirerObjet(dep.id); $('materiel').close(); suite(); dire(`Retiré : ${nomComplet(dep)}`, 'Annuler', () => { poserObjet(dep); suite(); }); } }, 'Je ne l’ai plus'));
}
export function listerMateriel() {
  accorder();
  const k = choisie(), l = lireMateriel(), foyer = document.activeElement?.dataset?.activite, types = Object.entries(TYPES).filter(([, t]) => t.pour.includes(k)), miens = type => l.filter(o => o.type === type && o.usages.includes(k)), n = types.filter(([t]) => miens(t).length).length, autres = l.filter(o => (o.type === 'autre' || !TYPES[o.type].pour.includes(k)) && o.usages.includes(k));
  const details = o => [modele(o) && o.type !== 'autre' && nomType(o.type, k), direTaille(o), o.g && direPoids(o.g)].filter(Boolean).join(', ') || 'Préciser le modèle';
  // `encore` : après le dernier modèle d'un type, de quoi en noter un deuxième.
  const mien = (o, encore) => el('li', { class: 'eu' }, el('button', { type: 'button', 'data-objet': o.id, 'aria-label': `Modifier : ${nomComplet(o)}`, onclick: () => modifier(o, listerMateriel) }, dessin(o.type), el('i', {}, picto('garde', 20)), el('span', {}, el('strong', {}, modele(o) || nomType(o.type, k)), el('small', {}, details(o)))),
    encore ? el('button', { type: 'button', class: 'encore', 'data-encore': o.type, 'aria-label': `Ajouter un autre modèle : ${nomType(o.type, k)}`, onclick: () => modifier(null, listerMateriel, o.type) }, 'Ajouter un autre') : null);
  const absent = t => el('li', {}, dessin(t), el('span', {}, nomType(t, k)), el('button', { type: 'button', class: 'second', 'data-type': t, 'aria-label': `J’ai : ${nomType(t, k)}`, onclick: () => jeLAi(t, k, listerMateriel) }, 'J’ai'));
  $('vue-materiel').replaceChildren(...liens.haut(), el('header', { class: 'titre' }, el('h1', {}, 'Mon matériel'), el('p', { class: 'note' }, 'Note ce que tu as une seule fois, avec tes modèles si tu veux. Le sac de tes séjours te les propose et te dit ce qu’il te manque.')),
    el('div', { class: 'puces tris', role: 'group', 'aria-label': 'Activité' }, Object.entries(ACTIVITES).map(([q, a]) => el('button', { type: 'button', 'data-activite': q, 'aria-pressed': String(q === k), onclick: () => { ecrire(localStorage, VU, q); listerMateriel(); } }, a.nom))),
    el('section', { class: 'bilan-materiel' }, el('p', { role: 'status' }, el('strong', {}, `${n} sur ${types.length}`), ` notés pour : ${ACTIVITES[k].long.toLowerCase()}`), el('div', { class: 'jauge', 'aria-hidden': 'true' }, el('i', { style: `width:${n / types.length * 100}%` })), el('p', { class: 'note' }, 'Tout n’est pas utile à chaque sortie : le sac de chaque séjour fait le tri.')),
    ...RUBRIQUES.map(r => [r, types.filter(([, t]) => t.cat === r)]).filter(([, x]) => x.length).map(([r, x]) => el('section', { class: 'mon-materiel' }, el('h2', {}, r), el('ul', {}, x.flatMap(([t]) => { const m = miens(t); return m.length ? m.map((o, i) => mien(o, i === m.length - 1)) : [absent(t)]; })))),
    ...(autres.length ? [el('section', { class: 'mon-materiel' }, el('h2', {}, 'En plus'), el('ul', {}, autres.map(o => mien(o))))] : []),
    ...[blocPret()].filter(Boolean),
    el('button', { type: 'button', class: 'second', id: 'ajouter-materiel', onclick: () => modifier(null, listerMateriel) }, 'Ajouter un autre objet'),
    el('p', { class: 'note' }, (pretVisible ? 'Cette liste reste sur ton téléphone, sauf le type des objets que tu choisis de prêter. Dans un groupe, les autres voient seulement ce qui se partage : tente, réchaud, pharmacie…' : 'Cette liste reste sur ton téléphone. Dans un groupe, les autres voient seulement ce qui se partage : tente, réchaud, pharmacie…')));
  if (foyer) $('vue-materiel').querySelector(`[data-activite=${foyer}]`)?.focus({ preventScroll: true });
}
export const allerMateriel = activite => { if (activite) ecrire(localStorage, VU, activite); liens.page(); };
export const brancherMateriel = x => { liens = x; };
