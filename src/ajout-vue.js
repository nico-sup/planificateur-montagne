// La page « Ajouter une activité » : oubliée, ou enregistrée par une montre. Avec une trace GPX ou sans ; une sortie, ou un séjour jour par jour. Le fichier est lu sur le téléphone.
import { temps } from './activite.js';
import { assembler, dureeProbable, lireTrace } from './ajout.js';
import { vignette } from './journal-vue.js';
import { sansGps, TYPES } from './libre.js';
import { lireGpx } from './stats.js';
import { $, el, km, nb, picto } from './ui.js';
const JOUR = 864e5, jourDe = t => new Date(t).toLocaleDateString('sv-SE'), heureDe = t => new Date(t).toLocaleTimeString('sv-SE', { hour: '2-digit', minute: '2-digit' });
let liens = {}, S = null; export const brancherAjout = l => { liens = l; };
// Un jour : `trace` et `fichier`, ou `km` et `dplus` écrits à la main. `date`, `heure`, `duree` (secondes) ne se demandent que si le fichier ne les dit pas.
const jourNeuf = date => ({ trace: null, fichier: '', date, heure: '09:00', duree: null, km: '', dplus: '' });
const neuf = () => ({ type: null, sejour: false, nom: '', jours: [jourNeuf(jourDe(Date.now()))], souci: '' });
export function ouvrirAjout() { S = neuf(); montrerAjout(); }
const suivant = () => { const d = S.jours.at(-1).date; return d ? jourDe(Date.parse(`${d}T12:00`) + JOUR) : jourDe(Date.now()); };
async function lireFichiers(fichiers, i) {
  S.souci = ''; const lus = []; for (const f of fichiers) { try { const t = lireTrace(lireGpx(await f.text())); if (!(t.km > 0)) throw new Error('Ce GPX ne contient pas de trace.'); lus.push({ t, nom: f.name.replace(/\.gpx$/i, '') }); } catch (e) { S.souci = `${f.name} : ${e.message}`; } }
  // Plusieurs fichiers d'un coup : un par jour, dans l'ordre de leurs dates.
  lus.sort((a, b) => (a.t.debut || 0) - (b.t.debut || 0)); if (lus.length > 1) S.sejour = true;
  lus.forEach(({ t, nom }, n) => { while (S.jours.length <= i + n) S.jours.push(jourNeuf(suivant())); const j = S.jours[i + n]; Object.assign(j, { trace: t, fichier: nom, duree: t.duree ?? dureeProbable(t.km, t.dplus, S.type) }); if (t.debut) { j.date = jourDe(t.debut); j.heure = heureDe(t.debut); } });
  if (!S.nom && !S.sejour && lus.length) S.nom = lus[0].nom.replace(/_/g, ' ').slice(0, 80); montrerAjout();
}
const gpx = (i, texte) => el('label', { class: 'fichier' }, el('span', {}, el('strong', {}, texte), el('small', {}, 'Depuis Strava, Garmin, Komoot…')), el('input', { type: 'file', multiple: true, accept: '.gpx,application/gpx+xml,application/xml,text/xml', 'data-gpx': i, onchange: ev => lireFichiers([...ev.target.files], i) }));
const champ = (nom, attrs, j, k, apres) => { const i = el('input', { ...attrs, value: j[k] ?? '', oninput: () => { j[k] = i.value; apres?.(); } }); return el('label', { class: 'champ' }, el('span', {}, nom), i); };
function duree(j) {
  const h = j.duree == null ? '' : Math.floor(j.duree / 3600), m = j.duree == null ? '' : Math.round(j.duree % 3600 / 60), un = (v, max, nom) => el('input', { type: 'number', inputmode: 'numeric', min: 0, max, value: v, 'aria-label': nom, oninput: lire }), a = un(h, 99, 'Heures'), b = un(m, 59, 'Minutes');
  function lire() { j.duree = a.value === '' && b.value === '' ? null : Math.max(0, +a.value || 0) * 3600 + Math.max(0, +b.value || 0) * 60; } return el('div', { class: 'champ', role: 'group', 'aria-label': 'Durée' }, el('span', {}, 'Durée'), el('div', { class: 'duree-ajout' }, a, el('span', { 'aria-hidden': 'true' }, 'h'), b, el('span', { 'aria-hidden': 'true' }, 'min')));
}
function unJour(j, i) {
  const t = j.trace, salle = sansGps(S.type), sait = !!t?.debut, max = jourDe(Date.now()), quand = sait ? null : el('div', { class: 'deux-champs' }, champ('Date', { type: 'date', max }, j, 'date'), champ('Départ', { type: 'time' }, j, 'heure')), nombre = (nom, k) => champ(nom, { type: 'number', inputmode: 'decimal', min: 0, step: 'any', placeholder: 'facultatif' }, j, k);
  const lue = t && el('div', { class: 'trace-ajout' }, vignette({ pts: t.pts }), el('div', {}, el('strong', { translate: 'no' }, j.fichier), el('small', {}, `${km(t.km)} km, ${nb(t.dplus)} m de montée`), sait ? el('small', {}, `${new Date(t.debut).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}, ${temps(t.duree)}`) : null), el('button', { type: 'button', class: 'rond', 'aria-label': 'Retirer cette trace', onclick: () => { Object.assign(j, jourNeuf(j.date)); montrerAjout(); } }, picto('fermer', 20)));
  return el('section', { class: 'jour-ajout', 'data-jour': i }, S.sejour ? el('div', { class: 'tete-jour' }, el('h3', {}, `Jour ${i + 1}`), S.jours.length > 2 ? el('button', { type: 'button', class: 'lien', onclick: () => { S.jours.splice(i, 1); montrerAjout(); } }, 'Retirer ce jour') : null) : null,
    salle ? null : lue || gpx(i, S.sejour ? 'Choisir la trace de ce jour' : 'Choisir une trace GPX'), !t && !salle && !S.sejour ? el('p', { class: 'note' }, 'Pas de trace ? Remplis juste ce que tu sais.') : null,
    S.sejour && !t ? null : quand, S.sejour && !t || sait ? null : duree(j), t || salle || S.sejour ? null : el('div', { class: 'deux-champs' }, nombre('Distance (km)', 'km'), nombre('Montée (m)', 'dplus')));
}
// Ce qui manque, dit simplement. Sinon null.
function manque(l) {
  if (!S.type) return 'Choisis d’abord ton activité.'; if (S.sejour && l.length < 2) return 'Un séjour a au moins deux jours : ajoute la trace de chaque jour.';
  for (const x of l) { if (!Number.isFinite(x.debut)) return 'Indique la date et l’heure du départ.'; if (x.debut > Date.now()) return 'Cette date est dans le futur.'; if (!(x.duree >= 60)) return 'Indique la durée.'; if (x.duree > 3 * 86400) return 'Cette durée est trop longue.'; if (!(x.km >= 0 && x.km <= 500) || !(x.dplus >= 0 && x.dplus <= 20000)) return 'Vérifie la distance et la montée.'; }
  return null;
}
const nombreDe = t => (t === '' ? 0 : +String(t).replace(',', '.'));
async function ajouter(ev) {
  const b = ev.currentTarget, salle = sansGps(S.type), dire = t => { S.souci = t; montrerAjout(); document.querySelector('#souci-ajout')?.scrollIntoView({ block: 'center' }); };
  const l = S.jours.filter(j => !S.sejour || j.trace).map(j => ({ trace: salle ? null : j.trace, debut: !salle && j.trace?.debut || Date.parse(`${j.date}T${j.heure}`), duree: j.duree, km: salle ? 0 : nombreDe(j.km), dplus: Math.round(salle ? 0 : nombreDe(j.dplus)) })), non = manque(l); if (non) return dire(non);
  b.disabled = true; try {
    const avant = await liens.activites(), ordre = [...l].sort((x, y) => x.debut - y.debut); if (ordre.some((x, i) => i && x.debut < ordre[i - 1].debut + ordre[i - 1].duree * 1000)) return dire('Deux jours se chevauchent : vérifie les dates et les durées.');
    const prises = new Set(avant.map(a => a.id)); if (ordre.some(x => x.trace?.debut && avant.some(a => Math.abs(a.x.debut - x.debut) < 6e4))) return dire('Cette trace est déjà dans tes activités.'); while (prises.has(ordre[0].debut)) ordre[0].debut += 1000;
    const x = assembler(S.type, ordre), nom = S.nom.trim().slice(0, 80) || (S.sejour ? `Séjour ${TYPES[S.type][0].toLowerCase()}` : TYPES[S.type][0]); if (!await liens.garder(nom, x)) return dire('Pas encore enregistrée. Réessaie.'); S = neuf();
  } finally { b.disabled = false; }
}
export function montrerAjout() {
  S ||= neuf(); const salle = sansGps(S.type), segment = (oui, t) => el('button', { type: 'button', 'aria-pressed': String(S.sejour === oui), 'data-sejour': oui, onclick: () => { S.sejour = oui; S.souci = ''; if (oui) while (S.jours.length < 2) S.jours.push(jourNeuf(suivant())); else S.jours.length = 1; montrerAjout(); } }, t), lus = S.jours.filter(j => j.trace), nom = el('input', { id: 'nom-ajout', type: 'text', maxlength: 80, autocomplete: 'off', value: S.nom, placeholder: S.type ? (S.sejour ? `Séjour ${TYPES[S.type][0].toLowerCase()}` : TYPES[S.type][0]) : '', oninput: () => { S.nom = nom.value; } });
  if (salle && S.sejour) { S.sejour = false; S.jours.length = 1; } const s = k => lus.reduce((n, j) => n + j.trace[k], 0);
  $('vue-ajout').replaceChildren(...[el('header', { class: 'titre' }, el('h1', {}, 'Ajouter une activité'), el('p', { class: 'note' }, 'Tu as oublié de démarrer l’app, ou ta montre l’a enregistrée ? Elle compte comme les autres.')),
    el('section', { class: 'choix-defi' }, el('h2', {}, 'Quelle activité ?'), el('div', { class: 'types-libre', role: 'group', 'aria-label': 'Quelle activité ?' }, Object.entries(TYPES).map(([k, [n, p]]) => el('button', { type: 'button', 'data-type': k, 'aria-pressed': String(k === S.type), onclick: () => { S.type = k; S.souci = ''; for (const j of S.jours) if (j.trace && !j.trace.debut) j.duree = dureeProbable(j.trace.km, j.trace.dplus, k); montrerAjout(); document.querySelector(`#vue-ajout [data-type=${k}]`)?.focus({ preventScroll: true }); } }, picto(p, 24), n)))),
    salle ? null : el('div', { class: 'segments boutons', role: 'group', 'aria-label': 'Une sortie ou un séjour ?' }, segment(false, 'Une sortie'), segment(true, 'Un séjour')), S.sejour ? el('p', { class: 'note' }, 'Une trace par jour. À la fin, elles forment un seul circuit. Tu peux choisir tous les fichiers d’un coup.') : null,
    ...S.jours.map(unJour), S.sejour ? el('button', { type: 'button', class: 'second', id: 'jour-de-plus', onclick: () => { S.jours.push(jourNeuf(suivant())); montrerAjout(); } }, 'Ajouter un jour') : null,
    S.sejour && lus.length > 1 ? el('section', { class: 'circuit-ajout', id: 'circuit-entier' }, vignette({ pts: lus.flatMap(j => j.trace.pts.map((p, i) => (i ? p : [...p.slice(0, 4), 1]))) }), el('div', {}, el('strong', {}, 'Le circuit entier'), el('small', {}, `${lus.length} jours, ${km(s('km'))} km, ${nb(s('dplus'))} m de montée`))) : null,
    el('div', { class: 'champ' }, el('label', { for: 'nom-ajout' }, 'Nom ', el('small', {}, 'facultatif')), nom), S.souci ? el('p', { class: 'alerte', role: 'alert', id: 'souci-ajout' }, S.souci) : null,
    el('button', { type: 'button', class: 'principal', id: 'garder-ajout', onclick: ajouter }, 'Ajouter à mes activités'), el('p', { class: 'note' }, 'Tu pourras ensuite la publier dans le feed, si tu veux.')].filter(Boolean));
}
