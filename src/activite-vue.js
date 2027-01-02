// L'activité du jour à l'écran : le chrono, les kilomètres et le point sur le profil, puis le bilan de chaque journée. L'enregistrement vit ici, même quand la carte est fermée.
import { auBout, avancer, chrono, continuer, creer, enPause, gpxActivite, journee, morceaux, oubliee, pauser, retrouvee, secondes, temps, terminer } from './activite.js';
import { montrerParcouru } from './carte.js';
import { couleur, nomFichier, telecharger } from './export.js';
import { cumul } from './geo.js';
import { lireApart, retirer } from './journal.js';
import { allure, sansGps, TYPES } from './libre.js';
import { boutonType, demanderType } from './type-vue.js';
import { NOM } from './nom.js';
import { activiteMoteur, gardeeMoteur, gpsPossible, mesuresDepuis, moteur, natif, notifierIci, pauseMoteur, rattraperGps, rienEnCours, silenceGps, suivreGps } from './natif.js';
import { courirAvec } from './ensemble.js';
import { blocGens } from './ensemble-vue.js';
import { dispo } from './nuage.js';
import { branche, clore, etat, mesure, partage, SANS_RESEAU, tenir } from './partage.js';
import { $, dire, ecrire, el, km, lireStock, nb, picto, svg, ecrit } from './ui.js';
const CLE = 'pm-activite', CLE_ECRAN = 'pm-ecran'; let vif = null, liens = null, vue = null, verrou = null;
// `lire(a)` rend { s, t }, `deposer(a, x)` range la journée finie dans son séjour, `ouvrir(a)` ramène à la carte, `finie(a)` montre le bilan.
export const brancherActivite = l => { liens = l; };
export const enMarche = () => vif?.a || null;
const sauver = () => { if (vif) { vif.garde = Date.now(); vif.neufs = 0; ecrire(localStorage, CLE, JSON.stringify(vif.a)); } };
addEventListener('pagehide', sauver);

// Sur le site, le téléphone coupe la position dès que l'écran s'éteint. On peut demander qu'il reste allumé.
const ecranPossible = () => !natif && !!navigator.wakeLock, ecranVoulu = () => lireStock(localStorage, CLE_ECRAN) === '1';
async function ecran() { const oui = !!vif && !enPause(vif.a) && ecranPossible() && ecranVoulu() && document.visibilityState === 'visible'; if (oui && !verrou) { try { const x = await navigator.wakeLock.request('screen'); x.addEventListener('release', () => { if (verrou === x) verrou = null; }); verrou = x; } catch { /* batterie faible : le téléphone refuse */ } } else if (!oui && verrou) { verrou.release().catch(() => {}); verrou = null; } }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') sauver(); else maj(); ecran(); });

// L'heure de la mesure, sauf si le téléphone en donne une absurde. Écran verrouillé, l'iPhone peut remettre d'un coup des mesures vieilles d'une heure : elles gardent leur heure, sinon les kilomètres seraient perdus.
const heureDe = pos => (pos.timestamp < Date.now() + 6e5 && pos.timestamp > Date.now() - 432e5 ? pos.timestamp : Date.now());
// Le partage avec le groupe suit l'activité, carte ouverte ou fermée. Guidage ouvert, c'est lui qui envoie : sa mesure est plus complète.
const partagee = a => !!a && (a.libre ? !!a.groupe && partage()?.id === a.groupe.id : partage()?.sejour === a.sejour);
function nourrir(pos, x) { const oui = partagee(x); tenir(oui); if (!oui || branche()) return; const c = pos.coords, la = x.la; if (x.libre) return mesure({ p: [c.longitude, c.latitude], alt: c.altitude ?? null, precision: c.accuracy, quand: heureDe(pos), jour: null, km: Math.round(x.km * 100) / 100, hors: false }); mesure({ p: [c.longitude, c.latitude], alt: c.altitude ?? null, precision: c.accuracy, quand: heureDe(pos), jour: la?.j ?? null, km: la ? Math.round(la.km * 100) / 100 : null, hors: !!la && !la.sur }); }
// Fin de la marche : le groupe voit « arrivé », ou le point s'efface. Sans réseau, cela part plus tard.
const cesser = (a, arrive) => { if (partagee(a)) clore(arrive).then(su => su || setTimeout(() => dire(SANS_RESEAU), 2500)); };
const APRES = 30 * 6e4; // arrivé depuis une demi-heure sans avoir terminé : le partage s'arrête tout seul
// L'heure de la dernière mesure comptée : le téléphone rend tout ce qui vient après, même mesuré page fermée.
const vuJusqua = a => (a.la ? a.debut + a.la.s * 1000 : a.debut);
// Une activité restée sur le téléphone sans avoir pu reprendre n'est jamais écrasée par la suivante : elle est rangée d'abord.
const gardee = () => { try { const a = JSON.parse(lireStock(localStorage, CLE)); return a?.debut && Array.isArray(a.pts) ? a : null; } catch { return null; } };
// Son séjour est introuvable : la sortie continue comme activité libre, pour pouvoir la terminer et la garder. Puis tout ce que le téléphone a mesuré sans la page.
async function completer(a) {
  let r = await liens.lire(a).catch(() => null); if (!r) { cesser(a, false); Object.assign(a, { libre: true, sejour: null, i: -1, j: 0, type: TYPES[a.type] ? a.type : 'rando' }); r = { s: null, t: null }; }
  if (moteur && !a.salle) for (const m of await mesuresDepuis(vuJusqua(a)).catch(() => [])) avancer(a, r.t, { p: [m.coords.longitude, m.coords.latitude], precision: m.coords.accuracy, alt: m.coords.altitude, quand: m.timestamp, baro: m.baro });
  return r;
}
async function mettreDeCote(a) { await completer(a); if (a.pts.length) await liens.deposer(a, terminer(a)); }
// La page a perdu l'activité en cours, pas le téléphone : elle revient, sauf si elle est déjà rangée.
async function auMoteur() { const a = retrouvee(await gardeeMoteur(), TYPES); return a && !(await lireApart()).some(x => x.id === a.debut) ? a : null; }
function lancer(a, t) {
  const avant = vif ? null : gardee(), ancienne = avant && avant.debut !== a.debut ? avant : null;
  vif = { a, t, neufs: 0, garde: 0 }; sauver(); ecran();
  // Le moteur efface l'ancienne en commençant la neuve : on lit d'abord ce qu'il en gardait.
  if (ancienne) Promise.race([mettreDeCote(ancienne).catch(console.error), new Promise(ok => setTimeout(ok, 4000))]).then(() => { if (vif?.a === a) activiteMoteur(a.salle ? null : a, vif.t); }); else if (!a.salle) activiteMoteur(a, t);
  if (!a.salle) ecouter(a);
  vif.tic = setInterval(() => { if (document.visibilityState === 'visible') tic(); }, 1000); pastille(); maj();
}
function ecouter(a) {
  vif.arret = suivreGps(pos => {
    if (!vif) return; const c = pos.coords, { a: x, t: tr } = vif; if (!vif.refus) vif.souci = null; const bouge = avancer(x, tr, { p: [c.longitude, c.latitude], precision: c.accuracy, alt: c.altitude ?? null, quand: heureDe(pos), baro: pos.baro }); nourrir(pos, x); if (x.arriveeA && Date.now() - x.arriveeA > APRES) cesser(x, true); if (pos.retard) { if (bouge) vif.neufs++; return; } if (!bouge) return maj();
    if (++vif.neufs >= 10 || Date.now() - vif.garde > 3e4) sauver();
    if (tr && !x.arrivee && auBout(x, tr)) { x.arrivee = true; x.arriveeA = Date.now(); sauver(); notifierIci('Tu es arrivé', `Fin du jour ${x.j + 1}. Pense à terminer ton activité.`); dire('Tu es arrivé : pense à terminer ton activité'); }
    maj();
  }, e => { if (vif && (e.code === 1 || !vif.a.la)) { vif.souci = e.code === 1 ? 'Position bloquée : le temps tourne, mais les kilomètres ne comptent pas. Autorise-la dans les réglages.' : 'Je cherche encore ta position.'; maj(); } }, undefined, { tout: true, depuis: vuJusqua(a), fond: !a.libre });
}
// `ensemble` : montrer ma position au groupe, jusqu'à la fin de cette activité.
export function demarrer(s, i, j, ensemble = false) { if (vif || !gpsPossible()) return; const t = s.props[i], a = creer({ sejour: s.id, i, nom: t.nom, j, type: liens.type(s) }); liens.partir?.(s, i); if (ensemble) liens.partager(s, a); lancer(a, t); liens.change?.(); dire(ensemble ? `Jour ${j + 1} lancé avec le groupe` : `Jour ${j + 1} lancé. Bonne marche`); }
// Partir sans itinéraire : seul le type d'activité est connu.
// `g` : le groupe { id, fin } quand on part à plusieurs. Ma position lui est montrée jusqu'à « Terminer ».
export function demarrerLibre(type, g = null) { const salle = sansGps(type); if (vif || !(salle || gpsPossible())) return; const nom = TYPES[type][0], a = creer({ sejour: null, i: -1, nom, j: 0, type, libre: true, salle }); if (g) { a.groupe = g; courirAvec(g, a); } lancer(a, null); liens.change?.(); dire(`${nom} : c’est parti`); }
// Trompé de type : il change en route, le temps et la trace continuent. Avec ou sans GPS, cela ne change pas : rien n'a été mesuré de l'autre côté.
// Le moteur du téléphone garde le type du départ : lui ne s'en sert que pour reconnaître un trajet en voiture.
const changer = () => { const moi = vif; demanderType(moi.a.type, type => { if (vif !== moi) return; const { a } = moi; if (a.nom === TYPES[a.type][0]) a.nom = TYPES[type][0]; a.type = type; sauver(); liens.ouvrir(a); maj(); dire(`Activité changée : ${TYPES[type][0]}`); }, { permis: k => sansGps(k) === !!moi.a.salle }); };
// L'activité tourne déjà : quelqu'un la rejoint, ou je rejoins la sienne.
export function ajouterGroupe(g) { if (!vif?.a.libre || vif.a.groupe) return; vif.a.groupe = g; courirAvec(g, vif.a); tenir(true); sauver(); }
// Qui a couru avec moi, pour les timbres de groupe.
export function noterGensLibre(uids) { const g = vif?.a.groupe; if (!g) return; const l = [...new Set([...(g.gens || []), ...uids])]; if (l.length !== (g.gens || []).length) { g.gens = l; sauver(); } }
// Un séjour est suivi pendant l'activité libre : ses kilomètres vont dans ce séjour, pas deux fois dans la collection.
export const guidee = () => { if (vif?.a.libre) vif.a.guide = true; };
function lacher() { if (!vif) return; vif.arret?.(); clearInterval(vif.tic); vif = null; activiteMoteur(null); tenir(false); liens.change?.(); ecran(); montrerParcouru(null); pastille(); maj(); }
// Lancée sans le vouloir : elle s'arrête sans rien enregistrer. Le groupe ne voit plus ma position.
function jeter() { if (!vif) return; const { a } = vif; cesser(a, false); abandonner(); liens.supprimee(a); dire('Activité supprimée'); }
// Tout est effacé du téléphone : l'activité aussi.
export function abandonner() { lacher(); ecrire(localStorage, CLE, null); }
async function finir(arrive, duree = null) {
  if (!vif?.a.salle) await rattraperGps(); if (!vif) return; const { a } = vif, x = terminer(a, undefined, duree); sauver(); let ok = false; try { ok = await liens.deposer(a, x); } catch (e) { console.error(e); } if (!ok) { if (vif) { vif.refus = true; vif.souci = 'Pas encore enregistrée. Rien n’est perdu : réessaie, ou ferme l’app et rouvre-la, puis termine.'; maj(); } return; }
  cesser(a, arrive); abandonner(); liens.finie(a, x); dire(a.salle ? `Activité enregistrée : ${temps(x.duree)}` : `${a.libre ? 'Activité enregistrée' : `J${a.j + 1} enregistré`} : ${km(x.km)} km en ${temps(x.duree)}${x.recale ? '. Fin comptée à ton dernier mouvement' : ''}`);
}
// Au démarrage : le téléphone avait fermé l'app, l'activité reprend. Oubliée depuis plus de douze heures, elle est rangée telle quelle.
export async function reprendre() {
  if (vif) return vif.a; const a = gardee() || await auMoteur().catch(() => null); if (vif) return vif.a; if (!a) { rienEnCours(); return null; }
  const r = await completer(a);
  if (vif) return vif.a; // une autre a été lancée pendant ce temps : celle-ci est déjà rangée
  if (oubliee(a)) { if (await liens.deposer(a, terminer(a)) && !vif) { cesser(a, false); ecrire(localStorage, CLE, null); activiteMoteur(null); setTimeout(() => dire(a.libre ? 'Ton activité n’était pas terminée : je l’ai enregistrée jusqu’à ton dernier mouvement' : `Ton jour ${a.j + 1} n’était pas terminé : je l’ai enregistré jusqu’à ton dernier mouvement`), 600); } return null; }
  lancer(a, r.t); return a;
}
// Une journée change de ligne en route : la suite se place sur la nouvelle trace.
export function changerTrace(sejour, avant, t) { if (vif?.a.sejour === sejour && vif.a.nom === avant) { vif.t = t; vif.a.nom = t.nom; vif.a.la = vif.a.la && { ...vif.a.la, sur: false }; activiteMoteur(vif.a, t); sauver(); maj(); } }

// ---- Pendant la marche ----
const tuile = (nom, d) => el('div', {}, el('dt', {}, nom), d), heureDans = h => new Date(Date.now() + h * 36e5).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }).replace(':', ' h ');
// Pause et Terminer, avec sa confirmation.
const LONGUE = 4 * 3600; // une séance sans GPS plus longue a sans doute été oubliée
function commandes(question) {
  let demande = false, minutes = null, jette = false; const rang = el('div', { class: 'rang' });
  // Sans GPS, seule la personne sait si elle a oublié d'arrêter : la durée se corrige avant d'enregistrer.
  const duree = () => { const oubli = secondes(vif.a) > LONGUE; minutes = oubli ? 60 : Math.max(1, Math.round(secondes(vif.a) / 60)); const dit = el('output', { id: 'duree-salle', ...(oubli ? { 'data-change': '1' } : {}) }, temps(minutes * 60)), pas = n => () => { minutes = Math.min(720, Math.max(1, n > 0 ? Math.floor(minutes / 5) * 5 + 5 : Math.ceil(minutes / 5) * 5 - 5)); dit.textContent = temps(minutes * 60); dit.dataset.change = '1'; }; return el('div', { class: 'regler-duree', role: 'group', 'aria-label': 'Durée' }, el('button', { type: 'button', class: 'second', 'aria-label': 'Cinq minutes de moins', onclick: pas(-5) }, '−'), dit, el('button', { type: 'button', class: 'second', 'aria-label': 'Cinq minutes de plus', onclick: pas(5) }, '+')); };
  // Un second écran avant d'effacer, avec ce qui serait perdu. Le doigt n'y retrouve pas « Oui » au même endroit.
  const perdre = () => { const { a } = vif; rang.replaceChildren(el('span', { class: 'question' }, 'Supprimer sans enregistrer ?', el('small', {}, `${a.salle ? '' : `${km(a.km)} km et `}${temps(secondes(a))} seront effacés pour de bon.`)), el('button', { type: 'button', class: 'principal', id: 'garder-activite', onclick: () => { jette = false; boutons(); $('oui-terminer').focus(); } }, 'Non, garder'), el('button', { type: 'button', class: 'second danger', id: 'oui-supprimer', onclick: jeter }, 'Oui, supprimer')); };
  const boutons = () => { const x = enPause(vif.a); if (demande && jette) return perdre(); rang.replaceChildren(...(demande ? [el('span', { class: 'question' }, question), vif.a.salle ? duree() : null, partagee(vif.a) ? el('label', { class: 'case' }, el('input', { type: 'checkbox', id: 'dire-arrivee', checked: !!vif.a.arrivee }), el('span', {}, 'Dire au groupe que je suis à l’arrivée', el('small', {}, 'Sinon, ton point s’efface de leur carte'))) : null, el('button', { type: 'button', class: 'principal', id: 'oui-terminer', onclick: async ev => { ev.currentTarget.disabled = true; await finir($('dire-arrivee')?.checked, $('duree-salle')?.dataset.change ? minutes * 60 : null); if (vif) { demande = false; boutons(); } } }, 'Oui, terminer'), el('button', { type: 'button', class: 'second', onclick: () => { demande = false; boutons(); } }, 'Continuer'), el('button', { type: 'button', class: 'lien danger', id: 'supprimer-en-cours', onclick: () => { jette = true; boutons(); $('garder-activite').focus(); } }, 'Lancée par erreur ? Supprimer')] : [el('button', { type: 'button', class: 'principal', id: 'pause-activite', onclick: () => { (x ? continuer : pauser)(vif.a); if (!vif.a.salle) pauseMoteur(!x, vif.a.pauses.at(-1)[x ? 1 : 0]); sauver(); ecran(); boutons(); maj(); } }, x ? 'Reprendre' : 'Pause'), el('button', { type: 'button', class: 'second', id: 'fin-activite', onclick: () => { demande = true; boutons(); $('oui-terminer').focus(); $('supprimer-en-cours').scrollIntoView({ block: 'nearest' }); } }, 'Terminer')]).filter(Boolean)); };
  return { rang, boutons };
}
const allume = () => (ecranPossible() ? el('label', { class: 'case' }, el('input', { type: 'checkbox', id: 'ecran-allume', checked: ecranVoulu(), onchange: ev => { ecrire(localStorage, CLE_ECRAN, ev.target.checked ? '1' : null); ecran(); } }), el('span', {}, 'Garder l’écran allumé', el('small', {}, 'Use plus de batterie'))) : null);
// Le profil de l'étape, avec le chemin déjà fait et le point où l'on est.
function profilJour(e, j) {
  const W = 320, H = 74, d = cumul(e.coords), tot = d.at(-1) || 1, z = e.coords.map(c => c[2]), lo = Math.min(...z), hi = Math.max(...z, lo + 100), X = m => 8 + m / tot * (W - 16), Y = v => H - 8 - (v - lo) / (hi - lo) * (H - 24), q = Math.max(1, Math.floor(z.length / 160));
  const pts = e.coords.map((c, k) => [d[k], c[2]]).filter((_, k, l) => k % q === 0 || k === l.length - 1), ligne = l => l.map(([m, v]) => `${X(m).toFixed(1)},${Y(v).toFixed(1)}`).join(' '), fait = svg('polyline', { fill: 'none', stroke: couleur(j), 'stroke-width': 4, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }), point = svg('circle', { r: 7, fill: '#1c63c4', stroke: '#fff', 'stroke-width': 3, visibility: 'hidden' });
  const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'profil-jour', role: 'img', 'aria-label': `Profil du jour ${j + 1}` }, svg('polygon', { points: `${X(0)},${H - 4} ${ligne(pts)} ${X(tot)},${H - 4}`, fill: couleur(j), opacity: .16 }), svg('polyline', { points: ligne(pts), fill: 'none', stroke: couleur(j), 'stroke-width': 2, opacity: .55 }), fait, point);
  return { s, placer(k) { if (k == null) { point.setAttribute('visibility', 'hidden'); fait.setAttribute('points', ''); return; } const m = Math.min(tot, k * 1000), n = d.findIndex(v => v >= m), a = Math.max(0, n - 1), u = n > 0 && d[n] > d[a] ? (m - d[a]) / (d[n] - d[a]) : 0, v = z[a] + ((z[n] ?? z[a]) - z[a]) * u; fait.setAttribute('points', ligne([...pts.filter(([x]) => x < m), [m, v]])); point.setAttribute('cx', X(m)); point.setAttribute('cy', Y(v)); point.setAttribute('visibility', 'visible'); } };
}
// Le bloc posé dans « Me guider ». `prevu` : le jour que la date donne, s'il y en a un.
export function blocActivite(s, i, prevu) {
  const t = s.props[i], boite = el('section', { class: 'activite', id: 'activite', 'aria-label': 'Activité du jour' }), faits = j => journee(s.activites?.[t.nom], j), libre = t.etapes.findIndex((_, j) => !faits(j)); let j = prevu ?? Math.max(0, libre), touche = false, mode = '', haut = null, sur = null, situe = null;
  const ici = () => vif && vif.a.sejour === s.id && vif.a.nom === s.props[i].nom;
  function repos() {
    const e = t.etapes[j], f = faits(j), choix = t.etapes.length > 1 ? el('select', { id: 'jour-activite', 'aria-label': 'Jour à marcher', onchange: ev => { touche = true; j = +ev.target.value; mode = ''; dessiner(); } }, t.etapes.map((x, k) => el('option', { value: k, selected: k === j }, `J${k + 1}, ${x.titre}`))) : null;
    boite.replaceChildren(...[el('strong', {}, 'Ton activité du jour'), choix, el('p', { class: 'note' }, f ? `Déjà enregistré ce jour-là : ${km(f.km)} km en ${temps(f.duree)}. La suite s’y ajoute.` : `Prévu : ${km(e.km)} km et ${nb(e.dplus)} m de montée. J’enregistre ton temps, tes kilomètres et ton point sur la trace.`), liens.groupe?.(s, i) ? el('button', { type: 'button', class: 'principal', id: 'demarrer-ensemble', onclick: () => demarrer(s, i, j, true) }, picto('groupe', 20), 'Démarrer avec le groupe') : null, el('button', { type: 'button', class: liens.groupe?.(s, i) ? 'second' : 'principal', id: 'demarrer-activite', onclick: () => demarrer(s, i, j) }, picto('position', 20), liens.groupe?.(s, i) ? 'Démarrer sans partager' : f ? 'Reprendre ce jour' : `Démarrer le jour ${j + 1}`)].filter(Boolean));
  }
  function marche() {
    const { a, t: tr } = vif, e = tr.etapes[a.j], dd = () => el('dd', {}), p = profilJour(e, a.j);
    const h = { temps: el('dd', { class: 'chrono', id: 'chrono' }), vers: el('span', { class: 'note' }), reste: el('strong', { class: 'reste' }), arrivee: dd(), etat: el('span', { class: 'note' }), km: el('dd', { 'data-k': 'km' }), dplus: dd(), mouv: dd(), allure: dd(), ou: el('p', { class: 'note' }), souci: el('p', { class: 'alerte', hidden: true }), p, ...commandes('Terminer cette journée ?') };
    boite.replaceChildren(...[el('div', { class: 'tete-activite' }, h.vers, h.etat), h.reste, h.souci, p.s, el('dl', { class: 'chiffres trois' }, tuile('Temps', h.temps), tuile('Parcouru', h.km), tuile('Arrivée vers', h.arrivee)), h.rang, el('details', { class: 'plus' }, el('summary', {}, 'Plus de détails'), h.ou, el('dl', { class: 'chiffres trois' }, tuile('Montée', h.dplus), tuile('En mouvement', h.mouv), tuile('Allure', h.allure)), el('p', { class: 'note' }, natif ? `L’activité continue écran verrouillé et dans une autre app. Ne ferme pas ${NOM} en la balayant : l’enregistrement s’arrêterait.` : 'Sur le site, l’enregistrement s’arrête quand l’écran s’éteint ou que tu changes d’app. En revenant, je complète le trou avec la trace si tu l’as suivie.'), allume())].filter(Boolean)); h.boutons(); haut = h; sur = vif;
  }
  function dessiner() {
    const m = !vif ? 'repos' : ici() ? 'marche' : 'ailleurs'; if (m !== mode || (m === 'marche' && sur !== vif)) { mode = m; haut = null; boite.classList.toggle('en-cours', m === 'marche'); if (m === 'repos') repos(); else if (m === 'marche') marche(); else boite.replaceChildren(el('strong', {}, vif.a.libre ? 'Une activité sans itinéraire tourne déjà' : 'Une activité tourne déjà sur un autre séjour'), el('button', { type: 'button', class: 'second', onclick: () => liens.ouvrir(vif.a) }, 'La retrouver')); }
    if (m !== 'marche') return; const { a, t: tr, souci } = vif, h = haut, e = tr.etapes[a.j], la = a.la, bon = la?.sur && la.j === a.j; battre();
    h.km.textContent = `${km(a.km)} km`; h.dplus.textContent = `${nb(a.dplus)} m`; h.mouv.textContent = temps(a.mouvement); h.allure.textContent = a.mouvement > 120 ? `${km(a.km / a.mouvement * 3600)} km/h` : '–'; h.p.placer(bon ? la.km : null);
    const reste = Math.max(0, e.km - (bon ? la.km : 0)); h.vers.textContent = `${e.points.at(-1).nom}${bon ? ', encore' : ', à'}`; h.reste.textContent = bon || !la ? `${km(reste)} km` : la.sur ? `J${la.j + 1}` : 'Hors trace'; h.arrivee.textContent = bon && !enPause(a) && e.km ? heureDans(situe?.j === a.j && situe.heures != null ? situe.heures : e.heures * reste / e.km) : '–'; if (la && !bon) h.vers.textContent = la.sur ? 'Tu marches sur le' : 'Regarde la carte';
    h.ou.textContent = !la ? 'J’attends ta position.' : bon ? `Km ${km(la.km)} sur ${km(e.km)} du J${a.j + 1}, encore ${km(Math.max(0, e.km - la.km))} km.${a.estime > .05 ? ` Dont ${km(a.estime)} km estimés.` : ''}` : la.sur ? `Tu es sur le J${la.j + 1}. Tes kilomètres comptent quand même.` : 'Tu es hors de la trace. Tes kilomètres comptent quand même.'; h.souci.hidden = !souci; h.souci.textContent = souci || '';
    montrerParcouru(morceaux(a));
  }
  const battre = () => { if (haut && vif) { haut.temps.textContent = chrono(secondes(vif.a)); haut.etat.textContent = enPause(vif.a) ? 'En pause' : `J${vif.a.j + 1} en cours`; } };
  vue = { boite, dessiner, battre }; dessiner();
  return { boite, situer(x) { situe = x; if (vif || prevu != null || touche || x.ecart > 5000 || x.j === j) return; j = x.j; mode = ''; dessiner(); }, fermer() { if (vue?.boite === boite) vue = null; montrerParcouru(null); if (vif) dire('Ton activité continue. Carte fermée, rien ne te prévient si tu quittes la trace'); pastille(); } };
}
// Sans GPS : le temps en grand, et rien d'autre. Il tourne même app fermée, puisqu'on retient seulement l'heure du départ.
export function blocSalle() {
  const { a } = vif, moi = vif, h = { temps: el('strong', { class: 'grand-chrono', id: 'chrono' }), etat: el('p', { class: 'note' }), souci: el('p', { class: 'alerte', hidden: true }), ...commandes('Terminer et enregistrer ?') };
  const boite = el('section', { class: 'activite en-cours salle', id: 'activite', 'aria-label': 'Activité en cours' }, el('div', { class: 'tete-salle' }, picto(TYPES[a.type][1], 44), el('h1', {}, a.nom)), h.temps, h.etat, h.souci, h.rang, boutonType(changer, 'changer-en-cours'), el('p', { class: 'note' }, 'Pas de GPS, donc pas de batterie perdue. Tu peux verrouiller ton téléphone ou fermer l’app : le temps continue.'));
  const battre = () => { if (vif !== moi) return; const s = secondes(a), long = s > LONGUE; h.temps.textContent = chrono(s); h.etat.textContent = enPause(a) ? 'En pause' : 'En cours'; h.souci.hidden = !(long || vif.souci); h.souci.textContent = vif.souci || (long ? 'Ton activité tourne depuis longtemps. Si tu as oublié de l’arrêter, touche « Terminer » : je propose 1 h, et tu corriges.' : ''); };
  h.boutons(); vue = { boite, dessiner: battre, battre }; battre();
  return { boite, fermer() { if (vue?.boite === boite) vue = null; } };
}
// L'écran d'une activité libre : pas d'étape ni de profil, seulement ce qui est mesuré. `ici(p)` suit la position sur la carte.
export function blocLibre(ici) {
  const { a } = vif, moi = vif, dd = () => el('dd', {}), h = { temps: el('dd', { class: 'chrono', id: 'chrono' }), etat: el('span', { class: 'note' }), km: el('strong', { class: 'reste', 'data-k': 'km' }), dplus: dd(), mouv: dd(), allure: dd(), souci: el('p', { class: 'alerte', hidden: true }), ou: el('p', { class: 'note', role: 'status' }), ...commandes('Terminer et enregistrer ?') };
  // À plusieurs : où en est chacun, et le droit de se cacher à tout moment.
  const gens = a.groupe ? blocGens({ groupe: a.groupe, libre: true }) : null, envoi = el('p', { class: 'note envoi' }), cacher = el('button', { type: 'button', class: 'lien', id: 'cacher-course', onclick: () => { if (partagee(a)) clore().then(su => dire(su ? 'Ta position n’est plus visible' : SANS_RESEAU)); else { courirAvec(a.groupe, a); tenir(true); } direEnvoi(); } });
  const direEnvoi = () => { if (!gens) return; const x = partagee(a) ? etat() : null; ecrit(envoi, x?.texte || 'Le groupe ne voit pas ta position.'); ecrit(cacher, x ? 'Cacher ma position' : 'Montrer ma position'); };
  const ensemble = gens ? el('div', { class: 'course-ensemble' }, gens.boite, envoi, cacher) : '', inviter = dispo ? el('button', { type: 'button', class: 'second', id: 'inviter-course', onclick: () => liens.inviter(a) }, picto('groupe', 20), 'Inviter un ami') : '';
  const boite = el('section', { class: 'activite en-cours', id: 'activite', 'aria-label': 'Activité en cours' }, el('div', { class: 'tete-activite' }, el('h1', {}, a.nom), h.etat), h.km, h.souci, el('dl', { class: 'chiffres trois' }, tuile('Temps', h.temps), tuile('Montée', h.dplus), tuile('Allure', h.allure)), h.ou, h.rang, boutonType(changer, 'changer-en-cours'), ensemble, inviter, el('details', { class: 'plus' }, el('summary', {}, 'Plus de détails'), el('dl', { class: 'chiffres' }, tuile('En mouvement', h.mouv)), el('p', { class: 'note' }, natif ? `L’activité continue écran verrouillé et dans une autre app. Ne ferme pas ${NOM} en la balayant : l’enregistrement s’arrêterait.` : 'Sur le site, l’enregistrement s’arrête quand l’écran s’éteint ou que tu changes d’app. Le trou est alors compté en ligne droite.'), allume() || ''));
  const battre = () => { if (vif !== moi) return; h.temps.textContent = chrono(secondes(a)); h.etat.textContent = enPause(a) ? 'En pause' : 'En cours'; direEnvoi(); };
  const dessiner = () => {
    if (vif !== moi) return; battre(); h.km.textContent = `${km(a.km)} km`; h.dplus.textContent = a.max == null ? '–' : `${nb(a.dplus)} m`; h.mouv.textContent = temps(a.mouvement); h.allure.textContent = allure(a.km, a.mouvement, a.type) || '–';
    h.souci.hidden = !vif.souci; h.souci.textContent = vif.souci || ''; const dit = !a.la ? 'J’attends ta position.' : 'Ta trace se dessine sur la carte.'; ecrit(h.ou, dit); montrerParcouru(morceaux(a)); if (a.la) { ici(a.la.p); gens?.situer({ p: a.la.p, quand: a.debut + a.la.s * 1000, km: null, trace: a }); }
  };
  h.boutons(); vue = { boite, dessiner, battre }; dessiner();
  return { boite, fermer() { if (vue?.boite === boite) vue = null; gens?.fermer(); } };
}
// Carte fermée, l'activité reste visible en bas de l'écran, et un appui y ramène.
let bouton = null;
function pastille() { $('ouvrir-demarrer').querySelector('.court').textContent = vif ? 'En cours' : 'Démarrer'; for (const b of document.querySelectorAll('[data-lancer]')) b.lastChild.textContent = vif ? 'Voir mon activité' : b.dataset.lancer; if (!vif) { bouton?.remove(); bouton = null; return; } if (!bouton) document.body.append(bouton = el('button', { type: 'button', id: 'pastille-activite', onclick: () => vif && liens.ouvrir(vif.a) })); direPastille(); }
function direPastille() { if (!bouton || !vif) return; const { a } = vif; bouton.replaceChildren(picto('position', 18), el('span', {}, `${a.libre ? a.nom : `J${a.j + 1}`}${enPause(a) ? ' en pause' : ''}`), el('strong', {}, chrono(secondes(a))), a.salle ? '' : el('span', {}, `${km(a.km)} km`)); }
// Écran éteint, on ne dessine rien : redessiner la carte à chaque pas finirait par faire fermer la page par le téléphone. Tout se redessine au retour.
const MUET = 'Ton téléphone ne donne plus ta position. Je la redemande. Si ça dure, vérifie les réglages de localisation.';
const tic = () => { if (vif && !enPause(vif.a) && vif.a.la && !vif.souci && silenceGps() > 24e4) { vif.souci = MUET; maj(); } vue?.battre(); direPastille(); }, maj = () => { if (document.visibilityState === 'hidden') return; vue?.dessiner(); direPastille(); };

// ---- Après la marche ----
export function bilanJournees({ s, t, sauver: garder, refaire }) {
  const l = s.activites?.[t.nom] || [], tout = journee(l), boite = el('section', { class: 'bloc', id: 'journees' }, el('h2', {}, 'Tes journées')); if (!tout) { boite.append(el('p', {}, 'Touche « Démarrer » chaque matin : ton temps, tes kilomètres et ta montée s’affichent ici.')); return boite; }
  const cel = (x, n = true) => el('td', { class: n ? 'n' : null }, x), ligne = (nom, x, e) => el('tr', {}, cel(nom, false), cel(temps(x.duree)), cel([`${km(x.km)} km`, e ? el('small', {}, `prévu ${km(e.km)}`) : null]), cel([`${nb(x.dplus)} m`, e ? el('small', {}, `prévu ${nb(e.dplus)}`) : null]), cel(temps(x.mouvement))), jours = t.etapes.flatMap((e, j) => { const x = journee(l, j); return x ? [ligne(`J${j + 1}`, x, e)] : []; });
  const heure = q => new Date(q).toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  const supprimer = (x, ev) => { const b = ev.currentTarget; if (!b.dataset.sur) { b.dataset.sur = '1'; b.textContent = 'Confirmer'; return; } s.activites = { ...s.activites, [t.nom]: l.filter(y => y !== x) }; if (!s.activites[t.nom].length) delete s.activites[t.nom]; garder(); retirer(x.id); refaire(); dire('Journée supprimée', 'Annuler', () => { s.activites = { ...s.activites, [t.nom]: l }; garder(); refaire(); }); };
  boite.append(...[el('div', { class: 'defile' }, el('table', {}, el('thead', {}, el('tr', {}, ['Jour', 'Temps', 'Distance', 'Montée', 'En mouvement'].map((x, k) => el('th', { class: k ? 'n' : null }, x)))), el('tbody', {}, jours, jours.length > 1 ? ligne('Total', tout) : null))),
    tout.estime > .05 ? el('p', { class: 'note' }, `Dont ${km(tout.estime)} km estimés, pendant que le téléphone ne mesurait pas ta position.`) : null, el('details', { class: 'plus' }, el('summary', {}, 'Chaque enregistrement'), el('ul', { class: 'enregistrements' }, l.map(x => el('li', {}, el('span', {}, `J${x.j + 1}, le ${heure(x.debut)} : ${km(x.km)} km`), el('div', { class: 'rang' }, el('button', { type: 'button', class: 'second', onclick: () => telecharger(`${nomFichier(t.nom)}_j${x.j + 1}_marche.gpx`, gpxActivite(x, `${t.nom}, J${x.j + 1}`), 'application/gpx+xml') }, 'GPX pour Strava'), el('button', { type: 'button', class: 'second', onclick: ev => supprimer(x, ev) }, 'Supprimer'))))), el('p', { class: 'note' }, 'Supprimer un enregistrement ne retire pas les timbres déjà gagnés dans ta collection.'))].filter(Boolean)); return boite;
}
