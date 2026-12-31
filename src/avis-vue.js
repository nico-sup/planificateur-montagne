// « Noter et partager » : des étoiles, des tags, quelques mots. Gardé sur le téléphone, et sur la carte seulement si la personne le demande.
import { cadre, formulaire, monProfil, ouvrirCompte, quiSuisJe } from './compte-vue.js';
import { estInvite, pseudoGarde } from './mien.js';
import { dispo, serveur } from './nuage.js';
import { enParcours, MOTIFS, NOM_MAX, noteValable, tagsPropres, TAGS, TEXTE_MAX } from './parcours.js';
import { $, dire, ecrire, el, lireStock } from './ui.js';
const clair = t => Object.assign(new Error(t), { clair: true }), RONDS = 'pm-ronds', ronds = () => { try { return JSON.parse(lireStock(localStorage, RONDS)) || []; } catch { return []; } };
const dessin = (n, moyenne) => el('span', { class: 'dessin-etoiles dessin', 'aria-hidden': 'true', style: `--n:${Math.max(0, Math.min(5, moyenne ?? n))}` }, '★★★★★');
export const etoiles = (moyenne, nb = null) => el('span', { class: 'etoiles', role: 'img', 'aria-label': nb == null ? `${moyenne} étoiles sur 5` : `${moyenne.toFixed(1).replace('.', ',')} étoiles sur 5, ${nb} avis` }, dessin(0, moyenne), nb == null ? null : el('small', { 'aria-hidden': 'true' }, `${moyenne.toFixed(1).replace('.', ',')} (${nb})`));
export const choixEtoiles = (note, change = null) => el('fieldset', { class: 'choix-etoiles' }, el('legend', {}, 'Ta note'), el('div', {}, [1, 2, 3, 4, 5].map(n => el('label', {}, el('input', { type: 'radio', name: 'note', value: n, checked: n === note, 'aria-label': `${n} sur 5`, onchange: () => change?.(n) }), el('span', { 'aria-hidden': 'true' })))));
export const avecCompte = suite => { if (!quiSuisJe() || !monProfil() || estInvite() || !pseudoGarde()) { ouvrirCompte(suite, 'Pour partager ou noter sur la carte, il faut un compte et un pseudo.'); return false; } return true; };
// Le bouton de la fiche et de l'activité.
export const boutonAvis = (avis, onclick, id = 'noter-partager') => el('button', { type: 'button', class: 'second', id, onclick }, avis ? etoiles(avis.note) : null, el('span', {}, avis ? 'Modifier mon avis' : 'Noter et partager'));
// Juste après « J’ai fini », quand il y a une trace. Toucher une étoile ouvre l'avis avec cette note.
export const proposerAvis = (noter, passer) => el('section', { class: 'carton', id: 'proposer-avis' }, el('h2', {}, 'C’était comment ?'), choixEtoiles(null, noter), el('p', { class: 'note' }, 'Note ta sortie. Tu peux ensuite la partager sur la carte, si tu veux.'), el('div', { class: 'rang' }, el('button', { type: 'button', class: 'principal', id: 'noter-activite', onclick: () => noter(0) }, 'Noter et partager'), el('button', { type: 'button', class: 'second', id: 'passer-avis', onclick: passer }, 'Passer')));
// `x` : { nom, activite, jours, dplus, lignes }. `garder(avis)` écrit sur le téléphone.
export async function ouvrirAvis(x, avis, garder) {
  const d = $('avis'), fermer = () => d.close(), a = avis || {}; let etat = null; if (a.parcours && dispo) etat = await serveur().then(s => s.parcours.etat(a.parcours)).catch(() => 'inconnu');
  const la = etat === 'la', perdu = etat && !la && etat !== 'inconnu', motif = MOTIFS.find(([k]) => k === etat)?.[1], coche = el('input', { type: 'checkbox', name: 'public', checked: la || etat === 'inconnu', disabled: etat === 'inconnu' });
  const f = formulaire([choixEtoiles(a.note), el('fieldset', {}, el('legend', {}, 'Tags ', el('small', {}, 'facultatif')), el('div', { class: 'puces choix' }, TAGS.map(([k, t]) => el('label', {}, el('input', { type: 'checkbox', name: 'tag', value: k, checked: (a.tags || []).includes(k) }), el('span', {}, t))))),
    el('div', { class: 'champ' }, el('label', { for: 'avis-texte' }, 'Description du parcours ', el('small', {}, 'facultatif')), el('textarea', { id: 'avis-texte', name: 'texte', rows: 3, maxlength: TEXTE_MAX, placeholder: 'Le terrain, les beaux passages, ce qu’il faut savoir' }, a.texte || '')),
    dispo ? el('label', { class: 'interrupteur-avis' }, coche, el('span', {}, el('strong', {}, 'Partager sur la carte'), el('small', {}, 'Tous les utilisateurs verront ton pseudo, ta note, ta description et le tracé.'))) : null,
    dispo ? el('div', { class: 'pile si-public' }, el('div', { class: 'champ' }, el('label', { for: 'avis-nom' }, 'Nom affiché'), el('input', { id: 'avis-nom', name: 'nom', maxlength: NOM_MAX, value: a.nom || x.nom, autocomplete: 'off' })), el('p', { class: 'note' }, 'Le tracé est coupé à quelques centaines de mètres du départ et de l’arrivée. Ta date, ton prénom et ta ville ne partent pas. Vérifie que le nom et la description ne disent pas où tu habites.')) : null], 'Enregistrer', async f => {
    const e = f.elements, neuf = { note: +(new FormData(f).get('note') || 0), tags: tagsPropres(new FormData(f).getAll('tag')), texte: e.texte.value.trim().slice(0, TEXTE_MAX), parcours: perdu ? null : a.parcours || null }; if (!noteValable(neuf.note)) throw clair('Choisis de 1 à 5 étoiles.');
    if (dispo) neuf.nom = e.nom.value.trim(); const veut = dispo && etat !== 'inconnu' && coche.checked; let dit = 'Avis enregistré sur ce téléphone';
    if (veut) {
      const l = ronds(), r = enParcours({ ...x, nom: neuf.nom }, neuf, l); if (r.souci) throw clair(r.souci); if (!avecCompte(() => ouvrirAvis(x, { ...neuf }, garder))) { await garder(neuf); return fermer(); } const s = (await serveur()).parcours;
      if (la) { await s.modifier(a.parcours, r.parcours); if (neuf.note !== a.note) await s.noter(a.parcours, neuf.note); dit = 'Itinéraire mis à jour sur la carte'; } else { ecrire(localStorage, RONDS, JSON.stringify(l.slice(-100))); neuf.parcours = await s.publier(r.parcours, neuf.note); dit = 'Itinéraire partagé sur la carte'; }
    } else if (la) { await (await serveur()).parcours.retirer(a.parcours); neuf.parcours = null; dit = 'Itinéraire retiré de la carte'; }
    await garder(neuf); fermer(); dire(dit);
  });
  cadre(d, 'Noter et partager', el('p', {}, el('strong', {}, x.nom)), perdu ? el('p', { class: 'avis' }, motif ? `Cet itinéraire a été retiré de la carte par la modération. Raison : ${motif}.` : 'Cet itinéraire n’est plus sur la carte.') : null, etat === 'inconnu' ? el('p', { class: 'note' }, 'Pas de réponse du serveur : le partage ne peut pas changer pour l’instant.') : null, f); if (!d.open) d.showModal();
}
export const brancherAvis = () => $('avis').addEventListener('click', ev => { if (ev.target === $('avis')) $('avis').close(); });
