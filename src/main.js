import L from 'leaflet';
import { chargerZone, chercherLieu } from './services.js';
import { chercherSansIA, DEFAUT, nettoyer } from './planner.js';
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
const etat = { criteres: { ...DEFAUT }, zone: null, propositions: [], courant: null, fiche: null, conversation: new Conversation(), occupe: false };

// ---- Carte ----
const carte = L.map('carte', { zoomControl: true, scrollWheelZoom: true }).setView([45.6, 7.0], 8);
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
  carte.invalidateSize(); carte.fitBounds(bornes, { padding: [24, 24] });
}

// ---- Formulaire ----
const form = $('criteres');
function remplir(c) { for (const [k, v] of Object.entries(c)) { const ch = form.elements[k]; if (!ch) continue; if (ch.type === 'checkbox') ch.checked = v; else if (k === 'rythme') ch.value = [...ch.options].map(o => o.value).sort((a, b) => Math.abs(a - v) - Math.abs(b - v))[0]; else ch.value = v; } }
function lire() { const c = {}; for (const k of Object.keys(DEFAUT)) { const ch = form.elements[k]; c[k] = ch.type === 'checkbox' ? ch.checked : ch.value.trim(); } return nettoyer(c); }
function occuper(texte) { etat.occupe = !!texte; $('etat').hidden = !texte; $('etat').textContent = texte ? texte + (/sentiers/.test(texte) ? '. Le serveur public peut être lent, garde la page ouverte.' : '') : ''; $('chercher').disabled = !!texte; for (const b of document.querySelectorAll('[data-attend]')) b.disabled = !!texte; if (texte) $('erreur').hidden = true; }
function erreur(e) { console.error(e); $('erreur').textContent = expliquer(e); $('erreur').hidden = false; $('erreur').scrollIntoView({ block: 'nearest' }); }
form.addEventListener('submit', ev => { ev.preventDefault(); if (!etat.occupe) chercher(); });

async function chercher() {
  const c = etat.criteres = lire(); remplir(c);
  if (!c.zone) { form.elements.zone.focus(); return erreur(new Error('Indique une zone : un village, un col ou un sommet.')); }
  try {
    $('choix').hidden = true; $('fiche').hidden = true;
    occuper('Recherche du lieu'); const lieu = await chercherLieu(c.zone);
    carte.setView([lieu.coord[1], lieu.coord[0]], 11);
    occuper('Lecture des refuges, cols et accès'); etat.zone = await chargerZone(lieu.coord, c.rayonKm);
    let props;
    if (pret()) props = await concevoir(etat.zone, c, occuper);
    else props = await chercherSansIA(etat.zone, c, occuper);
    etat.propositions = props; montrerChoix();
  } catch (e) { erreur(e); } finally { occuper(null); majCout(); }
}
const chiffres = b => el('dl', { class: 'chiffres' }, [['Distance', `${km(b.km)} km`], ['Montée', `${nb(b.dplus)} m`], ['Marche', heures(b.heures)], ['Point haut', `${nb(b.max)} m`], ['Point bas', `${nb(b.min)} m`]].map(([t, d]) => el('div', {}, el('dt', {}, t), el('dd', {}, d))));
const alertes = l => l.length ? el('ul', { class: 'alerte', style: 'padding-left:1.9rem' }, l.map(a => el('li', {}, (a.jour ? `J${a.jour} : ` : '') + a.texte))) : null;
function montrerChoix() {
  $('liste').replaceChildren(...etat.zone.avertissements.map(a => el('p', { class: 'note' }, a)), ...etat.propositions.map((p, i) => el('div', { class: 'proposition', id: `p${i}` }, el('h3', {}, p.nom), p.accroche && el('p', {}, p.accroche), chiffres(p.bilan),
    p.atouts.length ? el('ul', {}, p.atouts.map(a => el('li', {}, a))) : null, p.limites.length ? el('p', { class: 'note' }, 'Limites : ' + p.limites.join(' ')) : null, alertes(p.bilan.graves),
    el('div', { class: 'rang' }, el('button', { type: 'button', class: 'second', onclick: () => voir(i) }, 'Voir sur la carte'), el('button', { type: 'button', class: 'principal', 'data-attend': true, onclick: () => choisir(i) }, 'Créer la fiche')))));
  $('choix').hidden = false; voir(0); $('choix').scrollIntoView({ block: 'start' });
}
function voir(i) { etat.propositions.forEach((_, j) => $(`p${j}`)?.setAttribute('aria-current', String(i === j))); dessiner(etat.propositions[i]); }
async function choisir(i) {
  voir(i); const t = etat.propositions[i], c = etat.criteres; etat.courant = t; etat.fiche = ficheBase(t, c);
  if (pret()) try { occuper('Préparation de la fiche'); etat.fiche = await rediger(t, etat.zone, c, occuper); } catch (e) { erreur(new Error(`${expliquer(e)} Fiche de base affichée à la place.`)); } finally { occuper(null); majCout(); }
  sauver(); montrerFiche(true);
}
function sauver() { const { etapes, ...r } = etat.courant; ecrire(localStorage, 'pm-fiche', JSON.stringify({ t: { ...r, etapes: etapes.map(e => ({ ...e, coords: e.coords.map(x => [+x[0].toFixed(6), +x[1].toFixed(6), Math.round(x[2])]) })) }, f: etat.fiche, c: etat.criteres })); }

// ---- Fiche ----
const SOL = { sentier: ['#2f7d3b', 'Sentier'], piste: ['#b8620a', 'Piste'], route: ['#6b7280', 'Route'], autre: ['#c3cbc5', 'Non renseigné'] };
const DIFF = { T1: ['#8fc1a0', 'T1'], T2: ['#4d9166', 'T2'], T3: ['#d08a1d', 'T3'], 'T4 et plus': ['#a32a1f', 'T4 et plus'], 'non renseigné': ['#c3cbc5', 'Non renseigné'] };
function repartition(o, def) { const s = Object.values(o).reduce((a, b) => a + b, 0); if (!s) return el('p', { class: 'note' }, 'Non renseigné sur la carte.'); const v = Object.entries(def).filter(([k]) => o[k] / s >= .005); return el('div', { class: 'bloc' }, el('div', { class: 'barre', 'aria-hidden': 'true' }, v.map(([k, [c]]) => el('i', { style: `flex:${o[k]} 0 0;background:${c}` }))), el('div', { class: 'legende' }, v.map(([k, [c, n]]) => el('span', {}, el('b', { style: `background:${c}` }), `${n} ${Math.round(o[k] / s * 100)} %`)))); }
const svg = (n, a, ...x) => { const e = document.createElementNS('http://www.w3.org/2000/svg', n); for (const k in a) e.setAttribute(k, a[k]); e.append(...x); return e; };
function profil(t) {
  const W = 640, H = 230, g = 44, b = 24, h = 22, tot = t.bilan.km, lo = Math.floor(t.bilan.min / 200) * 200, hi = Math.ceil(t.bilan.max / 200) * 200 || lo + 200, X = k => g + k / tot * (W - g - 6), Y = z => H - b - (z - lo) / Math.max(1, hi - lo) * (H - b - h);
  const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'profil', role: 'img', 'aria-label': `Profil : de ${t.bilan.min} à ${t.bilan.max} m sur ${km(tot)} km` }), pas = hi - lo > 1600 ? 500 : 200, pts = [];
  for (let z = Math.ceil(lo / pas) * pas; z <= hi; z += pas) s.append(svg('line', { x1: g, x2: W - 6, y1: Y(z), y2: Y(z), stroke: '#cdd5ce' }), svg('text', { x: g - 6, y: Y(z) + 4, 'text-anchor': 'end' }, nb(z)));
  let base = 0; t.etapes.forEach((e, i) => { const d = cumul(e.coords), q = Math.max(1, Math.floor(e.coords.length / 220)); const p = e.coords.map((c, j) => ({ k: base + d[j] / 1000, c, j: i })).filter((_, j, a) => j % q === 0 || j === a.length - 1); pts.push(...p); const l = p.map(x => `${X(x.k).toFixed(1)},${Y(x.c[2]).toFixed(1)}`).join(' ');
    s.append(svg('polygon', { points: `${X(p[0].k)},${H - b} ${l} ${X(p.at(-1).k)},${H - b}`, fill: couleur(i), opacity: .16 }), svg('polyline', { points: l, fill: 'none', stroke: couleur(i), 'stroke-width': 2.5, 'stroke-linejoin': 'round' }), svg('text', { x: X((p[0].k + p.at(-1).k) / 2), y: 13, 'text-anchor': 'middle' }, `J${i + 1}`)); base += d.at(-1) / 1000; });
  s.append(svg('text', { x: g, y: H - 6 }, '0'), svg('text', { x: W - 6, y: H - 6, 'text-anchor': 'end' }, `${km(tot)} km`)); const trait = svg('line', { y1: h, y2: H - b, stroke: '#1c2724', visibility: 'hidden' }), lecture = el('p', { id: 'lecture' }, 'Touche le profil pour repérer un point sur la carte.'); s.append(trait);
  const lire = ev => { const r = s.getBoundingClientRect(), k = Math.max(0, Math.min(tot, ((ev.clientX - r.left) / r.width * W - g) / (W - g - 6) * tot)); const p = pts.reduce((a, x) => Math.abs(x.k - k) < Math.abs(a.k - k) ? x : a); trait.setAttribute('x1', X(p.k)); trait.setAttribute('x2', X(p.k)); trait.setAttribute('visibility', 'visible'); lecture.textContent = `J${p.j + 1}, km ${km(p.k)}, ${nb(p.c[2])} m`; curseur.setLatLng([p.c[1], p.c[0]]).addTo(carte); };
  s.addEventListener('pointermove', lire); s.addEventListener('pointerdown', lire); return el('div', { class: 'bloc' }, s, lecture);
}
const web = (u, n) => /^https?:\/\//.test(u || '') ? el('a', { href: u, target: '_blank', rel: 'noopener noreferrer' }, n) : null;
const bloc = (titre, ...x) => el('section', { class: 'bloc' }, el('h2', {}, titre), ...x);
function montrerFiche(defiler) {
  const t = etat.courant, f = etat.fiche, c = etat.criteres, nom = nomFichier(t.nom);
  const heberg = [...new Map(t.etapes.slice(0, -1).map(e => e.points.at(-1)).map(p => [p.id, p])).values()], tot = el('td', { class: 'n' }), ecart = el('p');
  const maj = () => { const s = total(f), d = c.budget - s; tot.textContent = `${nb(s)} €`; ecart.textContent = d >= 0 ? `Dans ton budget de ${nb(c.budget)} €, avec ${nb(d)} € de marge.` : `${nb(-d)} € au-dessus de ton budget de ${nb(c.budget)} €.`; ecart.className = d >= 0 ? '' : 'alerte'; };
  $('fiche').replaceChildren(
    el('header', { class: 'bloc' }, el('h2', {}, t.nom), el('p', {}, f.resume), chiffres(t.bilan), alertes(t.bilan.graves),
      el('div', { class: 'rang actions' }, el('button', { type: 'button', class: 'principal', id: 'dl-kml', onclick: () => telecharger(`${nom}.kml`, kml(t), 'application/vnd.google-earth.kml+xml') }, 'Fichier Google Earth (KML)'), el('button', { type: 'button', class: 'second', id: 'dl-gpx', onclick: () => telecharger(`${nom}.gpx`, gpx(t), 'application/gpx+xml') }, 'GPX pour la montre'), el('button', { type: 'button', class: 'second', onclick: () => print() }, 'Imprimer ou PDF')),
      el('p', { class: 'note actions' }, 'Dans Google Earth sur le web : Fichier, puis importer le KML. Sur téléphone, ouvre le fichier avec l’app Google Earth.')),
    bloc('Profil', profil(t)),
    bloc('Terrain', el('h3', {}, 'Sol'), repartition(t.bilan.sol, SOL), el('h3', {}, 'Difficulté des sentiers'), repartition(t.bilan.difficulte, DIFF), el('p', { class: 'note' }, `${km(t.bilan.repeteKm)} km parcourus deux fois. Échelle suisse, d'après OpenStreetMap.`)),
    bloc('Jour par jour', t.etapes.map((e, i) => el('div', { class: 'jour', style: `--c:${couleur(i)}` }, el('h3', {}, `J${i + 1} : ${e.titre}`), el('p', {}, `${km(e.km)} km, ${nb(e.dplus)} m de montée, ${nb(e.dmoins)} m de descente, ${heures(e.heures)}. De ${nb(e.min)} à ${nb(e.max)} m.`), alertes(e.alertes), el('dl', { class: 'detail' }, [['Terrain', f.etapes[i].terrain], ['Pause', f.etapes[i].pause], ['Repli', f.etapes[i].repli]].filter(x => x[1]).map(([a, b]) => el('div', {}, el('dt', {}, a), el('dd', {}, b))))))),
    heberg.length ? bloc('Hébergements', el('ul', {}, heberg.map(p => el('li', {}, el('strong', {}, p.nom), [p.alt && `${nb(p.alt)} m`, p.places && `${p.places} places`, p.tel, p.etat].filter(Boolean).map(x => `, ${x}`).join(''), ' ', web(p.site, 'Site'), p.site && p.fiche ? ' ' : '', web(p.fiche, 'Fiche refuges.info'))))) : '',
    bloc('Budget par personne', el('div', { class: 'defile' }, el('table', {}, el('thead', {}, el('tr', {}, el('th', {}, 'Poste'), el('th', { class: 'n' }, 'Montant (€)'))), el('tbody', {}, f.budget.map(l => el('tr', {}, el('td', {}, l.poste, el('small', {}, `${l.estime ? 'Estimé. ' : ''}${l.base} `, web(l.url, 'Source'))), el('td', { class: 'n' }, el('input', { type: 'number', min: 0, inputmode: 'numeric', value: l.montant, 'aria-label': `Montant : ${l.poste}`, oninput: ev => { l.montant = Math.max(0, Number(ev.target.value) || 0); maj(); sauver(); } }))))), el('tfoot', {}, el('tr', {}, el('td', {}, 'Total'), tot)))), ecart),
    bloc('Matériel', el('div', { class: 'listes' }, f.materiel.map(m => el('div', {}, el('h3', {}, m.nom), el('ul', { class: 'coches' }, m.objets.map(o => el('li', {}, el('label', {}, el('input', { type: 'checkbox' }), o)))))))),
    bloc('Sécurité', el('ul', {}, f.risques.map(r => el('li', {}, r)))),
    bloc('À vérifier avant de partir', el('ul', { class: 'coches' }, f.verifier.map(r => el('li', {}, el('label', {}, el('input', { type: 'checkbox' }), r)))), el('p', { class: 'note' }, "La trace est calculée sur la carte, personne ne l'a vérifiée sur le terrain. Compare-la avec une carte officielle et appelle les refuges.")),
    f.sources.length ? bloc('Sources', el('ul', {}, f.sources.map(s => el('li', {}, web(s.url, s.titre))))) : '');
  maj(); $('fiche').hidden = false; dessiner(t); if (defiler) $('fiche').scrollIntoView({ block: 'start' });
}

// ---- Discussion ----
const bulle = (texte, moi) => { $('fil').append(el('div', { class: `bulle${moi ? ' moi' : ''}` }, texte)); $('fil').scrollTop = 1e6; };
$('form-chat').addEventListener('submit', async ev => {
  ev.preventDefault(); const m = $('message').value.trim(); if (!m || etat.occupe) return;
  bulle(m, true); $('message').value = '';
  try { occuper('L’IA lit ton message'); const r = await etat.conversation.envoyer(m, lire()); const neuf = Object.fromEntries(Object.entries(r.criteres).filter(([, v]) => v != null)); etat.criteres = nettoyer({ ...lire(), ...neuf }); remplir(etat.criteres); bulle(r.message); }
  catch (e) { $('message').value = m; erreur(e); } finally { occuper(null); majCout(); }
});
$('message').addEventListener('keydown', ev => { if (ev.key === 'Enter' && !ev.shiftKey && matchMedia('(pointer:fine)').matches) { ev.preventDefault(); $('form-chat').requestSubmit(); } });
function majCout() { if (!conso.dollars) return; let p = $('cout'); if (!p) { p = el('p', { id: 'cout', class: 'note' }); $('sejour').append(p); } p.textContent = `IA utilisée depuis l'ouverture : environ ${conso.dollars.toLocaleString('fr-FR', { maximumFractionDigits: 2, minimumFractionDigits: 2 })} $${conso.recherches ? `, plus ${conso.recherches} recherches web facturées à part` : ''}.`; }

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
$('reprendre').addEventListener('click', () => { try { const { t, f, c } = JSON.parse(lireStock(localStorage, 'pm-fiche')); etat.courant = t; etat.fiche = f; etat.criteres = nettoyer(c); remplir(etat.criteres); montrerFiche(true); } catch { erreur(new Error("La dernière fiche n'est plus lisible.")); } });
remplir(etat.criteres); appliquer(); $('reprendre').hidden = !lireStock(localStorage, 'pm-fiche');
