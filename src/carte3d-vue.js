// La copie en relief de la carte à plat. Tout ce que Leaflet dessine (fonds, traces, points, repères) est relu et posé sur le relief ; un appui est rendu à Leaflet, qui répond comme d'habitude.
// Aucun écran n'a donc à connaître la 3D. Chargé seulement à la première ouverture.
import * as M from 'maplibre-gl';
import L from 'leaflet';
import { CouchePente, PENTES_ETE } from './calques.js';
import { feuille3d, sourceRelief, vuRelief } from './carte3d.js';
import { CoucheRelief } from './couche-relief.js';
import { relief3d } from './themes.js';
import { $, el } from './ui.js';
// Un peu plus loin qu'à plat : inclinée, la carte coupe ce qui est tout en bas.
const ECART = 1.3, VIDE = { type: 'FeatureCollection', features: [] }, xy = p => [p.lng, p.lat], calme = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
// Pendant la 3D, la carte à plat ne télécharge ni ne calcule plus rien : pas de double dépense.
let active = false; const G = L.GridLayer.prototype, { _update } = G; G._update = function (c) { if (!active) _update.call(this, c); };
const PLANS = { avalanche: -1, parcouru: 1, moi: 2 }, rang = l => (PLANS[l.options.pane] || 0) * 1e9 + L.stamp(l);
const cercle = l => { const c = l.getLatLng(), r = l.getRadius() / 111320, k = Math.cos(c.lat * Math.PI / 180); return Array.from({ length: 65 }, (_, i) => { const a = i / 32 * Math.PI; return [c.lng + r * Math.cos(a) / k, c.lat + r * Math.sin(a)]; }); };
const lignes = l => { if (l instanceof L.Polygon) return anneaux(l); const p = l.getLatLngs(); return (Array.isArray(p[0]) ? p : [p]).filter(x => x.length > 1).map(x => x.map(xy)); };
const cadre = b => { const x = L.latLngBounds(b); return [x.getWest(), x.getSouth(), x.getEast(), x.getNorth()]; }, anneaux = l => { const p = l.getLatLngs(); return (Array.isArray(p[0]) ? p : [p]).map(x => [...x, x[0]].map(xy)); };
const touchable = l => l.options.interactive !== false && (l.listens('click') || !!l.getPopup?.());

export async function poser(plat, { tourne, renoncer }) {
  await feuille3d(); const boite = el('div', { id: 'copie-3d' }), teintes = relief3d(), rampe = [0, 800, 1500, 2000, 2500, 3000, 3500, 4500].flatMap((z, i) => [z, teintes.rampe[i]]), grand = matchMedia('(min-width:960px)');
  // Sur un téléphone, le panneau du guidage couvre le bas : les deux cartes s'accordent sur le milieu de ce qui reste visible.
  const couvert = () => (grand.matches ? 0 : Math.max(0, Math.min(plat.getSize().y - 140, Math.max(...['terrain', 'portion'].map(k => $(k).offsetHeight))))), vue = () => { const h = couvert(), { x, y } = plat.getSize(); return { center: xy(plat.containerPointToLatLng([x / 2, (y - h) / 2])), zoom: plat.getZoom() - ECART, padding: { top: 0, left: 0, right: 0, bottom: h } }; };
  plat.getContainer().append(boite); let m; const rond = { 'line-cap': 'round', 'line-join': 'round' };
  try {
    const { padding, ...la } = vue(); m = new M.Map({ container: boite, ...la, pitch: 55, maxPitch: 75, minZoom: 3, maxZoom: 17, attributionControl: false, fadeDuration: 0, pixelRatio: Math.min(2, devicePixelRatio || 1),
      style: { version: 8, sky: { 'sky-color': teintes.ciel, 'horizon-color': teintes.horizon, 'fog-color': teintes.horizon, 'sky-horizon-blend': .6, 'horizon-fog-blend': .7, 'fog-ground-blend': .9 }, terrain: { source: 'mnt', exaggeration: 1 },
        sources: { mnt: sourceRelief(), ombre: sourceRelief(), traits: { type: 'geojson', data: VIDE }, zones: { type: 'geojson', data: VIDE }, ronds: { type: 'geojson', data: VIDE } },
        layers: [{ id: 'fond', type: 'background', paint: { 'background-color': teintes.horizon } }, { id: 'relief', type: 'color-relief', source: 'ombre', paint: { 'color-relief-color': ['interpolate', ['linear'], ['elevation'], ...rampe] } }, { id: 'ombrage', type: 'hillshade', source: 'ombre', paint: { 'hillshade-exaggeration': .3, 'hillshade-shadow-color': teintes.ombre } },
          { id: 'zones', type: 'fill', source: 'zones', paint: { 'fill-color': ['get', 'c'], 'fill-opacity': ['get', 'o'] } },
          { id: 'traits', type: 'line', source: 'traits', filter: ['==', ['get', 't'], ''], layout: rond, paint: { 'line-color': ['get', 'c'], 'line-width': ['get', 'l'], 'line-opacity': ['get', 'o'] } },
          { id: 'ronds', type: 'circle', source: 'ronds', paint: { 'circle-radius': ['get', 'r'], 'circle-color': ['get', 'f'], 'circle-opacity': ['get', 'fo'], 'circle-stroke-color': ['get', 'c'], 'circle-stroke-width': ['get', 'l'], 'circle-stroke-opacity': ['get', 'o'] } }] } });
    m.setPadding(padding);
  } catch (e) { boite.remove(); throw e; }
  // Rien ne remonte à Leaflet, qui écoute la même boîte : il déplacerait sa carte en même temps.
  for (const k of ['mousedown', 'pointerdown', 'touchstart', 'wheel', 'click', 'dblclick', 'contextmenu']) boite.addEventListener(k, ev => ev.stopPropagation(), { passive: true });
  const evenement = (ll, o) => ({ latlng: ll, layerPoint: plat.latLngToLayerPoint(ll), containerPoint: plat.latLngToContainerPoint(ll), originalEvent: o });

  // ---- Ce que la carte à plat montre ----
  const images = new Set(), tirets = new Set(), reperes = new Map(); let prevu = 0, glisse = null, fini = false;
  function fonds(l) {
    const vus = new Set(); let relief = false;
    for (const c of l.sort((a, b) => (a.options.zIndex || 1) - (b.options.zIndex || 1))) {
      if (c instanceof CoucheRelief) { relief = true; continue; } const id = `i-${L.stamp(c)}`, u = c instanceof CouchePente ? `pente://{z}/{x}/{y}${c.options.echelle === PENTES_ETE ? '/ete' : ''}` : c._url && `garde://${c._url}`; if (!u) continue; vus.add(id); if (images.has(id)) continue; images.add(id); const pente = u.startsWith('pente');
      m.addSource(id, { type: 'raster', tiles: [u], tileSize: 256, minzoom: pente ? 10 : c.options.minZoom || 0, maxzoom: pente ? 12 : Math.min(17, c.options.maxNativeZoom || 17), ...(c.options.bounds ? { bounds: cadre(c.options.bounds) } : {}) }); m.addLayer({ id, type: 'raster', source: id, paint: { 'raster-opacity': c.options.opacity ?? 1 } }, pente || c.options.zIndex > 1 ? 'zones' : 'ombrage');
    }
    for (const id of images) if (!vus.has(id)) { m.removeLayer(id); m.removeSource(id); images.delete(id); } m.setPaintProperty('ombrage', 'hillshade-exaggeration', relief ? .45 : .3);
  }
  function repere(l) {
    const i = l._icon; if (!i) return; const id = L.stamp(l), ou = xy(l.getLatLng()), r = reperes.get(id), cle = `${i.innerHTML}|${l.options.title || ''}`; if (r?.cle === cle) { if (glisse !== id && (r.ou[0] !== ou[0] || r.ou[1] !== ou[1])) { r.ou = ou; r.m.setLngLat(ou); } return; } if (glisse === id) return; r?.m.remove();
    // Une copie de l'icône, avec son décalage, dans une boîte sans taille posée sur le point.
    const c = i.cloneNode(true); c.style.transform = ''; c.classList.remove('leaflet-marker-draggable'); const p = el('div', { class: 'repere-3d', style: `z-index:${Math.max(0, l.options.zIndexOffset || 0) + 1}` }, c), originaux = i.querySelectorAll('img');
    c.querySelectorAll('img').forEach((x, k) => { if (!originaux[k].src) originaux[k].addEventListener('load', prevoir, { once: true }); });
    const appui = ev => { ev.stopPropagation(); ev.preventDefault(); if (touchable(l)) l.fire('click', evenement(l.getLatLng(), ev)); }; p.addEventListener('click', appui); p.addEventListener('keydown', ev => { if (ev.key === 'Enter') appui(ev); });
    const x = new M.Marker({ element: p, anchor: 'top-left', draggable: !!l.options.draggable, opacityWhenCovered: '.35' }).setLngLat(ou).addTo(m); for (const a of ['aria-label', 'role', 'tabindex']) p.removeAttribute(a);
    if (l.options.draggable) { x.on('dragstart', () => { glisse = id; l.fire('dragstart'); }); x.on('dragend', () => { glisse = null; const q = x.getLngLat(); l.setLatLng([q.lat, q.lng]); l.fire('dragend', { distance: 1 }); prevoir(); }); } reperes.set(id, { m: x, cle, ou });
  }
  function relire() {
    prevu = 0; if (fini) return; const g = [], traits = [], zones = [], ronds = [], marques = [];
    plat.eachLayer(l => { if (l instanceof L.GridLayer) g.push(l); else if (l instanceof L.Marker) marques.push(l); else if (l instanceof L.Circle) zones.push(l); else if (l instanceof L.CircleMarker) ronds.push(l); else if (l instanceof L.Polyline) traits.push(l); });
    fonds(g); const F = [], Z = [], R = [], forme = (geometry, properties) => ({ type: 'Feature', properties, geometry }), couleur = o => ({ c: o.color, o: o.stroke === false ? 0 : o.opacity ?? 1, l: o.weight ?? 3 });
    const trait = (o, l, pts) => { const t = o.dashArray ? String(o.dashArray).split(/[ ,]+/).map(v => Math.max(.01, v / (o.weight ?? 3))) : null, cle = t ? t.map(v => v.toFixed(2)).join() : ''; if (t && !tirets.has(cle)) { tirets.add(cle); m.addLayer({ id: `t-${cle}`, type: 'line', source: 'traits', filter: ['==', ['get', 't'], cle], layout: rond, paint: { 'line-color': ['get', 'c'], 'line-width': ['get', 'l'], 'line-opacity': ['get', 'o'], 'line-dasharray': t } }, 'ronds'); } F.push(forme({ type: 'LineString', coordinates: pts }, { ...couleur(o), t: cle, i: L.stamp(l), a: touchable(l) })); };
    for (const l of traits.filter(x => x instanceof L.Polygon)) Z.push(forme({ type: 'Polygon', coordinates: anneaux(l) }, { c: l.options.fillColor || l.options.color, o: l.options.fillOpacity }));
    for (const l of traits.sort((a, b) => rang(a) - rang(b))) for (const p of lignes(l)) trait(l.options, l, p);
    for (const l of zones) { const p = cercle(l); if (l.options.fill) Z.push(forme({ type: 'Polygon', coordinates: [p] }, { c: l.options.fillColor || l.options.color, o: l.options.fillOpacity })); // Couché sur le relief, le cercle du rayon se perd s'il est fin : plus épais, sur un liseré clair. Celui de la précision du GPS reste discret.
      if (l.options.fill) trait(l.options, l, p); else { trait({ color: '#fff', weight: 8, opacity: .85 }, l, p); trait({ ...l.options, weight: 5, dashArray: '9 10' }, l, p); } }
    for (const l of ronds.sort((a, b) => rang(a) - rang(b))) { const o = l.options; R.push(forme({ type: 'Point', coordinates: xy(l.getLatLng()) }, { ...couleur(o), r: l.getRadius(), f: o.fillColor || o.color, fo: o.fill ? o.fillOpacity : 0, i: L.stamp(l), a: touchable(l) })); }
    for (const [s, l] of [['traits', F], ['zones', Z], ['ronds', R]]) m.getSource(s).setData({ type: 'FeatureCollection', features: l });
    const ids = new Set(marques.map(l => L.stamp(l))); for (const [id, r] of reperes) if (!ids.has(id)) { if (glisse === id) glisse = null; r.m.remove(); reperes.delete(id); } marques.forEach(repere); m.doubleClickZoom[plat.doubleClickZoom.enabled() ? 'enable' : 'disable']();
  }
  const prevoir = () => { if (!prevu && m.__pret) prevu = setTimeout(relire, 40); }, ajoute = e => { if (e.layer instanceof L.Marker) e.layer.on('move', prevoir); prevoir(); }, retire = e => { if (e.layer instanceof L.Marker) e.layer.off('move', prevoir); prevoir(); };

  // ---- Les deux cartes regardent le même endroit ----
  let deNous = false, doigt = false; const suivre = () => { if (deNous || doigt) return; m.easeTo({ ...vue(), duration: calme() ? 0 : 350 }, { suivi: true }); };
  const rendre = () => { deNous = true; const c = m.getCenter(); const h = m.getPadding().bottom; plat.setView([c.lat, c.lng], m.getZoom() + ECART, { animate: false }); if (h) plat.panBy([0, h / 2], { animate: false }); deNous = false; };
  m.on('movestart', e => { if (!e.suivi) doigt = true; }); m.on('moveend', e => { if (e.suivi) return; doigt = false; rendre(); }); m.on('dragstart', () => plat.fire('dragstart')); m.on('rotate', () => tourne(m.getBearing()));
  // Sur grand écran, la bulle de Leaflet reste accrochée au point du relief.
  const bulle = () => { const p = plat._popup, s = plat.getPane('popupPane').style; if (!p?.isOpen()) { s.transform = ''; return; } const q = m.project(xy(p.getLatLng())), z = plat.latLngToContainerPoint(p.getLatLng()); s.transform = `translate(${q.x - z.x}px,${q.y - z.y}px)`; }; m.on('render', bulle); plat.on('popupopen', bulle);
  m.on('click', e => {
    const b = [[e.point.x - 9, e.point.y - 9], [e.point.x + 9, e.point.y + 9]], couches = ['ronds', ...[...tirets].map(t => `t-${t}`), 'traits'], ll = L.latLng(e.lngLat.lat, e.lngLat.lng), f = m.queryRenderedFeatures(b, { layers: couches }).find(x => x.properties.a), l = f && plat._layers[f.properties.i]; if (l) return l.fire('click', evenement(ll, e.originalEvent));
    plat.fire('preclick', evenement(ll, e.originalEvent)); plat.fire('click', evenement(ll, e.originalEvent));
  });

  // ---- Ce qui peut manquer ----
  const debut = vuRelief.bon, rates = vuRelief.rate; m.on('error', e => { console.warn('Carte 3D', e.error?.message); if (!fini && vuRelief.bon === debut && vuRelief.rate - rates > 1) renoncer(navigator.onLine ? 'Le relief ne répond pas. La carte reste en 2D.' : 'Sans réseau, le relief de ce secteur n’est pas sur ton téléphone. La carte reste en 2D.'); });
  m.on('webglcontextlost', () => { if (!fini) renoncer('Ce téléphone ne peut pas afficher la 3D. La carte reste en 2D.'); });
  function fermer() {
    if (fini) return; fini = true; active = false; clearTimeout(prevu); plat.off('layeradd', ajoute); plat.off('layerremove', retire); plat.off('moveend', suivre); plat.off('popupopen', bulle); plat.eachLayer(l => { if (l instanceof L.Marker) l.off('move', prevoir); });
    m.remove(); boite.remove(); document.body.classList.remove('en-3d'); plat.getPane('popupPane').style.transform = ''; plat.attributionControl.removeAttribution(RELIEF); plat.eachLayer(l => { if (l instanceof L.GridLayer) l.redraw(); });
  }
  const RELIEF = 'Relief : Mapzen, SRTM, EU-DEM'; active = true; plat.on('layeradd', ajoute); plat.on('layerremove', retire); plat.on('moveend', suivre); plat.eachLayer(l => { if (l instanceof L.Marker) l.on('move', prevoir); });
  // App cachée (téléphone en poche, page rechargée) : rien ne se dessine, donc on attend son retour. Seul le temps visible compte.
  let vu = 0, veille; const pret = await new Promise(ok => { m.once('style.load', () => ok(true)); veille = setInterval(() => { if (fini || (!document.hidden && ++vu > 15)) ok(false); }, 1000); }); clearInterval(veille);
  if (!pret) { fermer(); throw new Error('load'); } if (!fini) { m.__pret = true; relire(); document.body.classList.add('en-3d'); plat.attributionControl.addAttribution(RELIEF); }
  return { fermer, nord: () => m.easeTo({ bearing: 0, duration: calme() ? 0 : 350 }), m };
}
