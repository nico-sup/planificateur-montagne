// « Mes goûts » : trois listes à cocher, depuis le profil ou le choix du défi. Sur le profil si l'on a un pseudo, sinon seulement ici.
import { cadre, quiSuisJe } from './compte-vue.js';
import { profilPublic } from './amis.js';
import { GOUTS, lireGouts, LOISIRS, noterGouts } from './gouts.js';
import { estInvite, pseudoGarde } from './mien.js';
import { dispo, serveur } from './nuage.js';
import { nomGout, nomPratique, PRATIQUES } from './public.js';
import { $, dire, el } from './ui.js';
const pret = () => dispo && !estInvite() && !!pseudoGarde() && !!quiSuisJe();
// Ce que le profil garde déjà (choisi dans une version d'avant, ou sur un autre téléphone). Une modification pas encore partie passe devant.
async function relire() {
  const ici = lireGouts(); if (!pret() || ici?.attend) return ici || { activites: [], gouts: [] };
  const la = await Promise.race([serveur().then(s => s.compte.publicDe(quiSuisJe().uid)), new Promise(ok => setTimeout(ok, 4000))]).catch(() => undefined);
  if (la === undefined || la?.prive) { if (ici) return ici; throw new Error(); } const x = la || { activites: [], gouts: [] }; noterGouts(x); return x;
}
let envoi = Promise.resolve();
export const envoyerGouts = () => (envoi = envoi.then(async () => { const x = lireGouts(); if (!x?.attend || !pret()) return; await (await serveur()).compte.montrer(x); const y = lireGouts(); if (JSON.stringify(x) === JSON.stringify(y)) noterGouts({ ...x, attend: false }); }).catch(() => { /* sans réseau : plus tard */ }));
export const puces = (x, max = Infinity) => { const l = [...x.activites.map(nomPratique), ...x.gouts.map(nomGout)], plus = l.length - max; return l.length ? el('ul', { class: 'pratiques', 'aria-label': 'Ce que j’aime' }, (plus > 0 ? l.slice(0, max) : l).map(t => el('li', {}, t)), plus > 0 ? el('li', {}, `+ ${plus}`) : null) : null; };
export async function ouvrirGouts(ensuite = () => {}) {
  const d = $('amis'); cadre(d, 'Mes goûts', el('p', { role: 'status' }, 'Un instant…')); if (!d.open) d.showModal(); let x; try { x = await relire(); } catch { return cadre(d, 'Mes goûts', el('p', { class: 'alerte' }, 'Pas de réponse du serveur. Réessaie plus tard : tes choix déjà faits ne sont pas perdus.')); } if (!d.open) return;
  const groupe = (id, titre, l, deja) => el('fieldset', {}, el('legend', {}, titre), el('div', { class: 'puces choix', id }, l.map(([k, t]) => el('label', {}, el('input', { type: 'checkbox', value: k, checked: deja.includes(k) }), el('span', {}, t))))), lire = ids => ids.flatMap(i => [...document.querySelectorAll(`#${i} input:checked`)].map(c => c.value));
  cadre(d, 'Mes goûts', el('p', {}, 'Coche ce qui te ressemble. Tout est facultatif.'), groupe('mes-pratiques', 'Mes activités', PRATIQUES, x.activites), groupe('mes-envies', 'Dehors, j’aime', GOUTS, x.gouts), groupe('mes-loisirs', 'Mes loisirs', LOISIRS, x.gouts),
    el('p', { class: 'note' }, !pret() ? 'Gardé pour toi, pour te proposer des défis.' : profilPublic() ? 'Visible sur ton profil par toute personne qui a un compte.' : 'Visible sur ton profil par tes amis et les abonnés que tu as acceptés.'),
    el('button', { type: 'button', class: 'principal', id: 'garder-gouts', onclick: async ev => { ev.currentTarget.disabled = true; noterGouts({ activites: lire(['mes-pratiques']), gouts: lire(['mes-envies', 'mes-loisirs']), attend: pret() }); await Promise.race([envoyerGouts(), new Promise(ok => setTimeout(ok, 4000))]); document.dispatchEvent(new Event('portrait')); d.close(); dire(lireGouts().attend ? 'Enregistré ici. Ton profil suivra dès qu’il y aura du réseau.' : 'Tes goûts sont enregistrés'); ensuite(); } }, 'Enregistrer'));
}
