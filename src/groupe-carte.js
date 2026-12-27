// Le groupe sur la carte : chacun à sa dernière position connue, avec son fil. Une position ancienne est grisée, jamais montrée comme du direct.
import L from 'leaflet';
import { carte } from './carte.js';
import { fraicheur, initiales, lireFil } from './groupe.js';
import { el } from './ui.js';
const ll = ([lon, lat]) => [lat, lon], COULEURS = ['#1c63c4', '#a92a1f', '#0b6b4c', '#7a3fb0', '#8f4a00', '#97185f', '#3f5a1a', '#30507a'], gTrace = L.layerGroup().addTo(carte), gGens = L.layerGroup().addTo(carte), marques = new Map();
export const couleurDe = uid => COULEURS[[...uid].reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 7) % COULEURS.length];
export function montrerTrace(jours) { gTrace.clearLayers(); jours.forEach((l, i) => { if (l.length < 2) return; const p = l.map(ll); L.polyline(p, { color: '#fff', weight: 8, opacity: .9, interactive: false }).addTo(gTrace); L.polyline(p, { color: i % 2 ? '#5b2ea6' : '#2437c9', weight: 4.5 }).bindTooltip(el('span', {}, `Jour ${i + 1}`), { sticky: true }).addTo(gTrace); }); }
export function montrerGens(liste, texte) {
  gGens.clearLayers(); marques.clear();
  for (const x of liste) {
    const f = fraicheur(x.quand), c = f.etat === 'ancien' ? '#56608a' : couleurDe(x.uid), fil = lireFil(x.fil).map(y => ll(y.p)); if (fil.length > 1) L.polyline([...fil, ll(x.p)], { color: c, weight: 3, opacity: .75, dashArray: '1 7', interactive: false }).addTo(gGens); if (x.precision > 60) L.circle(ll(x.p), { radius: x.precision, color: c, weight: 1, fillOpacity: .08, interactive: false }).addTo(gGens);
    const m = L.marker(ll(x.p), { icon: L.divIcon({ className: '', html: el('span', { class: `pastille personne${f.etat === 'ancien' ? ' ancien' : ''}`, style: `background:${c}` }, initiales(x.prenom)), iconSize: [38, 38], iconAnchor: [19, 19], popupAnchor: [0, -19] }), title: `${x.prenom}, ${f.texte}`, zIndexOffset: 800 }).bindPopup(() => el('div', { class: 'bulle-carte' }, el('strong', {}, x.prenom), texte(x).map(t => el('span', {}, t)))).addTo(gGens); marques.set(x.uid, m);
  }
}
export function allerA(x) { carte.setView(ll(x.p), Math.max(14, carte.getZoom()), { animate: false }); marques.get(x.uid)?.openPopup(); }
export function cadrerTout(jours, liste) { const p = [...jours.flat(), ...liste.map(x => x.p)].map(ll); if (p.length) { carte.invalidateSize(); carte.fitBounds(p, { padding: [40, 60], maxZoom: 15, animate: false }); } }
export function effacerGroupe() { gTrace.clearLayers(); gGens.clearLayers(); marques.clear(); }
