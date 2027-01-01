// Le défi, côté gestes : le lancer, le montrer, voir celui de ses amis, s'encourager. Le serveur n'est lu qu'en ouvrant la page, et n'est écrit que si un jour ou un nombre a changé.
import { seance } from './activite.js';
import { mesAmis } from './amis-vue.js';
import { profilPublic } from './amis.js';
import { cadre } from './compte-vue.js';
import { annee, aujourdhui, bilan, compte, lireDefi, noterDefi } from './defi.js';
import { carteDefi, demanderSeance, imageDefi, montrerDefi, motDuJour } from './defi-vue.js';
import { telecharger } from './export.js';
import { dit } from './langue.js';
import { TYPES } from './libre.js';
import { estInvite, pseudoGarde } from './mien.js';
import { natif, partagerFichier } from './natif.js';
import { NOM } from './nom.js';
import { dispo, enClair, serveur } from './nuage.js';
import { ouvrirProfil } from './public-vue.js';
import { $, dire, ecrire, el, lireStock } from './ui.js';
const ENVOYE = 'pm-defi-envoye', BRAVOS = 'pm-bravos', FRAIS = 10 * 6e4; let liens = {}, amis = null, bravos = [], souci = '', quand = 0, tour = 0, qui = null;
export const brancherDefi = l => { liens = l; };
const pret = () => dispo && !estInvite() && !!pseudoGarde(), resume = async () => annee(await liens.activites());
const lireBravos = () => { try { return JSON.parse(lireStock(localStorage, BRAVOS)) || {}; } catch { return {}; } };

// ---- Ce qui part sur le profil ----
// La signature porte le pseudo : un autre compte sur ce téléphone renvoie tout.
const signer = r => `${pseudoGarde()}|${r.an}|${r.total}|${r.jours}`; let envoi = Promise.resolve();
export function synchroniser(l) {
  const e = lireDefi(); if (!e.depuis || !e.montre || !pret()) return envoi; const r = annee(l), s = signer(r); if (lireStock(localStorage, ENVOYE) === s) return envoi;
  return envoi = envoi.then(async () => { if (lireStock(localStorage, ENVOYE) === s || !lireDefi().montre) return; await (await serveur()).defi.montrer(r); ecrire(localStorage, ENVOYE, s); }).catch(() => { /* sans réseau : à la prochaine ouverture */ });
}
async function cacher() { await envoi; await (await serveur()).defi.cacher(); ecrire(localStorage, ENVOYE, null); }

// ---- Lancer, arrêter ----
function lancer() {
  const partir = montre => { noterDefi({ depuis: aujourdhui(), montre }); $('amis').close(); dire('Défi lancé'); liens.compter(); liens.page(); }; if (!pret()) return partir(false);
  const d = $('amis'); cadre(d, 'Le montrer à tes amis ?', el('p', {}, 'On tient mieux à plusieurs. Ils verront tes jours, leur nombre et tes types d’activité. Jamais un lieu, un tracé ni une heure.'), el('p', { class: 'note' }, profilPublic() ? 'Ton profil est public : toute personne qui a un compte pourra le voir.' : 'Ton profil est privé : seuls tes amis et les abonnés que tu as acceptés le verront.'),
    el('button', { type: 'button', class: 'principal', id: 'defi-montre', onclick: () => partir(true) }, 'Oui, sur mon profil'), el('button', { type: 'button', class: 'second', id: 'defi-secret', onclick: () => partir(false) }, 'Non, pour moi seul')); if (!d.open) d.showModal();
}
async function arreter() { const e = lireDefi(); try { if (e.montre && pret()) await cacher(); } catch (x) { return dire(enClair(x)); } noterDefi({ depuis: null, montre: false }); dire('Défi arrêté. Tes activités et tes timbres restent.'); liens.sortir(); }
async function montrerOuNon(ev) { const c = ev.target, oui = c.checked; c.disabled = true; try { noterDefi({ montre: oui }); let parti = true; if (oui) { const l = await liens.activites(); await synchroniser(l); parti = lireStock(localStorage, ENVOYE) === signer(annee(l)); } else await cacher(); dire(!oui ? 'Ton défi n’est plus visible' : parti ? 'Ton défi est sur ton profil' : 'Pas encore envoyé. Ton défi s’affichera dès qu’il y aura du réseau.'); } catch (e) { noterDefi({ montre: !oui }); c.checked = !oui; dire(enClair(e)); } c.disabled = false; }

// ---- La page ----
export const carte = async l => carteDefi(annee(l), { ouvrir: liens.page, lancer });
export async function listerDefi() {
  const n = ++tour, r = await resume(); if (n !== tour) return; if (qui !== pseudoGarde()) { amis = null; bravos = []; qui = pseudoGarde(); } const dessiner = () => { if (n === tour && document.body.dataset.vue === 'defi') montrerDefi(r, options); };
  const options = { get amis() { return pret() ? amis : []; }, get bravos() { return bravos; }, get souci() { return souci; }, moi: pseudoGarde(), peutMontrer: pret(), profil: ouvrirProfil, bravo, versAmis: liens.amis, demarrer: liens.demarrer, deja: () => demanderSeance(ajouterSeance), montrer: montrerOuNon, arreter, partager: () => partager(r) }; dessiner();
  if (!pret() || (amis && Date.now() - quand < FRAIS)) return;
  try { const S = await serveur(), l = (await mesAmis()).slice(0, 30), envoyes = lireBravos(), [d, b] = await Promise.all([Promise.all(l.map(x => S.defi.de(x.uid).catch(() => null))), S.defi.bravos().catch(() => [])]); bravos = b.map(k => l.find(x => x.b === k)?.de).filter(Boolean); amis = l.map((x, i) => ({ ...x, r: d[i] && bilan(d[i]), envoye: envoyes[x.b] === aujourdhui() })); souci = ''; quand = Date.now(); } catch (e) { souci = amis ? '' : enClair(e); }
  dessiner();
}
async function bravo(x) { try { await (await serveur()).defi.bravo(x.b); x.envoye = true; const j = aujourdhui(); ecrire(localStorage, BRAVOS, JSON.stringify({ ...Object.fromEntries(Object.entries(lireBravos()).filter(([, d]) => d === j)), [x.b]: j })); return true; } catch (e) { dire(enClair(e)); return false; } }
async function partager(r) { try { const b = await imageDefi(r, pret() ? pseudoGarde() : '', NOM, dit), nom = `defi_${r.an}_${r.n}.png`, f = new File([b], nom, { type: 'image/png' }); if (natif) await partagerFichier(nom, b, 'image/png'); else if (navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f] }); else await telecharger(nom, b, 'image/png'); } catch (e) { if (e.name === 'AbortError') return; console.error(e); dire('L’image n’a pas pu être partagée. Réessaie.'); } }

// ---- Une activité faite sans l'app, et le mot de la fin ----
async function ajouterSeance(type, duree, hier) {
  const d = new Date(); if (hier) { d.setDate(d.getDate() - 1); d.setHours(12, 0, 0, d.getMilliseconds()); } const minuit = new Date(d).setHours(0, 0, 0, 0), x = { ...seance(type, Math.max(minuit + d.getSeconds() * 1000 + d.getMilliseconds(), +d - duree * 1000), duree), dit: true };
  if (!await liens.garder(TYPES[type][0], x)) return dire('Pas encore enregistrée. Réessaie.'); await listerDefi(); dire('Activité ajoutée');
}
export function motDeFin(a, l) { if (!lireDefi().depuis || !compte(a.x)) return null; const jour = new Date(a.x.debut).toDateString(), r = annee(l); return motDuJour(r, l.filter(y => compte(y.x) && new Date(y.x.debut).toDateString() === jour).length === 1, liens.page); }
