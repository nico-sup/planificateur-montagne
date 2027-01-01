// La carte, ses fonds et ses calques. Les données s'affichent directement dessus.
import { image, photo, reseauFaible } from './reserve.js';
import { brancherFiche } from './fiche-carte.js';
import { precision } from './toit.js';
import L from 'leaflet';
import { CouchePente, FIABLE, morceauxFiables, morceauxRaides, NIVEAU_TRAIT, partFiable, PENTES, PENTES_ETE, RAIDEUR } from './calques.js';
import { morceauxNiveaux, NIVEAUX, partNiveaux } from './sections.js';
import { jourDe } from './calendrier.js';
import { CoucheRelief } from './couche-relief.js';
import { couleur, gpxPlanB, nomFichier, reperes, telecharger } from './export.js';
import { cumul, heures, presDe } from './geo.js';
import { projeter } from './terrain.js';
import { TITRES } from './planb.js';
import { vueSpot } from './spot-vue.js';
import { reserver } from './resa.js';
import { liensLieu } from './lieu-maps.js';
import { jauges, virgule } from './refuge-vue.js';
import { NIVEAUX_AVALANCHE } from './risques.js';
import { panneauCalques } from './calques-vue.js';
import { saisonDe } from './parcours.js';
import { calqueAvalanche, TEINTES } from './avalanche-carte.js';
import { $, dire, ecrire, el, km, lireStock, nb, pc, picto, web } from './ui.js';

const large = matchMedia('(min-width:960px)');
export const carte = L.map('carte', { zoomControl: false, zoomSnap: .5, attributionControl: true }).setView([45.6, 7.0], 8);
brancherFiche(carte, src => { if (!src || !gMarque.hasLayer(src)) fermerPortion(); panneau.ouvrir(false); }); carte.attributionControl.setPrefix(false); { const c = carte.attributionControl.getContainer(); c.addEventListener('click', e => { if (!e.target.closest('a')) c.classList.toggle('ouverte'); }); } L.control.scale({ imperial: false, position: 'bottomleft' }).addTo(carte); if (large.matches) L.control.zoom({ position: 'bottomright' }).addTo(carte);
// Chaque morceau de carte est lu sur l'appareil d'abord : préparé pour un séjour, ou déjà vu depuis moins de 30 jours. Un morceau sorti de l'écran n'est plus téléchargé.
const CoucheGardee = L.TileLayer.extend({
  options: { updateWhenZooming: false }, // pas de téléchargement des niveaux traversés pendant un zoom
  initialize(u, o) { L.TileLayer.prototype.initialize.call(this, u, o); this.on('tileunload', e => e.tile.arret?.abort()); },
  createTile(c, fait) {
    const i = document.createElement('img'), arret = i.arret = new AbortController(); i.alt = ''; let local = null; i.onload = () => { URL.revokeObjectURL(local); this._tileOnLoad(fait, i); }; i.onerror = e => this._tileOnError(fait, i, e);
    image(this.getTileUrl(c), { prepare: true, arret: arret.signal }).then(b => { if (!arret.signal.aborted) i.src = local = URL.createObjectURL(b); }, e => { if (!arret.signal.aborted) this._tileOnError(fait, i, e); }); return i;
  },
  // Leaflet croit finie une image qui n'a pas encore d'adresse : les morceaux de l'ancien niveau sont arrêtés ici.
  _abortLoading() { for (const [k, t] of Object.entries(this._tiles)) if (t.coords.z !== this._tileZoom && !t.loaded) { t.el.arret?.abort(); t.el.remove(); delete this._tiles[k]; this.fire('tileabort', { tile: t.el, coords: t.coords }); } },
}), couche = (u, o) => new CoucheGardee(u, o);
const ign = (couche, fmt, prive) => `https://data.geopf.fr/${prive ? 'private/' : ''}wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=${couche}&STYLE=normal&FORMAT=image/${fmt}&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}${prive ? `&apikey=${encodeURIComponent(prive)}` : ''}`;
const FONDS = {
  topo: ['Topo', 'Monde entier', couche('https://a.tile.opentopomap.org/{z}/{x}/{y}.png', { className: 'fond-carte', maxNativeZoom: 17, maxZoom: 18, attribution: '© contributeurs OpenStreetMap, SRTM | OpenTopoMap (CC-BY-SA)' })],
  ign: ['Plan IGN', 'France', couche(ign('GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2', 'png'), { className: 'fond-carte', maxZoom: 18, attribution: '© IGN Géoplateforme' })],
  photo: ['Photos IGN', 'France, vue du ciel', couche(ign('ORTHOIMAGERY.ORTHOPHOTOS', 'jpeg'), { maxZoom: 18, attribution: '© IGN Géoplateforme' })],
  suisse: ['Swisstopo', 'Suisse et bordures', couche('https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.pixelkarte-farbe/default/current/3857/{z}/{x}/{y}.jpeg', { className: 'fond-carte', maxZoom: 18, attribution: '© swisstopo' })],
};
// Pentes officielles, plus fines que notre calcul, mais vides hors du pays : à lire avec la légende.
const PENTES_OFFICIELLES = { fr: ['IGN', 'France', couche(ign('GEOGRAPHICALGRIDSYSTEMS.SLOPES.MOUNTAIN', 'png'), { bounds: [[41.3, -5.2], [51.1, 9.6]], opacity: .6, zIndex: 6, minZoom: 10, maxNativeZoom: 17, maxZoom: 18, attribution: '© IGN Géoplateforme' })], ch: ['swisstopo', 'Suisse', couche('https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.hangneigung-ueber_30/default/current/3857/{z}/{x}/{y}.png', { bounds: [[45.8, 5.9], [47.85, 10.5]], opacity: .6, zIndex: 6, minZoom: 10, maxNativeZoom: 17, maxZoom: 18, attribution: '© swisstopo' })] };
FONDS.relief = ['Relief', 'Marche sans réseau', new CoucheRelief()];
let fond = 'topo', manuel = false; FONDS.topo[2].addTo(carte);
export function choisirFond(k, parMoi = false) { if (!FONDS[k] || (manuel && !parMoi)) return; FONDS[fond][2].remove(); fond = k; if (k === 'relief') FONDS.relief[2].options.local = false; FONDS[k][2].addTo(carte).bringToBack(); manuel ||= parMoi; if (dessous) { dessous = false; rates = 0; if (k !== 'relief') FONDS.relief[2].remove(); } listerFonds(); }
// Plus de réseau, ou serveur de cartes en panne : le relief se glisse dessous et remplit les trous. Les morceaux préparés à l'avance restent visibles.
let rates = 0, dessous = false;
const renfort = oui => { if (oui === dessous) return; dessous = oui; const c = FONDS.relief[2]; c.options.local = oui && reseauFaible(); if (oui) { if (fond !== 'relief') c.addTo(carte).bringToBack(); } else if (fond !== 'relief') c.remove(); };
for (const [k, [, , c]] of Object.entries(FONDS)) if (k !== 'relief') { c.on('tileload', () => { rates = 0; }); c.on('tileerror', () => { if (fond !== k || dessous || ++rates < (navigator.onLine ? 8 : 3)) return; renfort(true); dire(navigator.onLine ? 'Ce fond de carte répond mal : le relief prend le relais' : 'Sans réseau : le relief prend le relais'); }); }
addEventListener('online', () => { rates = 0; renfort(false); FONDS[fond][2].redraw(); });
export const fondPays = pays => choisirFond({ fr: 'ign', ch: 'suisse', li: 'suisse' }[pays] || 'topo');
export function cleIgn(k) { if (FONDS.scan) { if (fond === 'scan') choisirFond('ign', true); delete FONDS.scan; } if (k) FONDS.scan = ['SCAN 25', 'France, ta clé IGN', L.tileLayer(ign('GEOGRAPHICALGRIDSYSTEMS.MAPS.SCAN25TOUR', 'jpeg', k), { className: 'fond-carte', maxNativeZoom: 16, maxZoom: 18, attribution: '© IGN SCAN 25' })]; listerFonds(); }
function listerFonds() { $('liste-fonds').replaceChildren(...Object.entries(FONDS).map(([k, [n, s]]) => el('button', { type: 'button', 'aria-pressed': String(k === fond), onclick: () => { choisirFond(k, true); } }, el('strong', {}, n), el('small', {}, s)))); }

// ---- Calques ----
const pente = new CouchePente(), penteEte = new CouchePente({ echelle: PENTES_ETE }), dessin = L.layerGroup().addTo(carte), gSpots = L.layerGroup(), gPhotos = L.layerGroup(), gRefuges = L.layerGroup(), gPlanB = L.layerGroup(), gRisques = L.layerGroup(), gPentes = L.layerGroup(), gMarque = L.layerGroup().addTo(carte);
const actifs = new Set((lireStock(localStorage, 'pm-calques') ?? 'spots,photos').split(',').filter(Boolean)); let sejour = null, contexte = {};
const CALQUES = [['pente', 'Pente', 'pente'], ['avalanche', 'Avalanche', 'neige'], ['niveau', 'Difficulté', 'niveau'], ['fiable', 'Fiabilité', 'fiable'], ['raideur', 'Raideur', 'raideur'], ['spots', 'Beaux spots', 'spot'], ['photos', 'Photos', 'photo'], ['refuges', 'Refuges', 'refuge'], ['planb', 'Plan B', 'planb'], ['risques', 'Risques', 'alerte'], ['officielles', 'Pentes officielles', 'pente']];
// Ces trois-là ne dépendent d'aucun séjour : ils servent sur toutes les cartes, dans le panneau « Calques ».
const PARTOUT = ['pente', 'avalanche', 'officielles'], avalanche = calqueAvalanche(carte, () => appliquer()), panneau = panneauCalques({ actifs, basculer, possible: k => k !== 'officielles' || gPentes.getLayers().length > 0 });
// La saison des calques : celle choisie sur « Carte », celle du jour ailleurs. Un séjour garde l'échelle de la neige, comme sa vue en relief.
let saisonCarte = saisonDe(new Date()); const saisonIci = () => (document.body.dataset.vue === 'carte' ? saisonCarte : saisonDe(new Date())), enEte = () => !sejour && saisonIci() === 'ete';
export const fermerCalques = () => panneau.ouvrir(false);
export function choisirSaison(s) { saisonCarte = s; appliquer(); }
const puces = Object.fromEntries(CALQUES.map(([k, n, p]) => [k, el('button', { type: 'button', class: 'calque', 'aria-pressed': 'false', 'data-calque': k, onclick: () => basculer(k) }, picto(p, 20), el('span', {}, n))]));
$('calques').append(...Object.values(puces));
// Une journée à la fois, et la trace qu'on efface pour lire le vrai sentier sur la carte topo. Ni l'un ni l'autre n'est gardé : un séjour s'ouvre toujours entier.
let seule = null, visible = true; const barreJours = $('jours-carte'), montre = j => seule == null || seule === j;
const puceTrace = el('button', { type: 'button', class: 'calque', id: 'puce-trace', 'aria-pressed': 'true', hidden: true, onclick: () => montrerTrace(!visible) }, picto('trace', 20), el('span', {}, 'Trace')); $('calques').prepend(puceTrace);
export function montrerTrace(oui) { if (oui === visible) return; visible = oui; if (!oui) for (const k of LIGNES) actifs.delete(k); appliquer(); tracer(); }
export function isoler(j, cadre = true) { if (!sejour) return; seule = j; fermerPortion(); gMarque.clearLayers(); tracer(); montrerSpots(sejour); montrerPlansB(sejour); montrerRisques(sejour); if (cadre) cadrer(sejour, j); }
export const jourSeul = () => seule;
export function toutMontrer() { visible = true; if (seule != null) isoler(null, false); else { appliquer(); tracer(); } }
function listerJours() {
  const n = sejour?.etapes.length || 0; barreJours.hidden = n < 2; puceTrace.hidden = !sejour; puceTrace.setAttribute('aria-pressed', String(visible)); if (n < 2) return barreJours.replaceChildren();
  const b = (j, texte, nom) => el('button', { type: 'button', class: 'calque', 'aria-pressed': String(seule === j), 'aria-label': nom, style: j == null ? null : `--c:${couleur(j)}`, onclick: () => isoler(j) }, j == null ? null : el('i', { 'aria-hidden': 'true' }), texte), haut = barreJours.scrollLeft;
  barreJours.replaceChildren(b(null, 'Tout', 'Montrer tout le séjour'), ...sejour.etapes.map((e, j) => b(j, `J${j + 1}`, `Montrer seulement le jour ${j + 1}, ${e.titre}`))); barreJours.scrollLeft = haut;
}
// Trois façons de colorer la trace : une seule à la fois.
const LIGNES = ['niveau', 'fiable', 'raideur'];
export function basculer(k, etat = !actifs.has(k)) {
  if (etat) actifs.add(k); else actifs.delete(k); if (etat && LIGNES.includes(k)) { visible = true; for (const x of LIGNES) if (x !== k) actifs.delete(x); }
  ecrire(localStorage, 'pm-calques', [...actifs].join()); appliquer(); if (LIGNES.includes(k)) tracer();
  if (etat && ['pente', 'officielles'].includes(k) && carte.getZoom() < 11) carte.setZoom(11);
}
const RAPPEL = ete => el('p', { class: 'rappel' }, ete ? 'S’il reste de la neige, lis le bulletin d’avalanche.' : 'Ne remplace pas le bulletin d’avalanche.');
function appliquer() {
  listerJours();
  for (const [k] of CALQUES) puces[k].setAttribute('aria-pressed', String(actifs.has(k))); panneau.maj(saisonIci());
  const ete = enEte(); (ete ? pente : penteEte).remove();
  for (const [k, g] of [['pente', ete ? penteEte : pente], ['spots', gSpots], ['photos', gPhotos], ['refuges', gRefuges], ['planb', gPlanB], ['risques', gRisques], ['officielles', gPentes], ['avalanche', avalanche.g]]) if (actifs.has(k) && (PARTOUT.includes(k) || sejour)) g.addTo(carte); else g.remove();
  for (const k of ['fiable', 'raideur', 'spots', 'photos', 'refuges']) puces[k].hidden = !sejour; puces.niveau.hidden = !sejour?.etapes.some(e => e.traits?.length); puces.planb.hidden = !sejour?.planB; puces.risques.hidden = !gRisques.getLayers().length; puces.officielles.hidden = !gPentes.getLayers().length; $('ouvrir-3d').hidden = !sejour; $('ma-position').hidden = !sejour || document.body.dataset.vue !== 'fiche';
  const vus = sejour?.etapes.filter((e, j) => montre(j)), l = [], cle = (c, t, tiret, court) => el('li', {}, el('i', { style: tiret ? `background:repeating-linear-gradient(90deg,${c} 0 ${tiret}px,transparent ${tiret}px ${tiret + 4}px)` : `background:${c}` }), el('span', { class: court ? 'long' : null }, t), court ? el('span', { class: 'court' }, court) : null);
  const bloc = (k, nom, ...c) => l.push(el('div', { class: 'bloc-calque' }, el('div', {}, el('strong', {}, nom), ...c), el('button', { type: 'button', class: 'eteindre', 'data-eteindre': k, 'aria-label': `Éteindre : ${nom}`, onclick: () => basculer(k, false) }, picto('fermer', 16))));
  if (sejour && !visible) l.push(el('div', {}, el('strong', {}, 'Trace masquée'), el('small', {}, 'Tu vois le sentier de la carte. Touche « Trace » pour la remettre.')));
  if (actifs.has('pente')) bloc('pente', 'Pente du terrain', el('ul', {}, (ete ? PENTES_ETE : PENTES).map(([, c, t, , k]) => cle(c, t, 0, k))), el('small', {}, carte.getZoom() < 11 ? 'Rapproche-toi pour la voir.' : 'Maille de 25 m : une petite barre rocheuse peut manquer.'), actifs.has('avalanche') ? null : RAPPEL(ete));
  if (actifs.has('avalanche')) { const e = avalanche.etat(); bloc('avalanche', 'Avalanche, bulletin du jour', el('ul', {}, NIVEAUX_AVALANCHE.map((n, i) => cle(TEINTES[i], i ? `${i}, ${n.toLowerCase()}` : 'Inconnu', 0, i ? String(i) : '?'))), e ? el('p', { class: 'rappel' }, e) : null, el('p', { class: 'rappel' }, 'Sans couleur : niveau inconnu. Lis le bulletin complet.'), el('small', {}, 'Niveau le plus haut du massif. Touche un chiffre pour le détail.')); }
  if (sejour && actifs.has('niveau')) { const f = partNiveaux(vus); l.push(el('div', {}, el('strong', {}, 'Difficulté du chemin'), f ? el('ul', {}, NIVEAUX.map((n, i) => cle(n.couleur, `${n.signe} ${n.nom}, ${pc(f[i])}`, [0, 0, 9, 3][i]))) : null, el('small', {}, f ? 'Cotation de la carte, ou estimation d’après la pente. Par temps sec, sans neige.' : 'Non mesurée pour ce séjour.'))); }
  if (sejour && actifs.has('fiable')) { const f = partFiable(vus); l.push(el('div', {}, el('strong', {}, 'Fiabilité du chemin'), f ? el('ul', {}, [2, 1, 0].map(k => cle(FIABLE[k][0], `${FIABLE[k][1]}, ${pc(f.parts[k])}`, [3, 9, 0][k]))) : null, el('small', {}, f ? 'Qualité de la description sur OpenStreetMap, pas l’état du sentier.' : 'Non mesurée pour ce séjour.'))); }
  if (sejour && actifs.has('raideur')) l.push(el('div', {}, el('strong', {}, 'Raideur du chemin'), el('ul', {}, RAIDEUR.map(([, c, t, k]) => cle(c, t, 0, k)))));
  if (sejour?.planB && actifs.has('planb')) { const b = sejour.planB.flat(); l.push(el('div', {}, el('strong', {}, 'Plan B'), b.length ? el('ul', {}, cle('var(--encre)', 'En pointillés : touche un tracé pour le détail', 5, 'Touche un pointillé')) : null, el('small', {}, b.length ? 'Mêmes règles de sécurité que la trace. À vérifier sur place.' : 'Aucun plan B sûr trouvé sur la carte. Reviens par où tu es venu.'))); }
  if (actifs.has('officielles') && gPentes.getLayers().length) { const p = paysPentes().map(k => PENTES_OFFICIELLES[k]); bloc('officielles', `Pentes de 30° et plus, ${p.map(x => x[0]).join(' et ')}`, el('small', {}, `Du jaune (30°) au violet (45° et plus). Carte vide hors de ${p.map(x => (x[1] === 'Suisse' ? 'la Suisse' : 'la France')).join(' et ')} : cela ne veut pas dire plat.`), actifs.has('avalanche') || actifs.has('pente') ? null : RAPPEL()); }
  if (sejour && actifs.has('risques') && gRisques.getLayers().length) l.push(el('div', {}, el('strong', {}, 'Risques connus'), el('ul', {}, cle('#c42a3b', 'Sentier signalé fermé', 5, 'Fermé'), cle('#1f6f8b', 'Déviation', 5), cle('#8a4b12', 'Éboulement ou glissement passé', 0, 'Éboulement')), el('small', {}, 'Seulement ce qui est déclaré.')));
  $('legende').replaceChildren(...l); $('legende').hidden = !l.length;
}
// De loin, les spots deviennent de simples points pour ne pas cacher la trace.
const echelle = () => $('carte').classList.toggle('loin', carte.getZoom() < 13);
carte.on('zoomend', () => { echelle(); if (actifs.has('pente')) appliquer(); }); carte.on('moveend', () => { if (actifs.has('avalanche')) appliquer(); });

// ---- Dessin d'un séjour ----
export const curseur = L.circleMarker([0, 0], { radius: 8, color: '#16211b', weight: 3, fillColor: '#ffd95e', fillOpacity: 1, interactive: false });
const ll = c => [c[1], c[0]];
export const pastille = (classe, contenu, t = 30) => L.divIcon({ className: '', html: el('span', { class: `pastille ${classe}` }, contenu), iconSize: [t, t], iconAnchor: [t / 2, t / 2], popupAnchor: [0, -t / 2] });
function infos(p, role, nuit) {
  const r = ['refuge', 'cabane', 'camping', 'gite', 'bivouac'].includes(p.type) ? reserver(p, { ...contexte, nuit })[0] : null;
  return el('div', { class: 'bulle-carte' }, el('strong', {}, p.nom), el('span', {}, [role, p.alt && `${nb(p.alt)} m`, p.places && `${p.places} places`].filter(Boolean).join(', ')), p.notes ? jauges(p.notes) : null, r ? web(r.url, r.texte, 'fort') || el('a', { href: r.url, class: 'fort' }, r.texte) : null, /^(Départ|Arrivée|Nuit)/.test(role) ? null : boutonPassage(p), el('div', { class: 'liens-lieu' }, ...liensLieu(p)));
}
function tracer() {
  dessin.clearLayers(); gDoutes.clearLayers(); if (!sejour) return; const mode = LIGNES.find(k => actifs.has(k)), F = { niveau: [morceauxNiveaux, x => [NIVEAUX[x.k].couleur, NIVEAU_TRAIT[x.k], NIVEAUX[x.k].nom + (x.estime ? ' (estimé)' : '')]], fiable: [morceauxFiables, x => [FIABLE[x.k][0], FIABLE[x.k][2], FIABLE[x.k][1]]], raideur: [morceauxRaides, x => [RAIDEUR[x.k][1], null, RAIDEUR[x.k][2]]] }[mode];
  const vus = [...sejour.etapes.entries()].filter(([i]) => montre(i)); if (visible) for (const [, e] of vus) L.polyline(e.coords.map(ll), { color: '#fff', weight: 9, opacity: .9, interactive: false }).addTo(dessin);
  if (visible) for (const [i, e] of vus) {
    const m = F?.[0](e), nom = el('span', {}, `J${i + 1} ${e.titre}`);
    if (!m) L.polyline(e.coords.map(ll), { color: couleur(i), weight: 5 }).bindTooltip(nom, { sticky: true }).addTo(dessin);
    else for (const x of m) { const [c, tirets, texte] = F[1](x); L.polyline(x.coords.map(ll), { color: c, weight: 5.5, dashArray: tirets }).bindTooltip(el('span', {}, `J${i + 1}, ${texte.toLowerCase()}`), { sticky: true }).addTo(dessin); }
  }
  vus.forEach(([j, e]) => L.polyline(e.coords.map(ll), { color: '#000', weight: 26, opacity: 0, bubblingMouseEvents: false }).on('click', ev => ouvrirPortion(j, [ev.latlng.lng, ev.latlng.lat])).addTo(dessin)); montrerDoutes();
  const sur = seule == null ? null : sejour.etapes[seule], ici = p => !sur || sur.points.some(q => q.id === p.id) || presDe(p.coord, sur.coords, 150);
  for (const { p, role } of reperes(sejour)) { if (!ici(p)) continue; const n = role.match(/^Nuit (\d+)/)?.[1], bout = /Départ|Arrivée/.test(role); L.marker(ll(p.coord), { icon: n ? pastille('nuit', n, 32) : bout ? pastille('bout', role === 'Arrivée' ? 'A' : 'D', 32) : pastille('col', p.type === 'col' ? picto('col', 16) : '', 24), title: `${role} : ${p.nom}`, zIndexOffset: n || bout ? 500 : 0 }).bindPopup(() => infos(p, role, n ? jourDe(sejour, n - 1) : 0)).addTo(dessin); }
}
// Un appui sur la trace dit ce qui attend là, et par où passer si ça ne passe pas.
let toucher = null; export const surTrace = f => { toucher = f; };
const gDoutes = L.layerGroup().addTo(carte), feuille = $('portion'); let portionOuverte = null;
// Le panneau du bas laisse la carte visible : la portion et son détour y sont déjà dessinés.
function ouvrirPortion(j, p) {
  const e = sejour?.etapes[j]; if (!e || !toucher) return; carte.closePopup(); const v = projeter(p, e.coords).m / 1000, poser = () => {
    const x = toucher(j, v); if (!x) return; const haut = portionOuverte ? feuille.scrollTop : 0; portionOuverte = { refaire: poser }; feuille.replaceChildren(el('button', { type: 'button', class: 'rond', 'aria-label': 'Fermer', onclick: fermerPortion }, picto('fermer')), x.vue); feuille.hidden = false; feuille.scrollTop = haut; document.body.classList.add('sur-portion');
    const bas = feuille.getBoundingClientRect(); if (x.lignes) souligner(x.lignes, bas); else { gMarque.clearLayers(); L.circleMarker(ll(p), { radius: 9, color: '#fff', weight: 3, fillColor: '#2136d1', fillOpacity: 1, interactive: false }).addTo(gMarque); if (!large.matches) { const q = carte.latLngToContainerPoint(ll(p)), libre = carte.getSize().y - bas.height - 50; if (q.y > libre) carte.panBy([0, q.y - libre + 40]); } }
  }; if (!large.matches && !document.body.classList.contains('carte-pleine')) { plein(true); setTimeout(poser, 80); } else poser();
}
export function fermerPortion() { if (!portionOuverte) return false; portionOuverte = null; feuille.hidden = true; feuille.replaceChildren(); document.body.classList.remove('sur-portion'); gMarque.clearLayers(); return true; }
// Les portions assez longues pour compter sont marquées d'un « ! », même sans calque.
export function montrerDoutes() {
  gDoutes.clearLayers(); if (!sejour) return; sejour.etapes.forEach((e, j) => { if (montre(j)) for (const x of e.doutes || []) { if (x.court || x.m < 150) continue; const d = cumul(e.coords), m = (x.km0 + x.km1) * 500, i = Math.max(0, d.findIndex(v => v >= m)), p = e.coords[i]; L.marker(ll(p), { icon: pastille(x.dur > x.flou ? 'doute dur' : 'doute', '!', 26), title: `J${j + 1}, km ${x.km0.toFixed(1).replace('.', ',')} : portion ${x.dur > x.flou ? 'délicate' : 'à vérifier'}`, zIndexOffset: 300 }).on('click', () => ouvrirPortion(j, p)).addTo(gDoutes); } }); portionOuverte?.refaire();
}
// Plans B : ce qu'on fait si l'orage, la neige ou la fatigue s'en mêlent.
export const detailB = p => [p.km > .15 ? `${km(p.km)} km, ${nb(p.dplus)} m de montée, ${nb(p.dmoins)} m de descente, ${heures(p.heures)}` : 'Au bord du chemin', p.km0 > .1 && `à partir du km ${km(p.km0)}`].filter(Boolean).join(', ');
export const nomB = p => (p.type === 'bas' ? p.nom : `${p.nom}${precision(p)}`);
export const gpxB = (t, p) => telecharger(`${nomFichier(t.nom)}_j${p.jour}_plan_b_${nomFichier(p.type === 'bas' ? 'par_le_bas' : p.nom)}.gpx`, gpxPlanB(p, `J${p.jour}, plan B : ${p.nom}`), 'application/gpx+xml');
function montrerPlansB(t) {
  gPlanB.clearLayers();
  for (const p of (t.planB || []).flat()) {
    if (!montre(p.jour - 1)) continue;
    const bulle = () => el('div', { class: 'bulle-carte' }, el('strong', {}, `J${p.jour}, plan B : ${TITRES[p.type].toLowerCase()}`), el('span', {}, nomB(p)), el('span', {}, `${detailB(p)}.`), p.alertes?.length ? el('span', {}, p.alertes.map(a => a.texte).join('. ')) : null, p.coords.length > 1 ? el('button', { type: 'button', class: 'second', onclick: () => gpxB(t, p) }, 'Trace GPX') : null);
    if (p.coords.length > 1) { const l = p.coords.map(ll); L.polyline(l, { color: '#fff', weight: 8, opacity: .85, interactive: false }).addTo(gPlanB); L.polyline(l, { color: couleur(p.jour - 1), weight: 4.5, dashArray: '1 9' }).bindPopup(bulle).addTo(gPlanB); L.polyline(l, { color: '#000', weight: 24, opacity: 0 }).bindPopup(bulle).addTo(gPlanB); }
    const fin = p.point?.coord || p.coords.at(-1); if (fin && p.type !== 'bas') L.marker(ll(fin), { icon: pastille('repli', picto(p.type === 'sortie' ? 'lieu' : 'refuge', 16), 28), title: `Plan B du J${p.jour} : ${p.nom}` }).bindPopup(bulle).addTo(gPlanB);
  }
}
// Sentiers fermés et mouvements de terrain connus près de la trace. Une fermeture sur le chemin s'affiche sans qu'on la demande.
const paysPentes = () => ['fr', 'ch'].filter(k => !sejour || sejour?.risques?.etapes.some(x => x[k]) || sejour?.pays === k);
export function montrerRisques(t) {
  if (t !== sejour) return; gRisques.clearLayers(); gPentes.clearLayers(); for (const k of paysPentes()) gPentes.addLayer(PENTES_OFFICIELLES[k][2]); if (!t) return appliquer(); const vus = new Set();
  (t.risques?.etapes || []).forEach((x, j) => { if (!montre(j)) return;
    for (const f of x.fermetures?.l || []) { if (vus.has(f.id)) continue; vus.add(f.id); if (f.sur) actifs.add('risques'); const c = f.fermee ? '#c42a3b' : '#1f6f8b', bulle = () => el('div', { class: 'bulle-carte' }, el('strong', {}, `${f.fermee ? 'Sentier fermé' : 'Déviation'} : ${f.titre}`), el('span', {}, [f.motif, f.duree].filter(Boolean).join(', ')), f.texte ? el('span', {}, f.texte) : null, el('span', {}, 'Source : Suisse Rando, cantons, OFROU, swisstopo')); for (const q of f.lignes) { L.polyline(q.map(ll), { color: '#fff', weight: 9, opacity: .85, interactive: false }).addTo(gRisques); L.polyline(q.map(ll), { color: c, weight: 5, dashArray: f.fermee ? '2 9' : '10 8' }).bindPopup(bulle).addTo(gRisques); } }
    for (const q of x.terrain?.l || []) { const k = `${q.type}${q.coord}`; if (vus.has(k)) continue; vus.add(k); L.circleMarker(ll(q.coord), { radius: 8, color: '#fff', weight: 2, fillColor: '#8a4b12', fillOpacity: 1 }).bindPopup(() => el('div', { class: 'bulle-carte' }, el('strong', {}, q.type[0].toUpperCase() + q.type.slice(1)), q.lieu ? el('span', {}, q.lieu) : null, el('span', {}, `${q.an ? `En ${q.an}, à` : 'À'} ${q.ecart} m du chemin. Position parfois approximative.`), el('span', {}, 'Source : Géorisques, BRGM'))).addTo(gRisques); }
  }); appliquer();
}
const marqueurs = new Map();
// Ouvre un spot sur la carte, avec ses photos.
export function ouvrirSpot(s) { const m = marqueurs.get(s); if (!m) return; basculer('spots', true); carte.setView(ll(s.coord), Math.max(14, carte.getZoom()), { animate: false }); m.openPopup(); }
export function montrerSpots(t) {
  marqueurs.clear(); gSpots.clearLayers(); gPhotos.clearLayers(); gRefuges.clearLayers();
  // La bulle est construite une seule fois par ouverture : la redessiner ne relance pas la recherche de photos.
  for (const s of t.spots || []) { if (s.jour && !montre(s.jour - 1)) continue; let vue = null; const m = L.marker(ll(s.coord), { icon: pastille(s.type === 'eau' ? 'eau' : 'spot', picto(s.type, 17), 30), title: s.nom }).bindPopup(() => vue ??= vueSpot(s, () => m.getPopup()?.isOpen() && m.getPopup().update(), s.type === 'eau' ? null : boutonPassage(s)), { minWidth: s.type === 'eau' ? 180 : 250, maxWidth: 290 }).on('popupclose', () => { vue = null; }).addTo(gSpots); marqueurs.set(s, m); }
  for (const f of (t.photos || []).flatMap((x, j) => (Array.isArray(x) && !montre(j) ? [] : x)).filter(Boolean)) L.marker(ll(f.coord), { icon: pastille('vignette', photo(el('img', { alt: '' }), f.vignette), 46), title: f.nom, zIndexOffset: 200 }).bindPopup(() => el('div', { class: 'bulle-carte photo' }, photo(el('img', { alt: f.nom }), f.vignette), el('strong', {}, f.nom), el('span', {}, `${f.auteur}, ${f.licence}`), web(f.page, 'Voir la photo en grand', 'fort')), { minWidth: 230 }).addTo(gPhotos);
  for (const p of t.autour || []) if (seule == null || presDe(p.coord, t.etapes[seule].coords, 2500)) L.marker(ll(p.coord), { icon: pastille('repli', picto('refuge', 16), 28), title: p.nom }).bindPopup(() => infos(p, { refuge: 'Refuge', cabane: 'Cabane non gardée', camping: 'Camping', gite: 'Gîte' }[p.type] || p.type, 0)).addTo(gRefuges);
}
// Points de passage choisis : toujours visibles, au-dessus du reste.
const gPassages = L.layerGroup().addTo(carte); let passerPar = null;
export const surPassage = f => { passerPar = f; };
const boutonPassage = p => (passerPar ? el('button', { type: 'button', class: 'second', onclick: () => { carte.closePopup(); passerPar(p); } }, 'Passer par ici') : null);
// Nuits choisies sur le formulaire, et refuges proposés quand on choisit sur la carte.
const gNuits = L.layerGroup().addTo(carte), gLits = L.layerGroup().addTo(carte);
export function montrerNuits(liste) { gNuits.clearLayers(); for (const x of liste) if (x.coord) L.marker(ll(x.coord), { icon: pastille('nuit', `N${x.n}`, 32), title: `Nuit ${x.n} : ${x.nom}`, zIndexOffset: 650 }).bindPopup(() => el('div', { class: 'bulle-carte' }, el('strong', {}, x.nom), el('span', {}, `Nuit ${x.n}`))).addTo(gNuits); }
export function montrerLits(liste, n, choisir) { gLits.clearLayers(); for (const x of liste) L.marker(ll(x.coord), { icon: pastille(x.bien ? 'refuge-choix' : 'hors', picto(x.type === 'camping' || x.type === 'bivouac' ? 'camping' : 'refuge', 17), 34), title: x.nom, zIndexOffset: x.bien ? 400 : 100 }).bindPopup(() => el('div', { class: 'bulle-carte' }, el('strong', {}, x.nom), el('span', {}, x.detail), el('span', {}, x.trajet), el('button', { type: 'button', class: 'principal', onclick: () => { carte.closePopup(); choisir(x); } }, `Dormir ici la nuit ${n}`)), { minWidth: 220 }).addTo(gLits); }
export function montrerPassages(liste, retirer) { gPassages.clearLayers(); liste.forEach((p, i) => L.marker(ll(p.coord), { icon: pastille('passage', String(i + 1), 32), title: `Passage ${i + 1} : ${p.nom}`, zIndexOffset: 600 }).bindPopup(() => el('div', { class: 'bulle-carte' }, el('strong', {}, p.nom), el('span', {}, `Point de passage ${i + 1}`), el('button', { type: 'button', class: 'second', onclick: () => { carte.closePopup(); retirer(i); } }, 'Retirer'))).addTo(gPassages)); }
// Un appui sur la carte d'un séjour déjà tracé : on demande avant d'ajouter.
// Lieu cherché par son nom : la carte s'y rend, un repère le montre, et la fiche du bas dit quoi en faire. Rien n'est ajouté au séjour sans appui.
let repereLieu = null;
export function quitterLieu() { repereLieu?.remove(); repereLieu = null; $('lieu-cherche').hidden = true; }
export function allerVoir(p, actions) {
  quitterLieu(); carte.closePopup(); const pt = ll(p.coord); carte.setView(pt, Math.max(/sommet|col|refuge|lac|gare/.test(p.type) ? 14 : 12, carte.getZoom()), { animate: false });
  repereLieu = L.marker(pt, { icon: pastille('bout', picto('lieu', 18), 36), title: p.nom, interactive: false, zIndexOffset: 700 }).addTo(carte);
  $('lieu-cherche').replaceChildren(el('div', { class: 'tete-lieu' }, el('div', {}, el('strong', {}, p.nom), p.detail ? el('span', {}, p.detail) : null), el('button', { type: 'button', class: 'rond', 'aria-label': 'Fermer', onclick: quitterLieu }, picto('fermer', 18))),
    el('div', { class: 'choix-lieu' }, ...actions.map(([nom, faire], i) => el('button', { type: 'button', class: i ? 'second' : 'principal', 'aria-label': `${nom} : ${p.nom}`, onclick: () => { quitterLieu(); faire(p); } }, nom)))); $('lieu-cherche').hidden = false;
}
export const proposerPassage = p => L.popup({ minWidth: 200 }).setLatLng(ll(p.coord)).setContent(el('div', { class: 'bulle-carte' }, el('strong', {}, p.nom), boutonPassage(p))).openOn(carte);
// Les refuges du secteur, avec leur note écrite sur la carte.
const gNotes = L.layerGroup().addTo(carte);
export function montrerNotes(liste, choisi = null, ouvrir = () => {}) {
  gNotes.clearLayers(); const m = liste.map((p, i) => L.marker(ll(p.coord), { icon: L.divIcon({ className: '', html: el('span', { class: `pastille chiffre${p.atteignable ? '' : ' hors'}` }, p.notes.note == null ? '?' : virgule(p.notes.note)), iconSize: [42, 28], iconAnchor: [21, 14], popupAnchor: [0, -14] }), title: p.notes.note == null ? `${p.nom}, pas assez d’informations pour noter` : `${p.nom}, ${virgule(p.notes.note)} sur 10`, zIndexOffset: 400 - i * 10 }).bindPopup(() => el('div', { class: 'bulle-carte' }, el('strong', {}, p.nom), el('span', {}, [p.alt && `${nb(p.alt)} m`, p.places && `${p.places} places`].filter(Boolean).join(', ')), jauges(p.notes), el('button', { type: 'button', class: 'second', onclick: () => ouvrir(i) }, 'Voir le détail')), { minWidth: 220 }).addTo(gNotes));
  if (!liste.length) return; carte.invalidateSize(); if (choisi == null) carte.fitBounds(liste.map(p => ll(p.coord)), { padding: [40, 40], maxZoom: 13, animate: false }); else { carte.setView(ll(liste[choisi].coord), 14, { animate: false }); setTimeout(() => m[choisi].openPopup(), 60); }
}
// Le thème change : les repères sont redessinés, y compris ceux des calques masqués.
document.addEventListener('theme', () => { tracer(); if (sejour) { montrerSpots(sejour); montrerPlansB(sejour); } });
export function dessiner(t, ctx = {}, cadre = true) { fermerPortion(); if (cadre || !t || seule >= t.etapes.length) { seule = null; visible = true; } gNotes.clearLayers(); gMarque.clearLayers(); sejour = t; contexte = ctx; tracer(); if (t) { montrerSpots(t); montrerPlansB(t); } montrerRisques(t); if (t && cadre) { carte.invalidateSize(); cadrer(t); } }
// Un passage, ou son chemin bis, mis en avant le temps de l'étudier.
export function souligner(l, boite = null) {
  gMarque.clearLayers(); for (const x of l) { const p = x.coords.map(ll); L.polyline(p, { color: '#fff', weight: 12, opacity: .95, interactive: false }).addTo(gMarque); L.polyline(p, { color: x.couleur, weight: 6.5, dashArray: x.tirets || null, bubblingMouseEvents: false }).bindTooltip(el('span', {}, x.texte), { sticky: true }).addTo(gMarque); if (x.croix) L.marker(p[Math.floor(p.length / 2)], { icon: pastille('ferme', '×', 28), title: x.texte, zIndexOffset: 700 }).bindPopup(el('span', {}, x.texte)).addTo(gMarque); }
  carte.fitBounds(l.flatMap(x => x.coords.map(ll)), { paddingTopLeft: [large.matches && boite ? boite.width + 50 : 36, large.matches ? 36 : boite ? 44 : 200], paddingBottomRight: [large.matches ? 150 : 40, !large.matches && boite ? boite.height + 34 : 60], maxZoom: 15, animate: false });
}
export function cadrer(t, jour, plus = []) { const p = [...(jour == null ? t.etapes : [t.etapes[jour]]).flatMap(e => e.coords.map(ll)), ...plus.map(ll)]; const pleine = document.body.classList.contains('carte-pleine'); carte.fitBounds(p, { paddingTopLeft: [28, large.matches ? 28 : pleine ? 200 : 64], paddingBottomRight: [large.matches ? 150 : pleine ? 78 : 28, 36], animate: false }); }

// Ma position : le point, sa précision, et le trait le plus court vers la trace si l'on s'en écarte.
const gMoi = L.layerGroup().addTo(carte); carte.createPane('moi').style.zIndex = 450; // toujours au-dessus du chemin parcouru
export function montrerMoi(p, precision = 0, proche = null, hors = false) {
  gMoi.clearLayers(); if (!p) return; const c = hors ? '#c92a2a' : '#1c63c4'; if (precision > 15) L.circle(ll(p), { radius: precision, color: c, weight: 1, fillColor: c, fillOpacity: .12, interactive: false, pane: 'moi' }).addTo(gMoi); if (proche) L.polyline([ll(p), ll(proche)], { color: c, weight: 4, dashArray: '2 9', interactive: false, pane: 'moi' }).addTo(gMoi);
  L.circleMarker(ll(p), { radius: 9, color: '#fff', weight: 4, fillColor: c, fillOpacity: 1, interactive: false, pane: 'moi' }).addTo(gMoi);
}

// Le chemin vraiment marché pendant l'activité du jour, sous le point de position.
const gParcouru = L.layerGroup().addTo(carte); carte.createPane('parcouru').style.zIndex = 440; // au-dessus de la trace, même redessinée
export function montrerParcouru(l) { gParcouru.clearLayers(); for (const x of l || []) { const p = x.map(ll); L.polyline(p, { color: '#16211b', weight: 7, opacity: .9, interactive: false, pane: 'parcouru' }).addTo(gParcouru); L.polyline(p, { color: '#ffd95e', weight: 4, interactive: false, pane: 'parcouru' }).addTo(gParcouru); } }

// ---- Commandes de la carte ----
export function plein(oui) { if (!oui) { fermerPortion(); quitterLieu(); carte.closePopup(); } document.body.classList.toggle('carte-pleine', oui); $('plein').replaceChildren(picto(oui ? 'reduire' : 'plein')); $('plein').setAttribute('aria-label', oui ? 'Réduire la carte' : 'Agrandir la carte'); carte.invalidateSize(); if (oui && carte._popup?.isOpen()) carte._popup.update(); }
$('plein').append(picto('plein')); $('ouvrir-fonds').append(picto('fond'));
$('plein').addEventListener('click', () => { plein(!document.body.classList.contains('carte-pleine')); if (sejour) cadrer(sejour, seule); });
for (const b of panneau.boutons) b.addEventListener('click', () => { const oui = !panneau.ouvert(); if (oui) { carte.closePopup(); fermerPortion(); } panneau.ouvrir(oui); });
// Changer d'écran referme le panneau et remet les calques à la saison de cet écran.
new MutationObserver(() => { panneau.ouvrir(false); appliquer(); }).observe(document.body, { attributes: true, attributeFilter: ['data-vue'] });
new ResizeObserver(() => carte.invalidateSize()).observe($('carte'));
listerFonds(); montrerRisques(null); echelle();
