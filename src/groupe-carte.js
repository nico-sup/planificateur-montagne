// Le groupe sur la carte : chacun à sa dernière position connue, avec son fil. Une position ancienne est grisée, jamais montrée comme du direct.
import L from 'leaflet';
import { carte } from './carte.js';
import { pointVu } from './direct.js';
import { couleursDe, fraisDe, grappes, initiales, lireFil } from './groupe.js';
import { el } from './ui.js';
const ll = ([lon, lat]) => [lat, lon], COULEURS = ['#0f6f86', '#a92a1f', '#0b6b4c', '#7a3fb0', '#7a5200', '#97185f', '#26302b', '#c2410c'], gTrace = L.layerGroup().addTo(carte), gFils = L.layerGroup().addTo(carte), gGens = L.layerGroup().addTo(carte), marques = new Map();
// Le bleu est réservé à ma propre position. Les couleurs sont réparties dans le groupe : deux personnes ne se confondent pas.
let parPersonne = new Map(); export const repartir = uids => { parPersonne = couleursDe(uids, COULEURS.length); };
export const couleurDe = uid => COULEURS[parPersonne.get(uid) ?? couleursDe([uid], COULEURS.length).get(uid)];
export function montrerTrace(jours) { gTrace.clearLayers(); jours.forEach((l, i) => { if (l.length < 2) return; const p = l.map(ll); L.polyline(p, { color: '#fff', weight: 8, opacity: .9, interactive: false }).addTo(gTrace); L.polyline(p, { color: i % 2 ? '#5b2ea6' : '#2437c9', weight: 4.5 }).bindTooltip(el('span', {}, `Jour ${i + 1}`), { sticky: true }).addTo(gTrace); }); }
// Chacun a sa pastille, son prénom, et l'âge de sa position dès qu'elle n'est plus fraîche. Ceux qui marchent ensemble se rangent côte à côte, au-dessus de leur point.
let vus = null; const large = matchMedia('(min-width:960px)'), MAX = 4;
export function montrerGens(liste, texte) { vus = { liste, texte }; dessinerGens(); }
const grise = f => f.etat === 'ancien', court = f => f.texte.replace('il y a ', '');
function icone(g) {
  const noms = g.map(({ x, f }) => (f.etat === 'direct' ? x.prenom : `${x.prenom}, ${court(f)}`)), html = el('div', { class: 'gens' }, el('span', { class: 'gens-noms' }, g.length > MAX ? `${g.length} personnes` : noms.map(n => el('span', {}, n))), el('div', { class: 'gens-rang' }, g.slice(0, MAX).map(({ x, f }) => el('span', { class: `pastille personne${grise(f) ? ' ancien' : ''}`, style: `background:${grise(f) ? '#666b63' : couleurDe(x.uid)}` }, initiales(x.prenom))), g.length > MAX ? el('span', { class: 'pastille personne', style: 'background:#1c2b23' }, `+${g.length - MAX}`) : null));
  return { cle: html.outerHTML, titre: noms.join(', '), icone: () => L.divIcon({ className: 'gens-point', html, iconSize: [0, 0], popupAnchor: [0, -66] }) };
}
function dessinerGens() {
  if (!vus) return; gFils.clearLayers(); const gardes = new Set(), l = vus.liste.map(x => ({ x, f: fraisDe(x), p: pointVu(x) })).map(y => ({ ...y, xy: carte.project(ll(y.p)) }));
  for (const { x, f, p } of l) { const c = grise(f) ? '#666b63' : couleurDe(x.uid), fil = lireFil(x.fil).map(y => ll(y.p)); if (fil.length > 1) L.polyline([...fil, ll(x.p), ll(p)], { color: c, weight: 3, opacity: .75, dashArray: '1 7', interactive: false }).addTo(gFils); if (x.precision > 60) L.circle(ll(p), { radius: x.precision, color: c, weight: 1, fillOpacity: .08, interactive: false }).addTo(gFils); }
  for (const g of grappes(l)) {
    g.sort((a, b) => (a.x.uid < b.x.uid ? -1 : 1)); const cle = g.map(({ x }) => x.uid).join(), i = icone(g), ou = carte.unproject(L.point(g.reduce((s, y) => s + y.xy.x, 0) / g.length, g.reduce((s, y) => s + y.xy.y, 0) / g.length)); gardes.add(cle);
    let m = marques.get(cle); if (!m) { m = { uids: g.map(({ x }) => x.uid), pt: L.marker(ou, { icon: i.icone(), title: i.titre, zIndexOffset: 800 }).bindPopup(() => el('div', { class: 'bulle-carte' }, m.gens.map(({ x }) => [el('strong', {}, x.prenom), vus.texte(x).map(t => el('span', {}, t))])), { autoPanPaddingTopLeft: [10, 70] }).addTo(gGens) }; marques.set(cle, m); }
    // Le même repère bouge et change d'âge : une bulle ouverte reste ouverte.
    else { m.pt.setLatLng(ou); if (m.vu !== i.cle) m.pt.setIcon(i.icone()); } m.vu = i.cle; m.gens = g;
  }
  for (const [cle, m] of marques) if (!gardes.has(cle)) { gGens.removeLayer(m.pt); marques.delete(cle); }
}
carte.on('zoomend', dessinerGens);
// Entre deux envois, chacun avance à sa vitesse. Rien ne tourne si personne ne bouge ou si l'écran est éteint.
setInterval(() => { if (vus && !document.hidden && vus.liste.some(x => x.v && Date.now() - x.quand < 3e4)) dessinerGens(); }, 2000);
// En marchant, le panneau couvre le bas de la carte : ce qu'on cherche se place au-dessus.
const cache = () => (document.body.classList.contains('sur-terrain') && !large.matches ? document.getElementById('terrain').offsetHeight : 0);
export function allerA(x) { carte.setView(ll(x.p), Math.max(14, carte.getZoom()), { animate: false }); const h = cache(); if (h) carte.panBy([0, h / 2 - 40], { animate: false }); else [...marques.values()].find(m => m.uids.includes(x.uid))?.pt.openPopup(); }
export function cadrerTout(jours, liste) { const p = [...jours.flat(), ...liste.map(x => x.p)].map(ll); if (p.length) { carte.invalidateSize(); carte.fitBounds(p, { paddingTopLeft: [50, 150], paddingBottomRight: [90, cache() + 40], maxZoom: 15, animate: false }); } }
export function effacerGroupe() { vus = null; gTrace.clearLayers(); gGens.clearLayers(); gFils.clearLayers(); marques.clear(); }
