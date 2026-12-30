// Envoyer un itinéraire à un pseudo, et recevoir ceux des autres : j'accepte, je refuse ou je bloque. Rien n'entre dans mes séjours sans mon accord.
import { cadre, formulaire, monProfil, ouvrirCompte, quiSuisJe } from './compte-vue.js';
import { enEnvoi, enSejour, sansFiche } from './envoi.js';
import { estInvite, pseudoGarde } from './mien.js';
import { dispo, enClair, serveur } from './nuage.js';
import { lirePseudo } from './pseudo.js';
import { $, dire, el, km, nb } from './ui.js';
const clair = t => Object.assign(new Error(t), { clair: true }), arobase = p => el('strong', { class: 'arobase', translate: 'no' }, `@${p}`);
let recus = [], quand = 0, enRoute = null, liens = {}, vus = new Set();
// ---- Envoyer ----
export function proposerEnvoi(s, i) {
  const suite = () => proposerEnvoi(s, i); if (!quiSuisJe() || !monProfil()) return ouvrirCompte(suite, 'Pour envoyer un itinéraire à un pseudo, il faut un compte.');
  const d = $('envoi'), t = s.props[i], montrer = (...x) => { cadre(d, 'Envoyer à un pseudo', ...x); if (!d.open) d.showModal(); };
  if (estInvite() || !pseudoGarde()) return montrer(el('p', {}, estInvite() ? 'En invité, tu n’as pas de pseudo. Crée ton compte : tu gardes tes séjours et tes groupes.' : 'Choisis d’abord ton pseudo : la personne verra qui lui écrit.'), el('button', { type: 'button', class: 'principal', id: 'envoi-compte', onclick: () => { d.close(); ouvrirCompte(); } }, 'Ouvrir mon compte'));
  montrer(el('p', {}, el('strong', {}, t.nom)), s.traceur ? el('p', { class: 'avis' }, 'Tu as tracé ce parcours toi-même : son départ sera visible. Ne l’envoie pas s’il part de chez toi.') : null,
    formulaire([el('div', { class: 'champ' }, el('label', { for: 'envoi-pseudo' }, 'À quel pseudo ?'), el('input', { id: 'envoi-pseudo', name: 'pseudo', type: 'text', autocomplete: 'off', autocapitalize: 'none', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'send', placeholder: '@pseudo' }), el('small', {}, 'Le pseudo exact, demandé à la personne. L’app ne montre pas la liste des pseudos.'))], 'Envoyer', async f => {
      const x = lirePseudo(f.elements.pseudo.value); if (!f.elements.pseudo.value.trim()) throw clair('Écris le pseudo de la personne.'); if (x.souci) throw clair(x.souci); await (await serveur()).envois.envoyer(x.pseudo, sansFiche(enEnvoi(s, i)));
      montrer(el('p', { role: 'status' }, 'C’est envoyé à ', arobase(x.pseudo), '.'), el('p', {}, 'La personne choisira de l’accepter ou non, la prochaine fois qu’elle ouvre l’app. Sans réponse, l’envoi s’efface au bout de 30 jours.'), el('button', { type: 'button', class: 'principal', onclick: () => d.close() }, 'Fermer'));
    }), el('p', { class: 'note' }, 'La personne verra ton pseudo et cet itinéraire. Ta ville de départ, ta date, ton budget et tes notes ne partent pas.'));
}
// ---- Recevoir ----
// Relevé à l'ouverture de l'app, et quand on regarde ses séjours, au plus une fois par minute.
export function relever(force = false) {
  if (!dispo || estInvite() || !pseudoGarde() || (!force && Date.now() - quand < 6e4)) return Promise.resolve(); if (enRoute) return enRoute;
  return enRoute = serveur().then(s => s.envois.recus()).then(l => { recus = l; quand = Date.now(); const neufs = l.filter(x => !vus.has(`${x.par}${x.quand}`)); for (const x of l) vus.add(`${x.par}${x.quand}`); dessiner(); if (neufs.length && !boites().length) dire(l.length > 1 ? `${l.length} itinéraires t’attendent` : `@${l[0].de} t’envoie un itinéraire`, 'Voir', () => liens.page()); }).catch(() => {}).finally(() => { enRoute = null; });
}
const boites = () => [...document.querySelectorAll('.recus')].filter(x => x.isConnected && x.checkVisibility?.() !== false && !x.closest('[hidden]'));
const oublier = par => { recus = recus.filter(x => x.par !== par); dessiner(); }, dessiner = () => { for (const b of document.querySelectorAll('.recus')) remplir(b); };
function carte(x) {
  const souci = el('p', { class: 'alerte', role: 'alert', hidden: true }), faire = f => async ev => { const l = [...li.querySelectorAll('button')]; l.forEach(b => { b.disabled = true; }); souci.hidden = true; try { await f(await serveur()); } catch (e) { souci.textContent = enClair(e); souci.hidden = false; } l.forEach(b => { b.disabled = false; }); };
  const accepter = faire(async s => { const neuf = enSejour(await s.envois.ouvrir(x.par)); if (!neuf) throw clair('Cet itinéraire est illisible. Tu peux le refuser.'); await liens.sauver(neuf); await s.envois.effacer(x.par).catch(() => {}); oublier(x.par); await liens.ouvrir(neuf.id, 0); dire('Itinéraire ajouté à tes séjours'); });
  const r = x.resume, li = el('li', { class: 'recu' }, el('p', {}, arobase(x.de), ' t’envoie un itinéraire'), r ? el('p', { class: 'recu-nom' }, el('strong', {}, r.nom), el('small', {}, `${r.jours} jour${r.jours > 1 ? 's' : ''}, ${km(r.km)} km, ${nb(r.dplus)} m de montée`)) : el('p', { class: 'note' }, 'Il ne s’ouvre pas sur ce téléphone. Ouvre-le sur l’autre, ou refuse-le et demande un nouvel envoi.'), souci,
    el('div', { class: 'rang' }, r ? el('button', { type: 'button', class: 'principal', onclick: accepter }, 'Accepter') : null, el('button', { type: 'button', class: 'second', onclick: faire(async s => { await s.envois.effacer(x.par); oublier(x.par); dire('Envoi refusé'); }) }, 'Refuser')),
    el('details', { class: 'plus' }, el('summary', {}, 'Bloquer cette personne'), el('p', {}, 'Elle ne pourra plus rien t’envoyer, même en changeant de pseudo. Elle n’en sera pas prévenue.'), el('button', { type: 'button', class: 'danger', onclick: faire(async s => { await s.envois.bloquer(x.par, x.de); oublier(x.par); dire(`@${x.de} est bloqué`); }) }, 'Bloquer')));
  return li;
}
function remplir(b) { b.hidden = !recus.length; b.replaceChildren(...(recus.length ? [el('h2', {}, 'Reçus'), el('ul', {}, recus.map(carte))] : [])); }
// Le bloc posé en haut de « Mes séjours ».
export function blocRecus() { const b = el('section', { class: 'recus' }); remplir(b); relever(); return b; }
// ---- Les personnes bloquées, dans « Mon compte » ----
export function lesBloques() {
  const l = el('div', {}, el('p', { role: 'status' }, 'Un instant…')), d = el('details', { class: 'plus', id: 'bloques' }, el('summary', {}, 'Personnes bloquées'), l);
  const lire = async () => { try { const x = await (await serveur()).envois.bloques(); l.replaceChildren(x.length ? el('ul', { class: 'bloques' }, x.map(y => el('li', {}, arobase(y.de), el('button', { type: 'button', class: 'lien', 'aria-label': `Débloquer @${y.de}`, onclick: async ev => { ev.currentTarget.disabled = true; try { await (await serveur()).envois.debloquer(y.par); await lire(); } catch (e) { l.append(el('p', { class: 'alerte', role: 'alert' }, enClair(e))); } } }, 'Débloquer')))) : el('p', { class: 'note' }, 'Tu n’as bloqué personne.')); } catch (e) { l.replaceChildren(el('p', { class: 'alerte' }, enClair(e))); } };
  d.addEventListener('toggle', () => { if (d.open) lire(); }); return d;
}
export function brancherEnvoi(x) { liens = x; $('envoi').addEventListener('click', ev => { if (ev.target === $('envoi')) $('envoi').close(); }); }
