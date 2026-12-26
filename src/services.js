import { Relief } from './relief.js'; import { Reseau, requeteReseau } from './reseau.js';
import { boite, distance, distanceLigne, joindreAnneaux } from './geo.js';

export class ErreurService extends Error {
  constructor(service, detail) { super(`${service} : ${detail}`); this.service = service; }
}
async function appeler(service, url, options = {}, delai = 70000) {
  let r;
  try { r = await fetch(url, { ...options, signal: AbortSignal.timeout(delai) }); }
  catch (e) { throw new ErreurService(service, e.name === 'TimeoutError' ? 'pas de réponse à temps' : 'injoignable depuis ce navigateur'); }
  if (!r.ok) {
    const texte = (await r.text().catch(() => '')).slice(0, 160);
    const e = new ErreurService(service, r.status === 429 ? 'trop de demandes, attends une minute' : `erreur ${r.status} ${texte.replace(/<[^>]*>?/g, ' ').trim()}`.trim());
    e.status = r.status; throw e;
  }
  return r;
}

export async function chercherLieu(nom) {
  const c = nom.match(/^\s*(-?\d{1,2}(?:\.\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)\s*$/);
  if (c && Math.abs(c[1]) <= 90) {
    const u = new URL('https://nominatim.openstreetmap.org/reverse'); let pays = null;
    u.search = new URLSearchParams({ lat: c[1], lon: c[2], format: 'jsonv2', zoom: '5', 'accept-language': 'fr' });
    try { pays = (await (await appeler('Nominatim', u, {}, 12000)).json()).address?.country_code || null; } catch { /* le pays sert seulement aux conseils de la fiche */ }
    return { nom: 'Point choisi sur la carte', coord: [Number(c[2]), Number(c[1])], pays };
  }
  const u = new URL('https://nominatim.openstreetmap.org/search');
  u.search = new URLSearchParams({ q: nom, format: 'jsonv2', limit: '1', addressdetails: '1', 'accept-language': 'fr' });
  const [l] = await (await appeler('Nominatim', u, {}, 20000)).json();
  if (!l) throw new ErreurService('Nominatim', `lieu « ${nom} » introuvable. Essaie un village ou un sommet connu.`);
  return { nom: l.display_name, coord: [Number(l.lon), Number(l.lat)], pays: l.address?.country_code || null };
}

const pause = ms => new Promise(s => setTimeout(s, ms));
const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
export function requeteOverpass(b) {
  const z = [b.sud, b.ouest, b.nord, b.est].map(v => v.toFixed(5)).join(',');
  return `[out:json][timeout:80];
way["highway"~"^(primary|secondary|tertiary|unclassified|residential|living_street)$"]["access"!~"^(private|no)$"]["motor_vehicle"!~"^(private|no|agricultural|forestry)$"](${z})->.routes;
(nwr["tourism"~"^(alpine_hut|wilderness_hut|camp_site)$"](${z});nwr["tourism"~"^(guest_house|hostel|hotel)$"]["name"](${z});nwr["shelter_type"~"^(basic_hut|lean_to)$"]["name"](${z});nwr["aeroway"="aerodrome"]["iata"]["name"](${z});node["tourism"="viewpoint"](${z});nwr["natural"="water"]["name"](${z});node["waterway"="waterfall"](${z});node["natural"="peak"]["name"]["ele"](${z});node["amenity"="drinking_water"](${z});
node["natural"="saddle"]["name"](${z});node["mountain_pass"="yes"]["name"](${z});
node(around.routes:150)["place"~"^(village|hamlet)$"]["name"](${z});nwr(around.routes:250)["amenity"="parking"]["name"]["access"!~"^(private|no|customers)$"](${z});node["railway"="station"]["name"](${z});node(around.routes:250)["highway"="trailhead"]["name"](${z}););
out center tags;
(way["highway"="via_ferrata"](${z});way["via_ferrata_scale"](${z});way["assisted_trail"="yes"](${z});way["safety_rope"="yes"](${z});way["rungs"="yes"](${z});way["ladder"="yes"](${z}););
out geom;
(way["natural"="glacier"](${z});relation["natural"="glacier"](${z}););
out geom;
relation["boundary"~"^(national_park|protected_area)$"]["name"](${z});
out tags;`;
}
// Régions sans route (Himalaya, grands parcs) : on part alors d'un village, en le signalant.
export const requeteVillages = b => `[out:json][timeout:40];node["place"~"^(town|village|hamlet)$"]["name"](${[b.sud, b.ouest, b.nord, b.est].map(v => v.toFixed(5)).join(',')});out tags center;`;
// Nom local en alphabet latin, sinon version lisible suivie du nom d'origine (utile sur les panneaux).
export function nomLisible(t) {
  if (!t.name || !/\p{L}/u.test(t.name.replace(/\p{Script=Latin}/gu, ''))) return t.name || null;
  const l = t['name:fr'] || t['name:en'] || t.int_name || t['name:ja-Latn'] || t['name:ja_rm'] || t['name:latin'];
  return l && l !== t.name ? `${l} (${t.name})` : t.name;
}
const lien = v => (/^https?:\/\//i.test(v || '') ? v : null);
// Locations à la semaine : elles ne prennent pas de randonneurs pour une nuit.
const LOCATION = /\b(app?artament|app?artement|apartment|residence|résidence|residenza|casa vacanz|ferienwohnung|ferienhaus|studios?\b|locations?\b)/i;
export function lireOverpass(json) {
  const lieux = [], equipes = [], glaciers = [], spots = [], parcs = new Set();
  const geom = g => (g || []).filter(Boolean).map(p => [p.lon, p.lat]);
  for (const e of json.elements || []) {
    const t = e.tags || {};
    if (t.natural === 'glacier') {
      glaciers.push(...joindreAnneaux(e.type === 'way' ? [geom(e.geometry)] : (e.members || []).filter(m => m.role !== 'inner').map(m => geom(m.geometry))));
      continue;
    }
    if (e.type === 'way' && e.geometry) { equipes.push({ nom: t.name || '', type: t.highway === 'via_ferrata' || t.via_ferrata_scale ? 'via ferrata' : 'passage équipé', ligne: geom(e.geometry) }); continue; }
    if (t.boundary) { if (t.name) parcs.add(t.name); continue; }
    const lon = e.lon ?? e.center?.lon, lat = e.lat ?? e.center?.lat;
    if (lon == null) continue;
    const beau = t.tourism === 'viewpoint' ? 'point de vue' : t.natural === 'water' ? 'lac' : t.waterway === 'waterfall' ? 'cascade' : t.natural === 'peak' ? 'sommet' : t.amenity === 'drinking_water' ? 'eau' : null;
    if (beau) { spots.push({ type: beau, nom: nomLisible(t) || { 'point de vue': 'Point de vue', cascade: 'Cascade', eau: 'Eau potable' }[beau], coord: [lon, lat], alt: Math.round(parseFloat(t.ele)) || null }); continue; }
    let type = null;
    if (t.tourism === 'alpine_hut') type = 'refuge';
    else if (t.tourism === 'wilderness_hut' || /^(basic_hut|lean_to)$/.test(t.shelter_type || '')) type = 'cabane';
    else if (/^(guest_house|hostel|hotel)$/.test(t.tourism || '')) type = 'gite';
    else if (t.tourism === 'camp_site') type = 'camping';
    else if (t.natural === 'saddle' || t.mountain_pass === 'yes') type = 'col';
    else if (t.railway === 'station') { if (/funicular|subway|monorail|light_rail/.test(t.station || '')) continue; type = 'gare'; }
    else if (t.aeroway) type = 'aéroport';
    else if (t.amenity === 'parking' || t.highway === 'trailhead') type = 'parking';
    else if (t.place) type = 'village';
    if (!type || (!t.name && type !== 'camping')) continue;
    if (type === 'gite' && LOCATION.test(t.name)) continue;
    const alt = parseFloat(t.ele);
    lieux.push({ type, nom: nomLisible(t) || 'Camping sans nom', coord: [lon, lat], alt: Number.isFinite(alt) ? Math.round(alt) : null,
      places: parseInt(t.capacity || t.beds) || null, tel: t.phone || t['contact:phone'] || null, site: lien(t.website || t['contact:website']),
      ouverture: t.opening_hours || null, reserver: lien(t['website:booking'] || t['reservation:website'] || t['booking:website'] || t['contact:booking']), mail: t.email || t['contact:email'] || null,
      ...(t.winter_room === 'yes' || /24\/7|Dec|Jan|Feb/.test(t.opening_hours || '') ? { hiver: true } : {}), ...(type === 'aéroport' ? { sansRoute: true } : {}), source: `https://www.openstreetmap.org/${e.type}/${e.id}` });
  }
  return { lieux, equipes, glaciers, spots, parcs: [...parcs].slice(0, 12) };
}
export function lireRefugesInfo(json) {
  const types = { 7: 'cabane', 9: 'refuge', 10: 'refuge' };
  return (json.features || []).filter(f => types[f.properties?.type?.id]).map(f => {
    const p = f.properties;
    return { type: types[p.type.id], nom: p.nom, coord: f.geometry.coordinates.slice(0, 2).map(Number), alt: Number(p.coord?.alt) || null,
      places: Number(p.places?.valeur) || null, etat: typeof p.etat?.valeur === 'string' ? p.etat.valeur : null, tel: String(p.proprio?.valeur || '').match(/(?:\+|00)[\d .]{9,18}\d|\b0\d(?:[ .]?\d\d){4}\b/)?.[0] || null, site: lien(String(p.remarque?.valeur || '').match(/https?:\/\/[^\s<>"')]+/)?.[0]), hiver: p.type.id === 7 || /en hiver|refuge d.hiver|local d.hiver/i.test(JSON.stringify(p.remarque || '') + JSON.stringify(p.acces || '')) || undefined, source: lien(p.lien), genre: p.type.valeur };
  });
}
export const lirePassages = json => (json.features || []).filter(f => f.properties?.type?.id === 3).map(f => ({ nom: f.properties.nom, type: 'passage délicat', source: lien(f.properties.lien), ligne: [f.geometry.coordinates.slice(0, 2).map(Number)] }));
const PREFIXE = { refuge: 'R', cabane: 'K', camping: 'T', gite: 'G', col: 'C', gare: 'A', 'aéroport': 'A', parking: 'A', village: 'A' };
const PLAFOND = { R: 70, K: 40, T: 30, G: 50, C: 130, A: 120 };
export function fusionner(osm, ri, centre, large = 1) {
  const lieux = osm.map(l => ({ ...l }));
  for (const r of ri) {
    const m = lieux.find(l => (l.type === 'refuge' || l.type === 'cabane') && distance(l.coord, r.coord) < 200);
    if (m) { m.places ??= r.places; m.alt ??= r.alt; m.etat = r.etat; m.fiche = r.source; m.recoupe = true; m.tel ??= r.tel; m.site ??= r.site; if (r.hiver) m.hiver = true; } else lieux.push({ ...r, fiche: r.source });
  }
  const vus = new Set(), n = {}, gites = [];
  return lieux.sort((a, b) => distance(a.coord, centre) - distance(b.coord, centre)).filter(l => {
    const cle = `${PREFIXE[l.type]}|${l.nom.toLowerCase()}|${l.coord.map(v => v.toFixed(2))}`;
    if (vus.has(cle)) return false;
    vus.add(cle);
    if (l.type === 'gite') { if (gites.some(g => distance(g, l.coord) < 1200)) return false; gites.push(l.coord); } // un lodge par village suffit, pour couvrir toute la zone
    const p = PREFIXE[l.type]; n[p] = (n[p] || 0) + 1;
    if (n[p] > PLAFOND[p] * large) return false;
    l.id = p + n[p]; return true;
  });
}
// Deux serveurs publics : le second est sollicité si le premier refuse ou traîne plus de 6 secondes.
export async function overpass(requete, suivre) {
  let erreur;
  for (const attente of [0, 4000, 9000, 15000]) {
    if (attente) { suivre?.('Serveurs de cartes chargés, on patiente'); await pause(attente); }
    let fini = false; const corps = new URLSearchParams({ data: requete }), stop = new AbortController();
    const essai = async (u, retard) => {
      if (retard) await Promise.race([pause(retard), echec]); if (fini) throw new Error('inutile');
      const r = await fetch(u, { method: 'POST', body: corps, signal: AbortSignal.any ? AbortSignal.any([stop.signal, AbortSignal.timeout(95000)]) : stop.signal }).catch(e => { throw new ErreurService('OpenStreetMap', e.name === 'TimeoutError' ? 'pas de réponse à temps' : 'injoignable'); });
      if (!r.ok) throw new ErreurService('OpenStreetMap', `erreur ${r.status}`);
      const j = await r.json(); if (j.remark && !j.elements?.length) throw new ErreurService('OpenStreetMap', j.remark.slice(0, 140));
      return j;
    };
    let rate; const echec = new Promise(s => { rate = s; }), premier = essai(OVERPASS[0], 0); premier.catch(rate);
    try { const j = await Promise.any([premier, essai(OVERPASS[1], 6000)]); fini = true; stop.abort(); return j; } catch (e) { erreur = e.errors?.find(x => x.message !== 'inutile') || e; }
  }
  throw /400/.test(erreur?.message) ? erreur : new ErreurService('OpenStreetMap', 'les serveurs publics de cartes sont saturés. Réessaie dans quelques minutes, ou réduis le rayon.');
}
// Lieux, sentiers et relief demandés en même temps, par carrés d'environ 30 km, gardés 30 jours sur l'appareil.
export async function chargerTout(coord, rayonKm, suivre = () => {}, decoder) {
  const attente = chargerZone(coord, rayonKm); attente.catch(() => {});
  const b = boite(coord, rayonKm), n = Math.max(1, Math.ceil(rayonKm * 2 / 34)), carres = [], recus = []; let faits = 0;
  if (zones.has([...coord.map(v => v.toFixed(3)), rayonKm].join())) { const z = await Promise.race([attente, pause(0)]); if (z?.reseau) return z; }
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) carres.push({ ouest: b.ouest + (b.est - b.ouest) * i / n, est: b.ouest + (b.est - b.ouest) * (i + 1) / n, sud: b.sud + (b.nord - b.sud) * j / n, nord: b.sud + (b.nord - b.sud) * (j + 1) / n });
  const r = new Reseau(), relief = Relief.charger(boite(coord, rayonKm + 1), decoder); relief.catch(() => {});
  const lire = async () => { for (let c; (c = carres.shift());) {
    const cle = 'reseau|' + Object.values(c).map(v => v.toFixed(4)); let j = await memoZone(cle);
    if (!j) { j = await overpass(requeteReseau(c), suivre); j = { elements: j.elements.map(({ type, id, nodes, geometry, tags }) => ({ type, id, nodes, geometry, tags })) }; memoZone(cle, j); }
    r.ajouter(j); suivre(n > 1 ? `Sentiers chargés : ${++faits} secteur${faits > 1 ? 's' : ''} sur ${n * n}` : 'Sentiers chargés');
  } };
  const sentiers = Promise.all([lire(), attente.then(lire)]); sentiers.catch(() => {});
  const zone = await attente; if (zone.reseau) return zone;
  suivre('Refuges, cols et accès chargés');
  const [rel] = await Promise.all([relief, sentiers]); suivre('Analyse du terrain'); await pause(0);
  for (const l of zone.lieux) { const z = rel.alt(...l.coord); if (l.alt == null && Number.isFinite(z)) l.alt = Math.round(z); }
  r.construire(zone.lieux, rel, zone.glaciers, zone.equipes);
  // Une gare sans vraie route à moins de 300 m est une station d'altitude (funiculaire, crémaillère) : ce n'est pas un départ.
  const routes = r.aretes.filter(a => /^(primary|secondary|tertiary|unclassified|residential|living_street)$/.test(r.voies[a.v].highway || ''));
  zone.lieux = zone.lieux.filter(l => l.type !== 'gare' || routes.some(a => Math.abs(a.c[0][1] - l.coord[1]) < .05 && distanceLigne(l.coord, a.c) < 300));
  Object.defineProperties(zone, { reseau: { value: r, configurable: true }, relief: { value: rel, configurable: true } }); // hors sauvegarde
  return zone;
}
const zones = new Map();
// Zones gardées 30 jours sur l'appareil, pour ménager les serveurs publics.
async function memoZone(cle, valeur) {
  try {
    const c = await caches.open('zones-v5'), u = `https://zone.invalid/${encodeURIComponent(cle)}`;
    if (valeur) { await c.put(u, new Response(JSON.stringify({ le: Date.now(), valeur }))); return null; }
    const j = await (await c.match(u))?.json(); return j && Date.now() - j.le < 30 * 864e5 ? j.valeur : null;
  } catch { return null; }
}
export function chargerZone(coord, rayonKm) {
  const cle = [...coord.map(v => v.toFixed(3)), rayonKm].join();
  if (!zones.has(cle)) {
    const p = memoZone(cle).then(z => z || lireZone(coord, rayonKm).then(z => { if (!z.incomplet) memoZone(cle, z); return z; }));
    zones.set(cle, p); p.then(z => z.incomplet && zones.delete(cle), () => zones.delete(cle));
  }
  return zones.get(cle);
}
async function lireZone(coord, rayonKm) {
  const b = boite(coord, rayonKm), avertissements = []; let incomplet = false;
  const osm = lireOverpass(await overpass(requeteOverpass(b)));
  if (osm.lieux.filter(l => PREFIXE[l.type] === 'A').length < 2) try {
    const v = lireOverpass(await overpass(requeteVillages(b))).lieux;
    if (v.length) { osm.lieux.push(...v.map(l => ({ ...l, sansRoute: true }))); avertissements.push("Presque aucun accès par la route ici d'après la carte : certains départs sont des villages à rejoindre à pied, en avion ou par la piste."); }
  } catch { /* les départs connus suffisent peut-être */ }
  let ri = [], delicats = [];
  try {
    const u = `https://www.refuges.info/api/bbox?bbox=${[b.ouest, b.sud, b.est, b.nord].map(v => v.toFixed(5))}&type_points=refuge,gite,cabane,pt_passage&nb_points=all&format=geojson&detail=complet&format_texte=texte`;
    const j = await (await appeler('refuges.info', u, {}, 30000)).json(); ri = lireRefugesInfo(j); delicats = lirePassages(j);
  } catch (e) { incomplet = true; avertissements.push(`${e.message}. Les refuges viennent d'OpenStreetMap seulement.`); }
  return { ...osm, equipes: [...osm.equipes, ...delicats], lieux: fusionner(osm.lieux, ri, coord, rayonKm > 25 ? 2 : 1), avertissements, incomplet, lu: Date.now(), centre: coord, rayonKm };
}

// BRouter : calcul d'itinéraire libre, sur les sentiers OpenStreetMap. Une seule demande à la fois.
const memoire = new Map(); let file = Promise.resolve();
export function urlBrouter(points, { sac, ferrata, interdits = [] }) {
  const u = new URL('https://brouter.de/brouter');
  u.search = new URLSearchParams({ lonlats: points.map(p => p.slice(0, 2).map(v => v.toFixed(6)).join(',')).join('|'), profile: 'hiking-mountain', alternativeidx: '0', format: 'geojson',
    'profile:SAC_scale_limit': String(sac), 'profile:SAC_scale_preferred': String(Math.min(sac, 2)), 'profile:hiking_routes_preference': '0.05', // ne pas ramener vers les grands itinéraires balisés
    'profile:SAC_access_penalty': '40', // quelques mètres trop difficiles ne valent pas 30 km de détour ; ils restent signalés
    'profile:via_ferrata_scale_limit': ferrata ? '2' : '-1', ...(interdits.length ? { nogos: interdits.map(p => `${p[0].toFixed(6)},${p[1].toFixed(6)},10`).join('|') } : {}) });
  return u.href;
}
export function itineraire(points, options) {
  const url = urlBrouter(points, options);
  if (memoire.has(url)) return memoire.get(url);
  const p = file.then(async () => {
    let r;
    // Le serveur public coupe les calculs quand il est chargé : on réessaie sans insister.
    for (let essai = 0; ; essai++) try { r = await appeler('BRouter', url); break; } catch (e) {
      if (!/watchdog|429|50\d|trop de demandes|à temps/.test(e.message)) throw e;
      if (essai === 3) throw new ErreurService('BRouter', 'le serveur de calcul est surchargé. Réessaie dans quelques minutes.');
      await pause(3000 * 2 ** essai);
    }
    const texte = await r.text();
    let f; try { f = JSON.parse(texte).features[0]; } catch { throw new ErreurService('BRouter', texte.slice(0, 160) || 'réponse vide'); }
    return lireBrouter(f);
  });
  file = p.then(() => new Promise(s => setTimeout(s, 250)), () => new Promise(s => setTimeout(s, 600)));
  memoire.set(url, p); p.catch(() => memoire.delete(url));
  return p;
}
export function lireBrouter(f) {
  const lignes = f.properties.messages || [], iD = lignes[0]?.indexOf('Distance'), iT = lignes[0]?.indexOf('WayTags');
  let derniere = 0;
  const coords = f.geometry.coordinates.map(([x, y, z]) => { if (Number.isFinite(z)) derniere = z; return [x, y, derniere]; });
  const segments = lignes.slice(1).map(l => ({ m: Number(l[iD]) || 0, tags: Object.fromEntries(String(l[iT] || '').split(' ').filter(s => s.includes('=')).map(s => { const i = s.indexOf('='); return [s.slice(0, i), s.slice(i + 1)]; })) }));
  return { coords, segments };
}

// Altitudes officielles IGN (RGE ALTI), sans clé. Hors de France, l'IGN répond -99999 : on garde alors celles de BRouter.
export async function altitudesIGN(coords) {
  if (!coords.every(c => c[0] > -5.5 && c[0] < 9.7 && c[1] > 41.2 && c[1] < 51.2)) return null;
  const z = [];
  try {
    for (let i = 0; i < coords.length; i += 2000) {
      const l = coords.slice(i, i + 2000), j = await (await appeler('IGN', 'https://data.geopf.fr/altimetrie/1.0/calcul/alti/rest/elevation.json', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ lon: l.map(c => c[0]).join('|'), lat: l.map(c => c[1]).join('|'), resource: 'ign_rge_alti_wld', delimiter: '|', indent: 'false', measures: 'false', zonly: 'true' }) }, 15000)).json();
      z.push(...j.elevations);
      if (j.elevations.some(v => !(v > -500))) return null;
    }
  } catch { return null; }
  return z.length === coords.length ? coords.map((c, i) => [c[0], c[1], z[i]]) : null;
}
