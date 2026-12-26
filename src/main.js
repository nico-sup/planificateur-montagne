import L from 'leaflet';
import { chargerZone, chercherLieu } from './services.js';
import { chercherSansIA, DEFAUT, nettoyer, rayon } from './planner.js';
import { concevoir, configurer, conso, Conversation, expliquer, MODELES, pret, rediger } from './ai.js';
import { couleur, gpx, kml, nomFichier, reperes, telecharger } from './export.js';
import { ficheBase, total } from './fiche.js';
import { cumul, heures } from './geo.js';

const $ = id => document.getElementById(id);
// Tout texte venu de l'IA ou du web passe par textContent, jamais par innerHTML.
function el(nom, attrs = {}, ...enfants) {
  const e = document.createElement(nom);
  for (const [k, v] of Object.entries(attrs)) { if (v == null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'style') e.style.cssText = v; else e.setAttribute(k, v === true ? '' : v); }
  e.append(...enfants.flat().filter(x => x != null && x !== false)); return e;
}
const lireStock = (s, k) => { try { return s.getItem(k); } catch { return null; } }, ecrire = (s, k, v) => { try { v == null ? s.removeItem(k) : s.setItem(k, v); return true; } catch { return false; } };
const km = v => v.toLocaleString('fr-FR', { maximumFractionDigits: v < 20 ? 1 : 0 }), nb = v => Math.round(v).toLocaleString('fr-FR');
const etat = { criteres: { ...DEFAUT }, zone: null, propositions: [], courant: null, fiche: null, conversation: new Conversation(), course: 0, vue: 'form' };
class Annule extends Error {}

// ---- Écrans : le bouton retour du téléphone fonctionne ----
function montrer(vue, historique = true) {
  if (historique && vue !== etat.vue) history[vue === 'attente' || etat.vue === 'attente' ? 'replaceState' : 'pushState']({ vue }, '');
  etat.vue = vue; document.body.dataset.vue = vue;
  for (const v of ['form', 'attente', 'choix', 'fiche']) $(`vue-${v}`).hidden = v !== vue;
  $('retour').hidden = vue === 'form' || vue === 'attente'; $('erreur').hidden = true;
  curseur.remove(); $('panneau').scrollTop = 0; scrollTo(0, 0); carte.invalidateSize();
}
addEventListener('popstate', ev => { etat.course++; const v = ev.state?.vue; aller(v === 'choix' && !etat.propositions.length || v === 'fiche' && !etat.courant || !v || v === 'attente' ? 'form' : v); });
function aller(v) { montrer(v, false); if (v === 'choix') voir(etat.propositions.indexOf(etat.courant) < 0 ? 0 : etat.propositions.indexOf(etat.courant)); if (v === 'fiche') dessiner(etat.courant); if (v === 'form') { dessin.clearLayers(); marquer(); } }
$('retour').addEventListener('click', () => { const v = etat.vue === 'fiche' && etat.propositions.length ? 'choix' : 'form'; history.replaceState({ vue: v }, ''); aller(v); });

// ---- Carte ----
const carte = L.map('carte', { zoomControl: false, scrollWheelZoom: true }).setView([45.6, 7.0], 8);
if (matchMedia('(min-width:960px)').matches) L.control.zoom({ position: 'bottomright' }).addTo(carte);
const ign = (couche, fmt, prive) => `https://data.geopf.fr/${prive ? 'private/' : ''}wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=${couche}&STYLE=normal&FORMAT=image/${fmt}&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}${prive ? `&apikey=${encodeURIComponent(prive)}` : ''}`;
const fonds = {
  'Topo (monde)': L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', { maxNativeZoom: 17, maxZoom: 18, attribution: '© contributeurs OpenStreetMap, SRTM | OpenTopoMap (CC-BY-SA)' }),
  'Plan IGN (France)': L.tileLayer(ign('GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2', 'png'), { maxZoom: 18, attribution: '© IGN Géoplateforme' }),
  'Photos IGN (France)': L.tileLayer(ign('ORTHOIMAGERY.ORTHOPHOTOS', 'jpeg'), { maxZoom: 18, attribution: '© IGN Géoplateforme' }),
  'Swisstopo (Suisse)': L.tileLayer('https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.pixelkarte-farbe/default/current/3857/{z}/{x}/{y}.jpeg', { maxZoom: 18, attribution: '© swisstopo' }),
};
fonds['Topo (monde)'].addTo(carte);
const choixFonds = L.control.layers(fonds, {}, { position: 'topright' }).addTo(carte); L.control.scale({ imperial: false, position: 'topleft' }).addTo(carte); carte.attributionControl.setPrefix(false);
let scan = null; const dessin = L.layerGroup().addTo(carte), curseur = L.circleMarker([0, 0], { radius: 7, color: '#1c2724', weight: 3, fillColor: '#f3c614', fillOpacity: 1, interactive: false });
function dessiner(t) {
  dessin.clearLayers(); const bornes = L.latLngBounds([]);
  t.etapes.forEach((e, i) => { const p = e.coords.map(c => [c[1], c[0]]); p.forEach(x => bornes.extend(x)); L.polyline(p, { color: '#fff', weight: 8, opacity: .85, interactive: false }).addTo(dessin); L.polyline(p, { color: couleur(i), weight: 4.5 }).bindTooltip(document.createTextNode(`J${i + 1} ${e.titre}`).textContent.replace(/[<>&]/g, ' ')).addTo(dessin); });
  for (const { p, role } of reperes(t)) L.circleMarker([p.coord[1], p.coord[0]], { radius: /Nuit|Départ|Arrivée/.test(role) ? 8 : 5, color: '#1c2724', weight: 2, fillColor: /Nuit/.test(role) ? '#f3c614' : '#fff', fillOpacity: 1 }).bindPopup(el('div', {}, el('strong', {}, p.nom), el('br'), role, p.alt ? `, ${p.alt} m` : '')).addTo(dessin);
  carte.invalidateSize(); carte.fitBounds(bornes, { padding: [28, 28], animate: false });
}

function cadrer(jour) { const p = (jour == null ? etat.courant.etapes : [etat.courant.etapes[jour]]).flatMap(e => e.coords.map(c => [c[1], c[0]])); carte.fitBounds(p, { padding: [28, 28] }); }
const repere = L.circleMarker([0, 0], { radius: 9, color: '#13242c', weight: 3, fillColor: '#f3c614', fillOpacity: 1, interactive: false });
function marquer() { const m = form.elements.zone.value.match(/^(-?\d+\.\d+), (-?\d+\.\d+)$/); if (m) repere.setLatLng([m[1], m[2]]).addTo(carte); else repere.remove(); }
carte.on('click', ev => { if (etat.vue !== 'form') return; form.elements.zone.value = `${ev.latlng.lat.toFixed(4)}, ${ev.latlng.wrap().lng.toFixed(4)}`; marquer(); $('aide-carte').textContent = 'Secteur choisi'; });

// ---- Formulaire ----
const form = $('criteres');
const NIVEAUX = [['Tranquille', 11, 700, '3.2'], ['Sportif', 16, 1000, '4'], ['Très sportif', 21, 1500, '5.5']];
$('niveaux').append(...NIVEAUX.map(([n, k, d], i) => el('label', {}, el('input', { type: 'radio', name: 'niveau', value: i }), el('span', {}, n, el('small', {}, `${k} km, ${nb(d)} m`)))));
$('idees').append(...['Valgrisenche', 'Maljasset', 'Ceillac', 'Bonneval-sur-Arc'].map(z => el('button', { type: 'button', onclick: () => { form.elements.zone.value = z; marquer(); } }, z)));
function majNiveau() { NIVEAUX.forEach(([, k, d, r], i) => { form.elements.niveau[i].checked = +form.elements.kmJour.value === k && +form.elements.dplusJour.value === d && form.elements.rythme.value === r; }); $('budget-lu').textContent = `${nb(form.elements.budget.value)} €`; }
form.addEventListener('input', ev => { if (ev.target.name === 'niveau') { const [, k, d, r] = NIVEAUX[ev.target.value]; form.elements.kmJour.value = k; form.elements.dplusJour.value = d; form.elements.rythme.value = r; } if (ev.target.name === 'zone') marquer(); majNiveau(); });
for (const b of form.querySelectorAll('[data-pas]')) b.addEventListener('click', () => { const i = b.parentElement.querySelector('input'); i.value = Math.min(+i.max, Math.max(+i.min, (+i.value || 0) + +b.dataset.pas)); });
function remplir(c) { for (const [k, v] of Object.entries(c)) { const ch = form.elements[k]; if (!ch) continue; if (k === 'rythme') ch.value = [...ch.options].map(o => o.value).sort((a, b) => Math.abs(a - v) - Math.abs(b - v))[0]; else ch.value = String(v); } majNiveau(); marquer(); }
function lire() { const c = {}; for (const k of Object.keys(DEFAUT)) c[k] = form.elements[k].value.trim(); return nettoyer(c); }
function erreur(e) { console.error(e); $('erreur').textContent = expliquer(e); $('erreur').hidden = false; $('erreur').scrollIntoView({ block: 'center' }); }
form.addEventListener('submit', ev => { ev.preventDefault(); chercher(); });

function progres(phase, texte, part) { [...$('etapes-attente').children].forEach((li, i) => { li.className = i < phase ? 'fait' : i === phase ? 'encours' : ''; }); $('etat').textContent = texte; $('jauge').style.width = `${part}%`; }
async function chercher() {
  const c = etat.criteres = lire(); remplir(c);
  if (!c.zone) { form.elements.zone.focus(); return erreur(new Error('Choisis d’abord un secteur : un nom, ou un point sur la carte.')); }
  const moi = ++etat.course, garde = () => { if (moi !== etat.course) throw new Annule(); };
  try {
    montrer('attente'); $('duree').textContent = c.jours > 10 ? 'Séjour long : compte 10 à 20 minutes' : c.jours > 5 ? 'Compte 5 à 10 minutes' : 'Compte 2 à 5 minutes'; progres(0, 'Recherche du lieu', 4); const lieu = await chercherLieu(c.zone); garde();
    carte.setView([lieu.coord[1], lieu.coord[0]], 11);
    progres(0, 'Lecture des refuges, cols et accès par la route', 10); const zone = await chargerZone(lieu.coord, rayon(c)); garde(); etat.zone = zone;
    const suivre = t => { garde(); const n = +(t.match(/(\d+) étape/)?.[1] || 0); progres(1, t, n ? 18 + n * 65 / Math.max(24, c.jours * 4) : 18); };
    suivre('Préparation des étapes');
    const props = await (pret() ? concevoir : chercherSansIA)(zone, c, suivre); garde();
    for (const p of props) p.pays = lieu.pays; etat.propositions = props; etat.courant = null; montrerChoix();
  } catch (e) { if (!(e instanceof Annule) && moi === etat.course) { montrer('form'); erreur(e); } } finally { majCout(); }
}
$('annuler').addEventListener('click', () => { etat.course++; montrer('form'); });

// ---- Propositions ----
const chiffres = b => el('dl', { class: 'chiffres' }, [['Distance', `${km(b.km)} km`], ['Montée', `${nb(b.dplus)} m`], ['Marche', heures(b.heures)], ['Point haut', `${nb(b.max)} m`]].map(([t, d]) => el('div', {}, el('dt', {}, t), el('dd', {}, d))));
const caractere = b => b.partHaute == null ? null : el('ul', { class: 'caractere' }, [
  [`${Math.round(b.partHaute * 100)} % au-dessus de ${nb(b.seuil)} m`, b.partHaute < .5],
  [b.descentes ? `${b.descentes} redescente${b.descentes > 1 ? 's' : ''} en vallée` : b.partHaute ? 'Pas de redescente en vallée' : 'Reste en vallée', b.descentes || !b.partHaute],
  [`${Math.round(b.partBalisee * 100)} % sur de grands itinéraires`, b.partBalisee > .5], b.nuitMoyenne && [`Nuits vers ${nb(Math.round(b.nuitMoyenne / 50) * 50)} m`, false]].filter(Boolean).map(([x, bof]) => el('li', { class: bof ? 'bof' : null }, x)));
const alertes = l => l.length ? el('ul', { class: 'alerte' }, l.map(a => el('li', {}, (a.jour ? `J${a.jour} : ` : '') + a.texte))) : null;
const envoyerGpx = (t, j) => telecharger(`${nomFichier(t.nom)}${j == null ? '' : `_j${j + 1}`}.gpx`, gpx(t, j), 'application/gpx+xml');
function montrerChoix() {
  montrer('choix'); const n = etat.propositions.length; $('t-choix').textContent = n > 1 ? `${n} séjours là-haut` : 'Un séjour là-haut';
  $('liste').replaceChildren(...etat.zone.avertissements.map(a => el('p', { class: 'note' }, a)), ...etat.propositions.map((p, i) => el('div', { class: 'proposition', id: `p${i}`, onclick: ev => ev.target.closest('button') || voir(i) }, el('h2', {}, p.nom), p.accroche && el('p', {}, p.accroche), caractere(p.bilan), profil(p, false), chiffres(p.bilan),
    p.atouts.length ? el('ul', {}, p.atouts.map(a => el('li', {}, a))) : null, p.limites.length ? el('p', { class: 'note' }, 'Limites : ' + p.limites.join(' ')) : null, alertes(p.bilan.graves),
    el('div', { class: 'rang pleins' }, el('button', { type: 'button', class: 'principal', onclick: ev => choisir(i, ev.currentTarget) }, 'Voir la fiche'), el('button', { type: 'button', class: 'second', onclick: () => { voir(i); envoyerGpx(p); } }, 'Trace GPX')))));
  voir(0);
}
function voir(i) { etat.propositions.forEach((_, j) => $(`p${j}`)?.setAttribute('aria-current', String(i === j))); dessiner(etat.propositions[i]); }
async function choisir(i, bouton) {
  voir(i); const t = etat.propositions[i], c = etat.criteres, moi = ++etat.course; let f = ficheBase(t, c), souci = null; t.lu = etat.zone.lu;
  if (pret()) { const nom = bouton.textContent, tous = document.querySelectorAll('#liste button'); tous.forEach(b => { b.disabled = true; }); const dire = x => { bouton.textContent = `${x}…`; }; dire('Préparation');
    try { f = await rediger(t, etat.zone, c, dire); } catch (e) { souci = e; } finally { bouton.textContent = nom; tous.forEach(b => { b.disabled = false; }); majCout(); } }
  if (moi !== etat.course) return;
  etat.courant = t; etat.fiche = f; sauver(); montrerFiche(); if (souci) erreur(new Error(`${expliquer(souci)} Fiche de base affichée à la place.`));
}
function sauver() { const { etapes, ...r } = etat.courant; ecrire(localStorage, 'pm-fiche', JSON.stringify({ t: { ...r, etapes: etapes.map(e => ({ ...e, coords: e.coords.map(x => [+x[0].toFixed(6), +x[1].toFixed(6), Math.round(x[2])]) })) }, f: etat.fiche, c: etat.criteres })); }


// ---- Fiche ----
const SOL = { sentier: ['#2f7d3b', 'Sentier'], piste: ['#b8620a', 'Piste'], route: ['#6b7280', 'Route'], autre: ['#c3cbc5', 'Non renseigné'] };
const DIFF = { T1: ['#8fc1a0', 'T1'], T2: ['#4d9166', 'T2'], T3: ['#d08a1d', 'T3'], 'T4 et plus': ['#a32a1f', 'T4 et plus'], 'non renseigné': ['#c3cbc5', 'Non renseigné'] };
function repartition(o, def) { const s = Object.values(o).reduce((a, b) => a + b, 0); if (!s) return el('p', { class: 'note' }, 'Non renseigné sur la carte.'); const v = Object.entries(def).filter(([k]) => o[k] / s >= .005); return el('div', { class: 'bloc' }, el('div', { class: 'barre', 'aria-hidden': 'true' }, v.map(([k, [c]]) => el('i', { style: `flex:${o[k]} 0 0;background:${c}` }))), el('div', { class: 'legende' }, v.map(([k, [c, n]]) => el('span', {}, el('b', { style: `background:${c}` }), `${n} ${Math.round(o[k] / s * 100)} %`)))); }
const svg = (n, a, ...x) => { const e = document.createElementNS('http://www.w3.org/2000/svg', n); for (const k in a) e.setAttribute(k, a[k]); e.append(...x); return e; };
function profil(t, actif = true) {
  const W = 640, H = actif ? 230 : 150, g = 44, b = 24, h = 22, tot = t.bilan.km, lo = Math.floor(t.bilan.min / 200) * 200, hi = Math.ceil(t.bilan.max / 200) * 200 || lo + 200, X = k => g + k / tot * (W - g - 6), Y = z => H - b - (z - lo) / Math.max(1, hi - lo) * (H - b - h);
  const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'profil', role: 'img', 'aria-label': `Profil : de ${t.bilan.min} à ${t.bilan.max} m sur ${km(tot)} km` }), pas = hi - lo > 1600 ? 500 : 200, pts = [];
  for (let z = Math.ceil(lo / pas) * pas; z <= hi; z += pas) s.append(svg('line', { x1: g, x2: W - 6, y1: Y(z), y2: Y(z), stroke: '#cdd5ce' }), svg('text', { x: g - 6, y: Y(z) + 4, 'text-anchor': 'end' }, nb(z)));
  let base = 0; t.etapes.forEach((e, i) => { const d = cumul(e.coords), q = Math.max(1, Math.floor(e.coords.length / 220)); const p = e.coords.map((c, j) => ({ k: base + d[j] / 1000, c, j: i })).filter((_, j, a) => j % q === 0 || j === a.length - 1); pts.push(...p); const l = p.map(x => `${X(x.k).toFixed(1)},${Y(x.c[2]).toFixed(1)}`).join(' ');
    s.append(svg('polygon', { points: `${X(p[0].k)},${H - b} ${l} ${X(p.at(-1).k)},${H - b}`, fill: couleur(i), opacity: .16 }), svg('polyline', { points: l, fill: 'none', stroke: couleur(i), 'stroke-width': 2.5, 'stroke-linejoin': 'round' }), svg('text', { x: X((p[0].k + p.at(-1).k) / 2), y: 13, 'text-anchor': 'middle' }, `J${i + 1}`)); base += d.at(-1) / 1000; });
  s.append(svg('text', { x: g, y: H - 6 }, '0'), svg('text', { x: W - 6, y: H - 6, 'text-anchor': 'end' }, `${km(tot)} km`)); if (!actif) return s; const trait = svg('line', { y1: h, y2: H - b, stroke: '#1c2724', visibility: 'hidden' }), lecture = el('p', { id: 'lecture' }, 'Touche le profil pour repérer un point sur la carte.'); s.append(trait);
  const lire = ev => { const r = s.getBoundingClientRect(), k = Math.max(0, Math.min(tot, ((ev.clientX - r.left) / r.width * W - g) / (W - g - 6) * tot)); const p = pts.reduce((a, x) => Math.abs(x.k - k) < Math.abs(a.k - k) ? x : a); trait.setAttribute('x1', X(p.k)); trait.setAttribute('x2', X(p.k)); trait.setAttribute('visibility', 'visible'); lecture.textContent = `J${p.j + 1}, km ${km(p.k)}, ${nb(p.c[2])} m`; curseur.setLatLng([p.c[1], p.c[0]]).addTo(carte); };
  s.addEventListener('pointermove', lire); s.addEventListener('pointerdown', lire); return el('div', { class: 'bloc' }, s, lecture);
}
const web = (u, n) => /^https?:\/\//.test(u || '') ? el('a', { href: u, target: '_blank', rel: 'noopener noreferrer' }, n) : null;
const bloc = (titre, ...x) => el('section', { class: 'bloc' }, el('h2', {}, titre), ...x);
const source = (nom, ok, badge, texte, ...liens) => el('li', {}, el('strong', {}, nom), el('span', { class: ok ? 'badge' : 'badge doute' }, badge), el('small', {}, texte, ...liens.filter(Boolean).flatMap(l => [' ', l])));
function montrerFiche() {
  const t = etat.courant, f = etat.fiche, c = etat.criteres, nom = nomFichier(t.nom);
  const heberg = [...new Map(t.etapes.slice(0, -1).map(e => e.points.at(-1)).map(p => [p.id, p])).values()], tot = el('p', { class: 'total' }), ecart = el('p');
  const maj = () => { const s = total(f), d = c.budget - s; tot.textContent = `${nb(s)} €`; ecart.textContent = d >= 0 ? `Dans ton budget de ${nb(c.budget)} €, avec ${nb(d)} € de marge.` : `${nb(-d)} € au-dessus de ton budget de ${nb(c.budget)} €.`; ecart.className = d >= 0 ? 'note' : 'alerte'; };
  const ign = t.etapes.filter(e => e.altitudes === 'IGN').length, n = t.etapes.length, flou = Math.round((t.bilan.difficulte['non renseigné'] || 0) / Math.max(1, Object.values(t.bilan.difficulte).reduce((a, b) => a + b, 0)) * 100), debut = t.etapes[0].points[0], fin = t.etapes.at(-1).points.at(-1);
  const maps = p => web(`https://www.google.com/maps/search/?api=1&query=${p.coord[1]},${p.coord[0]}`, `Ouvrir ${p.nom} dans Maps`);
  const pans = [
    ['Aperçu', bloc('Profil', profil(t)), bloc('Terrain', el('h3', {}, 'Sol'), repartition(t.bilan.sol, SOL), el('h3', {}, 'Difficulté'), repartition(t.bilan.difficulte, DIFF), el('p', { class: 'note' }, `${km(t.bilan.repeteKm)} km parcourus deux fois. Échelle suisse de T1 (facile) à T6 (alpin).`)), bloc(t.bilan.estBoucle ? 'Départ et arrivée' : 'Accès', el('p', {}, maps(debut)), t.bilan.estBoucle ? null : el('p', {}, maps(fin)))],
    ['Étapes', ...t.etapes.map((e, i) => el('div', { class: 'jour', style: `--c:${couleur(i)}` }, el('h3', {}, el('b', {}, `J${i + 1}`), e.titre), el('p', {}, `${km(e.km)} km, ${nb(e.dplus)} m de montée, ${nb(e.dmoins)} m de descente, ${heures(e.heures)}. De ${nb(e.min)} à ${nb(e.max)} m.`), alertes(e.alertes), el('dl', { class: 'detail' }, [['Terrain', f.etapes[i].terrain], ['Pause', f.etapes[i].pause], ['Repli', f.etapes[i].repli]].filter(x => x[1]).map(([a, b]) => el('div', {}, el('dt', {}, a), el('dd', {}, b)))), el('div', { class: 'rang' }, el('button', { type: 'button', class: 'second', onclick: () => cadrer(i) }, 'Voir sur la carte'), el('button', { type: 'button', class: 'second', onclick: () => envoyerGpx(t, i) }, `GPX du J${i + 1}`))))],
    ['Budget', el('div', { class: 'bloc' }, el('h2', {}, 'Par personne'), tot, ecart), el('table', {}, el('thead', { class: 'cache' }, el('tr', {}, el('th', {}, 'Poste'), el('th', {}, 'Montant'))), el('tbody', {}, f.budget.map(l => el('tr', {}, el('td', {}, l.poste, el('small', {}, `${l.estime ? 'Estimé. ' : ''}${l.base} `, web(l.url, 'Source'))), el('td', { class: 'n' }, el('input', { type: 'number', min: 0, inputmode: 'numeric', value: l.montant, 'aria-label': `Montant en euros : ${l.poste}`, oninput: ev => { l.montant = Math.max(0, Number(ev.target.value) || 0); maj(); sauver(); } }), ' €')))))],
    ['Sac', el('div', { class: 'listes' }, f.materiel.map(m => el('div', {}, el('h3', {}, m.nom), el('ul', { class: 'coches' }, m.objets.map(o => el('li', {}, el('label', {}, el('input', { type: 'checkbox' }), o)))))))],
    ['Sécurité et sources', bloc('À confirmer avant de partir', el('ul', { class: 'coches' }, f.verifier.map(r => el('li', {}, el('label', {}, el('input', { type: 'checkbox' }), r))))), bloc('Sécurité', el('ul', {}, f.risques.map(r => el('li', {}, r)))),
      heberg.length ? bloc('Hébergements', el('ul', { class: 'sources' }, heberg.map(p => source(p.nom, p.recoupe, p.recoupe ? '2 sources' : 'À confirmer', [p.alt && `${nb(p.alt)} m`, p.places && `${p.places} places`, p.tel, p.etat].filter(Boolean).join(', '), web(p.site, 'Site'), web(p.fiche, 'refuges.info'))))) : null,
      bloc('Fiabilité des données', el('ul', { class: 'sources' },
        source('Tracé', true, 'Calculé', `Sur les sentiers d'OpenStreetMap, par BRouter.${t.lu ? ` Données lues le ${new Date(t.lu).toLocaleDateString('fr-FR')}.` : ''}`),
        source('Altitudes', ign === n, ign === n ? 'IGN' : ign ? `IGN sur ${ign} jour${ign > 1 ? 's' : ''}` : 'Satellite', ign === n ? 'Modèle officiel RGE ALTI.' : 'Hors de France, relief satellite : la montée peut varier de 5 à 10 %.'),
        source('Difficulté', flou < 20, flou < 20 ? 'Renseignée' : `${flou} % inconnus`, 'Cotation des contributeurs OpenStreetMap.'),
        source('Câbles, via ferrata, passages délicats', false, 'À confirmer', 'Seuls les passages recensés sont détectés. Demande aux refuges.'),
        source('Neige, fermetures, places', false, 'À confirmer', 'Aucune carte ouverte ne les donne en temps réel.')), el('p', { class: 'note' }, "Personne n'a vérifié cette trace sur le terrain. Compare-la avec une carte officielle.")),
      f.sources.length ? bloc('Pages consultées', el('ul', {}, f.sources.map(s => el('li', {}, web(s.url, s.titre))))) : null]];
  const onglets = pans.map(([n2], i) => el('button', { type: 'button', role: 'tab', id: `o${i}`, 'aria-controls': `pan${i}`, onclick: () => ouvrir(i) }, n2));
  const corps = pans.map(([, ...x], i) => el('div', { class: 'pan', role: 'tabpanel', id: `pan${i}`, 'aria-labelledby': `o${i}` }, ...x));
  const barre = el('div', { class: 'onglets', role: 'tablist' }, onglets);
  function ouvrir(i, defile = true) { onglets.forEach((o, j) => { o.setAttribute('aria-selected', String(i === j)); o.tabIndex = i === j ? 0 : -1; corps[j].hidden = i !== j; }); if (defile) { const p = $('panneau'), large = p.scrollHeight > p.clientHeight + 1 && getComputedStyle(p).overflowY === 'auto', y = corps[i].getBoundingClientRect().top - barre.offsetHeight - (large ? p.getBoundingClientRect().top : 56 + document.querySelector('.cadre-carte').offsetHeight); if (y < 0) (large ? p : window).scrollBy(0, y); onglets[i].scrollIntoView({ inline: 'center', block: 'nearest' }); } }
  barre.addEventListener('keydown', ev => { const d = { ArrowRight: 1, ArrowLeft: -1 }[ev.key]; if (!d) return; const i = (onglets.indexOf(document.activeElement) + d + onglets.length) % onglets.length; ouvrir(i); onglets[i].focus(); });
  $('vue-fiche').replaceChildren(el('header', { class: 'bloc' }, el('h1', {}, t.nom), el('p', {}, f.resume), caractere(t.bilan), chiffres(t.bilan), alertes(t.bilan.graves), el('button', { type: 'button', class: 'lien', onclick: () => print() }, 'Imprimer ou enregistrer en PDF')), barre, ...corps,
    el('div', { class: 'export' }, el('button', { type: 'button', class: 'principal', id: 'dl-gpx', onclick: () => envoyerGpx(t) }, 'Trace GPX'), el('button', { type: 'button', class: 'second', id: 'dl-kml', onclick: () => telecharger(`${nom}.kml`, kml(t), 'application/vnd.google-earth.kml+xml') }, 'Google Earth')));
  maj(); ouvrir(0, false); montrer('fiche'); dessiner(t);
}

// ---- Discussion ----
const bulle = (texte, moi) => { $('fil').append(el('div', { class: `bulle${moi ? ' moi' : ''}` }, texte)); $('fil').scrollTop = 1e6; };
$('form-chat').addEventListener('submit', async ev => {
  ev.preventDefault(); const m = $('message').value.trim(); const envoi = ev.target.querySelector('button'); if (!m || envoi.disabled) return;
  bulle(m, true); $('message').value = '';
  envoi.disabled = true; envoi.textContent = 'Lecture…'; $('erreur').hidden = true;
  try { const r = await etat.conversation.envoyer(m, lire()); const neuf = Object.fromEntries(Object.entries(r.criteres).filter(([, v]) => v != null)); etat.criteres = nettoyer({ ...lire(), ...neuf }); remplir(etat.criteres); bulle(r.message); }
  catch (e) { $('message').value = m; erreur(e); } finally { envoi.disabled = false; envoi.textContent = 'Envoyer'; majCout(); }
});
$('message').addEventListener('keydown', ev => { if (ev.key === 'Enter' && !ev.shiftKey && matchMedia('(pointer:fine)').matches) { ev.preventDefault(); $('form-chat').requestSubmit(); } });
function majCout() { if (!conso.dollars) return; $('cout').hidden = false; $('cout').textContent = `IA utilisée depuis l'ouverture : environ ${conso.dollars.toLocaleString('fr-FR', { maximumFractionDigits: 2, minimumFractionDigits: 2 })} $${conso.recherches ? `, plus ${conso.recherches} recherches web facturées à part` : ''}.`; }

// ---- Réglages ----
for (const [id, m] of Object.entries(MODELES)) $('modele').append(el('option', { value: id }, m.nom));
function appliquer() {
  const cle = lireStock(sessionStorage, 'pm-cle') || lireStock(localStorage, 'pm-cle'), m = lireStock(localStorage, 'pm-modele') || 'claude-opus-5-6', k = lireStock(localStorage, 'pm-ign');
  configurer(cle, m); $('cle').value = cle || ''; $('garder').checked = !!lireStock(localStorage, 'pm-cle'); $('modele').value = m; $('cle-ign').value = k || ''; $('chat').hidden = !cle; $('sans-cle').hidden = !!cle;
  if (cle && !$('fil').childElementCount) bulle('Raconte-moi ton projet : où, combien de jours, refuge ou tente, et ton budget.');
  if (scan) { choixFonds.removeLayer(scan); scan.remove(); scan = null; } if (k) { scan = L.tileLayer(ign('GEOGRAPHICALGRIDSYSTEMS.MAPS.SCAN25TOUR', 'jpeg', k), { maxNativeZoom: 16, maxZoom: 18, attribution: '© IGN SCAN 25' }); choixFonds.addBaseLayer(scan, 'SCAN 25 IGN (ta clé)'); }
}
for (const id of ['ouvrir-reglages', 'ajouter-cle']) $(id).addEventListener('click', () => $('reglages').showModal());
$('form-reglages').addEventListener('submit', () => { const cle = $('cle').value.trim() || null, g = $('garder').checked; ecrire(sessionStorage, 'pm-cle', cle); ecrire(localStorage, 'pm-cle', g ? cle : null); ecrire(localStorage, 'pm-modele', $('modele').value); ecrire(localStorage, 'pm-ign', $('cle-ign').value.trim() || null); appliquer(); });
$('effacer').addEventListener('click', () => { for (const s of [sessionStorage, localStorage]) for (const k of ['pm-cle', 'pm-ign']) ecrire(s, k, null); appliquer(); $('reglages').close(); });
$('reprendre').addEventListener('click', () => { try { const { t, f, c } = JSON.parse(lireStock(localStorage, 'pm-fiche')); etat.courant = t; etat.fiche = f; etat.criteres = nettoyer(c); remplir(etat.criteres); montrerFiche(); } catch { erreur(new Error("La dernière fiche n'est plus lisible.")); } });
history.replaceState({ vue: 'form' }, ''); remplir(etat.criteres); appliquer();
try { const d = JSON.parse(lireStock(localStorage, 'pm-fiche')); if (d) { $('nom-dernier').textContent = d.t.nom; $('reprendre').hidden = false; } } catch { /* ancienne fiche illisible */ }
