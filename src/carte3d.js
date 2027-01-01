// Carte en relief, orientable au doigt. Chargée seulement quand on l'ouvre.
import * as M from 'maplibre-gl';
import { relief3d } from './themes.js';
import { peindrePente, PENTES, PENTES_ETE } from './calques.js';
import { couleur, reperes } from './export.js';
import { presDe } from './geo.js';
import { tuile, URL_RELIEF } from './relief.js';
import { image } from './reserve.js';
import { $, el, nb, picto } from './ui.js';
M.setWorkerUrl(new URL('carte3d-worker.js', document.baseURI).href);
const ign = (couche, fmt) => `https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=${couche}&STYLE=normal&FORMAT=image/${fmt}&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}`;
const FONDS = {
  relief: { nom: 'Relief', attribution: 'Relief : Mapzen, SRTM, EU-DEM' },
  photo: { nom: 'Photo', pays: ['fr'], tuiles: ign('ORTHOIMAGERY.ORTHOPHOTOS', 'jpeg'), max: 18, attribution: '© IGN' },
  ign: { nom: 'Plan IGN', pays: ['fr'], tuiles: ign('GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2', 'png'), max: 17, attribution: '© IGN' },
  suisse: { nom: 'Swisstopo', pays: ['ch', 'li'], tuiles: 'https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.pixelkarte-farbe/default/current/3857/{z}/{x}/{y}.jpeg', max: 17, attribution: '© swisstopo' },
  topo: { nom: 'Topo', tuiles: 'https://a.tile.opentopomap.org/{z}/{x}/{y}.png', max: 16, attribution: '© OpenStreetMap, OpenTopoMap (CC-BY-SA)' },
};
// Les mêmes morceaux que la carte à plat : préparés, déjà vus, ou téléchargés une seule fois pour les deux.
for (const f of Object.values(FONDS)) if (f.tuiles) f.tuiles = `garde://${f.tuiles}`;
M.addProtocol('garde', async ({ url }, stop) => ({ data: await (await image(url.slice(8), { prepare: true, arret: stop.signal })).arrayBuffer() }));
// Ce que le relief a donné : `bon` morceaux reçus, `rate` morceaux introuvables.
export const vuRelief = { bon: 0, rate: 0 };
export const sourceRelief = () => ({ type: 'raster-dem', tiles: ['relief://{z}/{x}/{y}'], encoding: 'terrarium', tileSize: 256, maxzoom: 12 });
// Le relief vient du même cache que le calcul : les zones déjà cherchées s'ouvrent sans réseau.
M.addProtocol('relief', async ({ url }, stop) => {
  const u = URL_RELIEF(...url.slice(9).split('/')); let c = null, r = null; try { c = await caches.open('relief-v1'); r = await c.match(u); } catch { /* sans cache */ }
  if (!r) { try { r = await fetch(u, { signal: stop.signal }); if (!r.ok) throw new Error(`relief ${r.status}`); } catch (e) { if (!stop.signal.aborted) vuRelief.rate++; throw e; } c?.put(u, r.clone()).catch(() => {}); } vuRelief.bon++; return { data: await r.arrayBuffer() };
});
M.addProtocol('pente', async ({ url }) => {
  const l = url.slice(8).split('/'), [z, x, y] = l.map(Number), h = await tuile(z, x, y), t = document.createElement('canvas'); t.width = t.height = 256; const k = t.getContext('2d'), im = k.createImageData(256, 256); peindrePente(h, z, y, im.data, l[3] ? PENTES_ETE : PENTES); k.putImageData(im, 0, 0);
  return { data: await (await new Promise(ok => t.toBlob(ok))).arrayBuffer() };
});
const ligne = (coords, p) => ({ type: 'Feature', properties: p, geometry: { type: 'LineString', coordinates: coords.map(c => c.slice(0, 2)) } }), fc = features => ({ type: 'FeatureCollection', features });
let carte = null, geste = 'orienter', arret = null;
export function fermer3d() { arret?.(); carte?.remove(); carte = null; $('relief3d')?.remove(); document.body.classList.remove('avec-3d'); }
export const feuille3d = async () => { if (!document.querySelector('link[href="3d.css"]')) await new Promise((ok, non) => { const l = el('link', { rel: 'stylesheet', href: '3d.css' }); l.onload = ok; l.onerror = () => { l.remove(); non(new Error('fetch 3d.css')); }; document.head.append(l); }); };
export async function ouvrir3d(t, { planB = false, jour = null, fermer = fermer3d } = {}) {
  await feuille3d();
  fermer3d(); const fonds = Object.entries(FONDS).filter(([, f]) => !f.pays || f.pays.includes(t.pays)), boite = el('div', { class: 'carte-3d' }), bandeau = el('p', { class: 'info-3d', role: 'status' });
  const puce = (texte, actif, faire, attrs = {}) => { const b = el('button', { type: 'button', class: 'calque', 'aria-pressed': String(actif), ...attrs, onclick: () => faire(b) }, texte); return b; }, presser = (l, b) => l.forEach(x => x.setAttribute('aria-pressed', String(x === b)));
  const total = jour == null ? null : jour, cadre = j => { const l = (j == null ? t.etapes : [t.etapes[j]]).flatMap(e => e.coords), b = l.reduce((a, c) => a.extend(c.slice(0, 2)), new M.LngLatBounds(l[0].slice(0, 2), l[0].slice(0, 2))); carte.fitBounds(b, { padding: { top: 120, bottom: 170, left: 40, right: 40 }, pitch: 62, bearing: carte.getBearing(), duration: matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 900, maxZoom: 14.5 }); };
  // Un jour choisi est seul à l'écran : sa trace, ses plans B et ses repères.
  const poses = [], isoler = j => { for (const k of ['trace', 'bord', 'planb']) carte.setFilter(k, j == null ? null : ['==', ['get', 'j'], j]); for (const x of poses) x.e.hidden = j != null && !(x.jour != null ? x.jour === j : presDe(x.c, t.etapes[j].coords, 200)); };
  const jours = [puce('Tout', total == null, b => { presser(jours, b); isoler(null); cadre(null); }), ...t.etapes.map((e, i) => puce(`J${i + 1}`, total === i, b => { presser(jours, b); isoler(i); cadre(i); bandeau.textContent = `J${i + 1} : ${e.titre}, ${nb(e.dplus)} m de montée, point haut ${nb(e.max)} m`; }, { style: `--c:${couleur(i)}` }))];
  const boutonsFond = fonds.map(([k, f]) => puce(f.nom, k === 'relief', b => { presser(boutonsFond, b); for (const [n] of fonds) if (carte.getLayer(`f-${n}`)) carte.setLayoutProperty(`f-${n}`, 'visibility', n === k ? 'visible' : 'none'); }));
  const pente = puce('Pente', false, b => { const v = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(v)); carte.setLayoutProperty('pente', 'visibility', v ? 'visible' : 'none'); }), plansB = (t.planB || []).flat().filter(x => x.coords.length > 1);
  const trace = puce('Trace', true, b => { const v = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(v)); for (const k of ['trace', 'bord']) carte.setLayoutProperty(k, 'visibility', v ? 'visible' : 'none'); });
  const bis = plansB.length ? puce('Plan B', planB, b => { const v = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(v)); carte.setLayoutProperty('planb', 'visibility', v ? 'visible' : 'none'); }) : null;
  const rond = (icone, nom, faire) => el('button', { type: 'button', class: 'rond', 'aria-label': nom, onclick: faire }, icone), aller = o => carte.easeTo({ duration: 350, ...o }), aiguille = el('span', { class: 'aiguille', 'aria-hidden': 'true' }, 'N');
  const modes = [['orienter', 'Orienter'], ['deplacer', 'Déplacer']].map(([k, n]) => el('button', { type: 'button', 'aria-pressed': String(geste === k), onclick: ev => { geste = k; modes.forEach(m => m.setAttribute('aria-pressed', String(m === ev.currentTarget))); regler(); } }, n));
  const vol = el('button', { type: 'button', class: 'second', onclick: () => (arret ? arret() : survoler()) }, 'Survoler');
  document.body.append(el('div', { id: 'relief3d', role: 'dialog', 'aria-label': `Carte en relief : ${t.nom}` }, boite,
    el('div', { class: 'haut-3d' }, el('div', { class: 'rangee-3d' }, jours), el('button', { type: 'button', class: 'rond', id: 'fermer-3d', 'aria-label': 'Fermer la carte en relief', onclick: fermer }, picto('fermer'))),
    el('div', { class: 'cotes-3d' }, rond(aiguille, 'Remettre le nord en haut', () => aller({ bearing: 0 })), rond('+', 'Rapprocher', () => aller({ zoom: carte.getZoom() + 1 })), rond('−', 'Éloigner', () => aller({ zoom: carte.getZoom() - 1 }))),
    el('div', { class: 'bas-3d' }, bandeau, el('div', { class: 'rangee-3d' }, trace, boutonsFond, pente, bis), el('div', { class: 'gestes-3d' }, el('div', { class: 'segments boutons', role: 'group', 'aria-label': 'Geste à un doigt' }, modes), vol))));
  document.body.classList.add('avec-3d'); bandeau.textContent = 'Un doigt pour tourner et incliner, deux doigts pour zoomer.';
  const sources = { mnt: { type: 'raster-dem', tiles: ['relief://{z}/{x}/{y}'], encoding: 'terrarium', tileSize: 256, maxzoom: 12, attribution: FONDS.relief.attribution }, ombre: { type: 'raster-dem', tiles: ['relief://{z}/{x}/{y}'], encoding: 'terrarium', tileSize: 256, maxzoom: 12 }, pente: { type: 'raster', tiles: ['pente://{z}/{x}/{y}'], tileSize: 256, minzoom: 10, maxzoom: 12 },
    trace: { type: 'geojson', data: fc(t.etapes.map((e, i) => ligne(e.coords, { c: couleur(i), j: i }))) }, planb: { type: 'geojson', data: fc(plansB.map(p => ligne(p.coords, { c: couleur(p.jour - 1), j: p.jour - 1 }))) } };
  for (const [k, f] of fonds) if (f.tuiles) sources[`f-${k}`] = { type: 'raster', tiles: [f.tuiles], tileSize: 256, maxzoom: f.max, attribution: f.attribution };
  const teintes = relief3d(), rampe = [0, 800, 1500, 2000, 2500, 3000, 3500, 4500].flatMap((z, i) => [z, teintes.rampe[i]]);
  const rond2 = { 'line-cap': 'round', 'line-join': 'round' }, d = t.etapes[total ?? 0].coords;
  try {
    carte = new M.Map({ container: boite, center: d[Math.floor(d.length / 2)].slice(0, 2), zoom: 11, pitch: 60, bearing: -20, maxPitch: 80, minZoom: 6, maxZoom: 17, attributionControl: false, fadeDuration: 0,
      style: { version: 8, sources, sky: { 'sky-color': teintes.ciel, 'horizon-color': teintes.horizon, 'fog-color': teintes.horizon, 'sky-horizon-blend': .6, 'horizon-fog-blend': .7, 'fog-ground-blend': .9 }, terrain: { source: 'mnt', exaggeration: 1 },
        layers: [{ id: 'fond', type: 'background', paint: { 'background-color': teintes.horizon } },
          { id: 'f-relief', type: 'color-relief', source: 'ombre', paint: { 'color-relief-color': ['interpolate', ['linear'], ['elevation'], ...rampe] } },
          ...fonds.filter(([, f]) => f.tuiles).map(([k]) => ({ id: `f-${k}`, type: 'raster', source: `f-${k}`, layout: { visibility: 'none' } })),
          { id: 'ombrage', type: 'hillshade', source: 'ombre', paint: { 'hillshade-exaggeration': .45, 'hillshade-shadow-color': teintes.ombre } }, { id: 'pente', type: 'raster', source: 'pente', layout: { visibility: 'none' }, paint: { 'raster-opacity': .85 } },
          { id: 'planb', type: 'line', source: 'planb', layout: { ...rond2, visibility: planB ? 'visible' : 'none' }, paint: { 'line-color': '#16211b', 'line-width': 3.5, 'line-dasharray': [1, 1.8] } },
          { id: 'bord', type: 'line', source: 'trace', layout: rond2, paint: { 'line-color': '#fff', 'line-width': 8 } }, { id: 'trace', type: 'line', source: 'trace', layout: rond2, paint: { 'line-color': ['get', 'c'], 'line-width': 4.5 } }] } });
  } catch (e) { fermer3d(); throw new Error('Cet appareil ne peut pas afficher le relief en 3D. La carte à plat reste disponible.', { cause: e }); }
  carte.addControl(new M.AttributionControl({ compact: true }), 'top-left');
  carte.on('rotate', () => { aiguille.style.rotate = `${-carte.getBearing()}deg`; }); aiguille.style.rotate = '20deg';
  const repere = (c, classe, contenu, nom, jour = null) => { const e = el('span', { class: `pastille ${classe}`, title: nom, style: 'width:30px;height:30px' }, contenu); e.addEventListener('click', () => { bandeau.textContent = nom; }); new M.Marker({ element: e, opacityWhenCovered: '.25' }).setLngLat(c.slice(0, 2)).addTo(carte); poses.push({ e, c, jour }); };
  for (const { p, role } of reperes(t)) { const n = role.match(/^Nuit (\d+)/)?.[1], bout = /Départ|Arrivée/.test(role); if (n || bout || p.type === 'col') repere(p.coord, n ? 'nuit' : bout ? 'bout' : 'col', n || (bout ? (role === 'Arrivée' ? 'A' : 'D') : picto('col', 16)), `${role} : ${p.nom}${p.alt ? `, ${nb(p.alt)} m` : ''}`); }
  for (const s of (t.spots || []).filter(x => x.type !== 'eau').slice(0, 14)) repere(s.coord, 'spot', picto(s.type, 16), `${s.nom}${s.alt ? `, ${nb(s.alt)} m` : ''}`, s.jour ? s.jour - 1 : null);
  carte.once('load', () => { if (total != null) isoler(total); });
  // Un doigt oriente la montagne ; deux doigts gardent le zoom habituel.
  const doigts = new Map(); let p0 = null; const zone = boite;
  function regler() { if (geste === 'orienter') carte.dragPan.disable(); else carte.dragPan.enable(); }
  zone.addEventListener('pointerdown', ev => { arret?.(); doigts.set(ev.pointerId, ev); p0 = doigts.size === 1 ? { x: ev.clientX, y: ev.clientY } : null; });
  addEventListener('pointerup', leve); addEventListener('pointercancel', leve); function leve(ev) { doigts.delete(ev.pointerId); p0 = null; }
  zone.addEventListener('pointermove', ev => { if (geste !== 'orienter' || !p0 || doigts.size !== 1 || ev.target.closest('.pastille')) return; if (ev.pointerType === 'mouse' && ev.buttons !== 1) return; carte.jumpTo({ bearing: carte.getBearing() - (ev.clientX - p0.x) * .35, pitch: Math.max(0, Math.min(80, carte.getPitch() - (ev.clientY - p0.y) * .3)) }); p0 = { x: ev.clientX, y: ev.clientY }; });
  carte.on('remove', () => { removeEventListener('pointerup', leve); removeEventListener('pointercancel', leve); });
  regler(); carte.on('error', e => console.warn('Carte 3D', e.error?.message));
  // Survol du tracé : la caméra suit le chemin, et s'arrête au premier toucher.
  function survoler() {
    const j = jours.findIndex(b => b.getAttribute('aria-pressed') === 'true') - 1, l = (j < 0 ? t.etapes : [t.etapes[j]]).flatMap(e => e.coords), n = l.length, duree = Math.min(90, 18 * (j < 0 ? t.etapes.length : 1)) * 1000; let debut = null, cap = carte.getBearing(), id = 0;
    vol.textContent = 'Arrêter'; arret = () => { cancelAnimationFrame(id); arret = null; vol.textContent = 'Survoler'; };
    const pas = h => { debut ??= h; const x = Math.min(1, (h - debut) / duree), i = x * (n - 1), a = l[Math.floor(i)], b = l[Math.min(n - 1, Math.floor(i) + 1)], f = i % 1, loin = l[Math.min(n - 1, Math.floor(i) + 60)], vise = Math.atan2((loin[0] - a[0]) * Math.cos(a[1] * Math.PI / 180), loin[1] - a[1]) * 180 / Math.PI, ecart = ((vise - cap + 540) % 360) - 180; cap += ecart * .02; carte.jumpTo({ center: [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], bearing: cap, pitch: 65, zoom: 13.4 }); if (x < 1) id = requestAnimationFrame(pas); else arret?.(); }; id = requestAnimationFrame(pas);
  }
  await new Promise(ok => { carte.once('load', ok); setTimeout(ok, 6000); }); if (carte) cadre(total); $('fermer-3d')?.focus(); return carte;
}
