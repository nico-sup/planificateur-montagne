// Choisir son pseudo : un seul champ, où l'on écrit un pseudo ou colle le lien de son profil Instagram. On sait tout de suite s'il est libre.
import { pseudoGarde } from './mien.js';
import { serveur } from './nuage.js';
import { idees, lirePseudo, MAX } from './pseudo.js';
import { NOM } from './nom.js';
import { el } from './ui.js';
const clair = t => Object.assign(new Error(t), { clair: true }), PRIS = p => `@${p} est déjà pris.`;
export function champPseudo(valeur = '') {
  const i = el('input', { name: 'pseudo', id: 'pseudo-champ', type: 'text', autocomplete: 'off', autocapitalize: 'none', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'next', 'aria-describedby': 'pseudo-dit', value: valeur || null });
  const dit = el('p', { class: 'dit-pseudo', id: 'pseudo-dit', role: 'status' }), autres = el('div', { class: 'puces idees-pseudo' }), su = new Map(); let tour = 0, attente = 0;
  const libre = async p => { if (p === pseudoGarde()) return true; if (!su.has(p)) su.set(p, await (await serveur()).compte.pseudoLibre(p)); return su.get(p); };
  const dire = (t, etat = '') => { dit.textContent = t; dit.dataset.etat = etat; i.setAttribute('aria-invalid', String(etat === 'non')); };
  const aide = () => dire(`Lettres, chiffres, point ou tiret bas, ${MAX} caractères au plus.`);
  async function proposer(p, n) { const l = (await Promise.all(idees(p).map(async x => (await libre(x).catch(() => false) ? x : null)))).filter(Boolean).slice(0, 3); if (n !== tour) return; autres.replaceChildren(...l.map(x => el('button', { type: 'button', class: 'second', translate: 'no', onclick: () => { i.value = x; voir(); } }, `@${x}`))); }
  // Le lien collé laisse la place à l'identifiant qu'on en a tiré : on voit ce qui sera gardé.
  async function voir() {
    const n = ++tour, x = lirePseudo(i.value); autres.replaceChildren(); if (!i.value.trim()) return aide(); if (x.insta && x.pseudo) i.value = x.pseudo; if (x.souci) return dire(x.souci, 'non'); dire(`@${x.pseudo} : je regarde s’il est libre…`);
    try { const oui = await libre(x.pseudo); if (n !== tour) return; dire(oui ? `@${x.pseudo} est libre.` : PRIS(x.pseudo), oui ? 'oui' : 'non'); if (!oui) await proposer(x.pseudo, n); } catch { if (n === tour) dire(`@${x.pseudo} : impossible de vérifier pour l’instant.`); }
  }
  i.addEventListener('input', () => { tour++; clearTimeout(attente); autres.replaceChildren(); const x = lirePseudo(i.value); if (x.insta) return voir(); if (!i.value.trim()) return aide(); dire(x.souci && x.pseudo.length > 2 ? x.souci : x.pseudo ? `@${x.pseudo}` : '', ''); attente = setTimeout(voir, 450); });
  if (valeur) voir(); else aide();
  const boite = el('div', { class: 'champ pseudo' }, el('label', { for: i.id }, 'Ton pseudo, ou le lien de ton profil Instagram'), i, dit, autres,
    el('details', { class: 'plus' }, el('summary', {}, 'Reprendre mon nom Instagram'), el('p', {}, 'Dans Instagram, ouvre ton profil, touche « Partager le profil », puis « Copier le lien ». Colle-le ici.'), el('p', { class: 'note' }, `${NOM} reprend seulement le nom écrit dans le lien, et ne garde pas le lien. L’app ne se connecte pas à Instagram et ne vérifie pas que ce compte est à toi.`)));
  // Ce qui part : un pseudo bien écrit, et libre pour autant qu'on le sache. Sans réponse du serveur, c'est la réservation qui tranchera.
  const lire = async () => { clearTimeout(attente); const x = lirePseudo(i.value); if (!i.value.trim()) throw clair('Choisis un pseudo pour continuer.'); if (x.souci) { voir(); throw clair(x.souci); } su.delete(x.pseudo); if (await libre(x.pseudo).catch(() => true)) return x.pseudo; voir(); throw clair(`${PRIS(x.pseudo)} Choisis-en un autre.`); };
  return { boite, lire };
}
