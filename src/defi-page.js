// Le défi, côté gestes : le lancer, le montrer, voir celui de ses amis, s'encourager. Le serveur n'est lu qu'en ouvrant la page, et n'est écrit que si un jour ou un nombre a changé.
import { seance } from './activite.js';
import { mesAmis } from './amis-vue.js';
import { profilPublic } from './amis.js';
import { avecDefi, butConseille, mesure, proposer, regler } from './choix-defi.js';
import { montrerCreation } from './defi-creer.js';
import { lirePerso } from './defi-perso.js';
import { monProfil } from './compte-vue.js';
import { blocCommuns, brancherCommuns, envoyerParts, perimerCommuns, relireCommuns } from './communs-vue.js';
import { annee, aujourdhui, bilan, compte, ecrireTypes, lireDefi, noterDefi } from './defi.js';
import { carteDefi, demanderSeance, imageDefi, montrerChoix, montrerDefi, montrerReglage, motDuJour } from './defi-vue.js';
import { telecharger } from './export.js';
import { dit } from './langue.js';
import { lireGouts } from './gouts.js';
import { envoyerGouts, ouvrirGouts } from './gouts-vue.js';
import { TYPES } from './libre.js';
import { estInvite, pseudoGarde } from './mien.js';
import { natif, partagerFichier } from './natif.js';
import { NOM } from './nom.js';
import { dispo, enClair, serveur } from './nuage.js';
import { ouvrirProfil } from './public-vue.js';
import { ouvrirNotifications, rappelsPossibles, tenirRappels } from './rappels-vue.js';
import { $, dire, ecrire, el, lireStock } from './ui.js';
const ENVOYE = 'pm-defi-envoye', BRAVOS = 'pm-bravos', FRAIS = 10 * 6e4; let liens = {}, amis = null, bravos = [], souci = '', quand = 0, tour = 0, qui = null, vu = 0;
// Redessine là où l'on est : la page du défi, ou le profil.
const redessiner = () => { const v = document.body.dataset.vue; if (v === 'defi') listerDefi(); else if (v === 'activites') liens.sortir(); };
export const brancherDefi = l => { liens = l; brancherCommuns({ activites: l.activites, amis: l.amis, voir: l.sortir, redessiner }); };
export const perimerDefi = () => { quand = 0; perimerCommuns(); };
const pret = () => dispo && !estInvite() && !!pseudoGarde(), mienne = l => avecDefi(annee(l)), tous = l => { const r = annee(l), d = lireDefi(); return [d, ...(d.autres || [])].map(x => avecDefi(r, x)); };
// Le défi n° i : le premier est celui que les amis voient, les suivants restent pour soi.
const noterAu = (i, x) => { if (!i) return noterDefi(x); const autres = [...lireDefi().autres || []]; autres[i - 1] = x; noterDefi({ autres }); };
const lireBravos = () => { try { return JSON.parse(lireStock(localStorage, BRAVOS)) || {}; } catch { return {}; } };

// ---- Ce qui part sur le profil ----
// La signature porte le pseudo : un autre compte sur ce téléphone renvoie tout.
const signer = r => `${pseudoGarde()}|${r.an}|${ecrireTypes(r.types)}|${r.jours}|${r.choix}|${r.but}${lirePerso(r.choix) ? `|${r.v}|${r.debut}` : ''}`; let envoi = Promise.resolve();
export function synchroniser(l) {
  if (lireGouts()?.attend) envoyerGouts(); envoyerParts(l);
  const e = lireDefi(); if (!e.depuis || !e.montre || !pret()) return envoi; const r = mienne(l), s = signer(r); if (lireStock(localStorage, ENVOYE) === s) return envoi;
  return envoi = envoi.then(async () => { if (lireStock(localStorage, ENVOYE) === s || !lireDefi().montre) return; await (await serveur()).defi.montrer(r); ecrire(localStorage, ENVOYE, s); }).catch(() => { /* sans réseau : à la prochaine ouverture */ });
}
async function cacher() { await envoi; await (await serveur()).defi.cacher(); ecrire(localStorage, ENVOYE, null); }

// ---- Choisir, lancer, arrêter ----
// D'abord la liste, puis l'objectif. Changer de défi garde tout : seul le compteur change.
async function choisir(i = 0) {
  const l = await liens.activites(), r = tous(l)[i] || { ...annee(l), choix: null }, e = lireDefi(), g = lireGouts(), sport = monProfil()?.sport || '';
  montrerChoix(proposer(g || {}, sport, r.types), { an: r.an, rempli: !!(g?.activites.length || g?.gouts.length), actuel: e.depuis ? r.choix : null, gouts: () => ouvrirGouts(() => choisir(i)), but: c => butConseille(r, c, sport), prendre: c => preparer(r, c, sport, i), creer: () => creer(r, sport, i) });
}
function preparer(r, choix, sport, i) { let x = { c: choix, but: lireDefi().depuis && r.choix === choix ? r.but : butConseille(r, choix, sport) }; montrerReglage({ lire: () => ({ ...x, v: mesure(r, x.c) }), pas: n => { x = regler(r, x.c, x.but, n, sport); }, retour: () => choisir(i), suite: boutons(r, sport, i, () => x) }); }
function creer(r, sport, i) { const p = lirePerso(r.choix); montrerCreation(p ? { ...p, but: r.but } : { u: 'fois', d: 'sem', l: [], but: null }, { retour: () => choisir(i), suite: lire => boutons(r, sport, i, lire) }); }
// Les boutons du bas, les mêmes pour un défi proposé ou créé. Le premier lancement demande si on le montre.
function boutons(r, sport, i, lire) {
  const e = lireDefi(), deja = !!e.depuis, partir = montre => { const x = lire(), d = { choix: x.c, but: x.but, an: r.an, sport }; noterAu(i, i ? d : { ...d, depuis: e.depuis || aujourdhui(), montre }); vu = i; $('amis').close(); dire(!deja ? 'Défi lancé' : r.choix ? 'Défi changé' : 'Défi ajouté'); liens.compter(); liens.page(); if (document.body.dataset.vue === 'defi') listerDefi(); };
  const un = (id, classe, texte, montre) => el('button', { type: 'button', class: classe, id, onclick: () => partir(montre) }, texte);
  return deja || !pret() ? [un('defi-oui', 'principal', deja ? 'Prendre ce défi' : 'Relever le défi', !!e.montre)] : [el('h3', {}, 'Le montrer à tes amis ?'), el('p', {}, 'On tient mieux à plusieurs. Ils verront ton premier défi, où tu en es, tes jours, leur nombre et tes types d’activité. Jamais un lieu, un tracé ni une heure.'), el('p', { class: 'note' }, profilPublic() ? 'Ton profil est public : toute personne qui a un compte pourra le voir.' : 'Ton profil est privé : seuls tes amis et les abonnés que tu as acceptés le verront.'), un('defi-montre', 'principal', 'Oui, sur mon profil', true), un('defi-secret', 'second', 'Non, pour moi seul', false)];
}
async function arreter() {
  const e = lireDefi(), autres = [...e.autres || []];
  if (autres.length) { if (vu) { autres.splice(vu - 1, 1); noterDefi({ autres }); } else { const p = autres.shift(); noterDefi({ ...p, autres }); } vu = 0; await liens.compter(); dire('Défi arrêté. Tes activités et tes timbres restent.'); return liens.sortir(); }
  try { if (e.montre && pret()) await cacher(); } catch (x) { return dire(enClair(x)); } noterDefi({ depuis: null, montre: false }); tenirRappels(); dire('Défi arrêté. Tes activités et tes timbres restent.'); liens.sortir();
}
async function montrerOuNon(ev) { const c = ev.target, oui = c.checked; c.disabled = true; try { noterDefi({ montre: oui }); let parti = true; if (oui) { const l = await liens.activites(); await synchroniser(l); parti = lireStock(localStorage, ENVOYE) === signer(mienne(l)); } else await cacher(); dire(!oui ? 'Ton défi n’est plus visible' : parti ? 'Ton défi est sur ton profil' : 'Pas encore envoyé. Ton défi s’affichera dès qu’il y aura du réseau.'); } catch (e) { noterDefi({ montre: !oui }); c.checked = !oui; dire(enClair(e)); } c.disabled = false; }

// ---- La page ----
// Les défis communs se relisent derrière : la page s'affiche tout de suite avec ce que le téléphone sait.
const relireDerriere = () => { const b = $('defis-communs')?.textContent; relireCommuns().then(() => liens.activites()).then(l => { const a = $('defis-communs'), n = blocCommuns(l); if (!a || !n || n.textContent === b) return; const pile = a.closest('.pile-defis'); a.replaceWith(n); if (pile && n.querySelector('.invite-defi')) pile.prepend(n); }, () => { /* sans réseau */ }); };
export const carte = async l => { const c = blocCommuns(l); if (c) setTimeout(relireDerriere); const mien = carteDefi(tous(l), { ouvrir: i => { vu = i; liens.page(); }, lancer: choisir }); return el('div', { class: 'pile-defis' }, c?.querySelector('.invite-defi') ? [c, mien] : [mien, c]); };
export async function listerDefi() {
  const n = ++tour, journal = await liens.activites(), l = tous(journal), r = l[vu] || l[vu = 0]; if (n !== tour) return; if (qui !== pseudoGarde()) { amis = null; bravos = []; qui = pseudoGarde(); } const dessiner = () => { if (n === tour && document.body.dataset.vue === 'defi') montrerDefi(r, options); };
  const options = { get communs() { return blocCommuns(journal); }, get amis() { return pret() ? amis : []; }, get bravos() { return bravos; }, get souci() { return souci; }, principal: l[0], moi: pseudoGarde(), peutMontrer: pret(), profil: ouvrirProfil, bravo, versAmis: liens.amis, demarrer: liens.demarrer, deja: () => demanderSeance(ajouterSeance), montrer: montrerOuNon, arreter, changer: () => choisir(vu), rappels: rappelsPossibles() ? ouvrirNotifications : null, partager: () => partager(r) }; dessiner(); if (pret()) relireDerriere();
  if (!pret()) return; const connus = (await mesAmis().catch(() => null))?.map(x => x.b).join(); // un ami tout juste accepté apparaît sans attendre
  if (amis && Date.now() - quand < FRAIS && (connus == null || connus === amis.map(x => x.b).join())) return;
  try { const S = await serveur(), l = (await mesAmis()).slice(0, 30), envoyes = lireBravos(), [d, b] = await Promise.all([Promise.all(l.map(x => S.defi.de(x.uid).catch(() => null))), S.defi.bravos().catch(() => [])]); bravos = b.map(k => l.find(x => x.b === k)?.de).filter(Boolean); amis = l.map((x, i) => ({ ...x, r: d[i] && avecDefi(bilan(d[i]), d[i]), envoye: envoyes[x.b] === aujourdhui() })); souci = ''; quand = Date.now(); } catch (e) { souci = amis ? '' : enClair(e); }
  dessiner();
}
async function bravo(x) { try { await (await serveur()).defi.bravo(x.b); x.envoye = true; const j = aujourdhui(); ecrire(localStorage, BRAVOS, JSON.stringify({ ...Object.fromEntries(Object.entries(lireBravos()).filter(([, d]) => d === j)), [x.b]: j })); return true; } catch (e) { dire(enClair(e)); return false; } }
async function partager(r) { try { const b = await imageDefi(r, pret() ? pseudoGarde() : '', NOM, dit), nom = `defi_${r.an}_${r.n}.png`, f = new File([b], nom, { type: 'image/png' }); if (natif) await partagerFichier(nom, b, 'image/png'); else if (navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f] }); else await telecharger(nom, b, 'image/png'); } catch (e) { if (e.name === 'AbortError') return; console.error(e); dire('L’image n’a pas pu être partagée. Réessaie.'); } }

// ---- Une activité faite sans l'app, et le mot de la fin ----
async function ajouterSeance(type, duree, hier) {
  const d = new Date(); if (hier) { d.setDate(d.getDate() - 1); d.setHours(12, 0, 0, d.getMilliseconds()); } const minuit = new Date(d).setHours(0, 0, 0, 0), x = { ...seance(type, Math.max(minuit + d.getSeconds() * 1000 + d.getMilliseconds(), +d - duree * 1000), duree), dit: true };
  if (!await liens.garder(TYPES[type][0], x)) return dire('Pas encore enregistrée. Réessaie.'); await listerDefi(); dire('Activité ajoutée');
}
export function motDeFin(a, l) { if (!lireDefi().depuis || !compte(a.x)) return null; const jour = new Date(a.x.debut).toDateString(), r = mienne(l); return motDuJour(r, l.filter(y => compte(y.x) && new Date(y.x.debut).toDateString() === jour).length === 1, liens.page); }
