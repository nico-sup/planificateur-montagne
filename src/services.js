import { aPeuPres } from './apeupres.js'; import { lireRegles, requeteRegles } from './tente.js';
import { etatOsm, etatRi, fusionToit, signalement } from './toit.js';
import { confortOsm, confortRi } from './confort.js';
import { lireElements, lireLignes } from './flux.js'; import { Relief } from './relief.js'; import { Reseau, compacter, requeteReseau } from './reseau.js';
import { horsLigne } from './reserve.js'; import { lireTrace, SITE, simplifier } from './groupe.js'; import { natif } from './natif.js'; import { demandesBoucles, lireBoucle, enchainerDemandes } from './boucles.js'; import { casesAutour, caseDe, choisirListe, deplier, reunirGrand, lireCircuits, PLUS_PROCHES, requeteCircuits, requeteListe, requeteTraces } from './circuits.js'; import { boite, distance, distanceLigne, joindreAnneaux } from './geo.js'; import { estPrecis, groupe, ressemble, simple } from './envies.js';

export class ErreurService extends Error {
  constructor(service, detail) { super(`${service} : ${detail}`); this.service = service; }
}
// Écran verrouillé ou autre app ouverte : le téléphone coupe les téléchargements. On attend le retour, puis on redemande.
let masquee = 0; globalThis.document?.addEventListener?.('visibilitychange', () => { if (document.hidden) masquee = Date.now(); });
async function revenue(debut) { if (!globalThis.document || !(document.hidden || masquee >= debut)) return false; while (document.hidden) await pause(400); await pause(500); return true; }
// Le réseau coupe en pleine recherche : on attend un peu qu'il revienne au lieu d'user les essais, puis on le dit franchement. L'attente compte depuis la coupure, pas à chaque demande.
let coupe = horsLigne() ? Date.now() : 0; globalThis.addEventListener?.('offline', () => { coupe = Date.now(); });
async function capter(suivre) {
  if (!horsLigne()) return; coupe ||= Date.now(); suivre?.('Pas de réseau : je reprends dès que ça capte'); while (horsLigne() && Date.now() - coupe < 15000) await pause(500);
  if (horsLigne()) throw new ErreurService('Réseau', 'pas de connexion. Réessaie quand ça capte : ce qui est déjà chargé est gardé.');
}
// Une coupure d'un instant ne doit pas faire échouer toute une recherche : deux nouveaux essais, espacés d'au moins une seconde comme le demande Nominatim.
async function appeler(service, url, options = {}, delai = 70000, encore = 3, coups = 2) {
  await capter(); let r; const debut = Date.now();
  try { r = await fetch(url, { ...options, signal: AbortSignal.timeout(delai) }); }
  catch (e) { if (encore && await revenue(debut)) return appeler(service, url, options, delai, encore - 1); if (coups && e.name !== 'TimeoutError') { await pause(1300 * (3 - coups)); return appeler(service, url, options, delai, encore, coups - 1); } throw new ErreurService(service, e.name === 'TimeoutError' ? 'pas de réponse à temps' : 'injoignable depuis ce navigateur'); }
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

// ---- Lieux cités dans la description ----
const pause = ms => new Promise(s => setTimeout(s, ms));
// IGN (France) : base de noms officielle, tolérante aux fautes. Les rues, quartiers et ruisseaux sont écartés.
function lireIgn(j, nom) {
  const types = [[/refuge|g[iî]te/, 'refuge'], [/^col$|^pas$/, 'col'], [/^lac$|retenue|plan d'eau/, 'lac'], [/cascade/, 'cascade'], [/sommet|pic$/, 'sommet'], [/plaine|plateau/, 'plateau'], [/hameau|lieu-dit|commune|village|chef-lieu/, 'village']];
  return (j.features || []).flatMap(f => { const p = f.properties, n = [p.name].flat()[0], cat = p.category || [], force = ressemble(nom, n); if (!force || cat.some(c => /cours d'eau|quartier|voie|route|transport|t[ée]l[ée]ph[ée]rique|remont[ée]e|parking|r[ée]servoir|construction|canalisation/.test(c))) return []; const type = types.find(([r]) => cat.some(c => r.test(c)))?.[1] || 'lieu'; return [{ nom: n, type: /^plateau|^alpe/i.test(n) ? 'plateau' : type, coord: f.geometry.coordinates.slice(0, 2), force, source: 'IGN' }]; });
}
function lireNominatim(j, nom) {
  return (Array.isArray(j) ? j : []).flatMap(x => { const n = x.name || x.display_name?.split(',')[0], force = ressemble(nom, n), k = `${x.category}/${x.type}`; if (!force || !/^(natural|place|water|tourism|mountain_pass|leisure|landuse|information|waterway\/waterfall|boundary\/(protected_area|national_park)|amenity\/shelter)/.test(k) || /river|stream|artwork|chalet|apartment|picnic/.test(k)) return [];
    const type = /alpine_hut/.test(k) ? 'refuge' : /wilderness_hut|shelter/.test(k) ? 'cabane' : /saddle|mountain_pass/.test(k) ? 'col' : /water$|lake|reservoir|pond/.test(k) ? 'lac' : /waterfall/.test(k) ? 'cascade' : /peak|volcano/.test(k) ? 'sommet' : /viewpoint/.test(k) ? 'point de vue' : /place\/(village|town|hamlet|city|suburb|isolated_dwelling)/.test(k) ? 'village' : /^plateau|^alpe/i.test(n) ? 'plateau' : /hotel|guest_house|hostel/.test(k) ? 'gite' : 'lieu', b = (x.boundingbox || []).map(Number), c = [Number(x.lon), Number(x.lat)];
    return [{ nom: n, type, coord: c, force, source: 'OpenStreetMap', ...(type === 'lac' && b.length === 4 ? { portee: Math.max(250, Math.round(distance([b[2], b[0]], [b[3], b[1]]) / 2 + 150)) } : {}) }]; });
}
const situes = new Map(); let dernierNominatim = 0;
// Cherche un nom à moins de `km` du départ. Renvoie les points d'un même endroit, ou rien.
export async function situer(nom, centre, pays, km = 45) {
  const cle = `${nom.toLowerCase()}|${centre.map(v => v.toFixed(2))}`; if (situes.has(cle)) return situes.get(cle);
  const b = boite(centre, km), garde = await memoZone('lieu|' + cle); if (garde) { situes.set(cle, garde); return garde; }
  const u1 = new URL('https://data.geopf.fr/geocodage/search'), u2 = new URL('https://nominatim.openstreetmap.org/search'); let rates = 0;
  u1.search = new URLSearchParams({ q: nom, index: 'poi', lat: centre[1].toFixed(4), lon: centre[0].toFixed(4), limit: '12' }); u2.search = new URLSearchParams({ q: nom, format: 'jsonv2', limit: '12', viewbox: [b.ouest, b.nord, b.est, b.sud].map(v => v.toFixed(4)).join(','), bounded: '1', 'accept-language': 'fr' });
  const lire = async (service, u, f) => { try { return f(await (await appeler(service, u, {}, 12000)).json(), nom); } catch { rates++; return []; } };
  // Nominatim demande une requête par seconde au plus.
  const nominatim = async () => { const t = Math.max(Date.now(), dernierNominatim + 1100); dernierNominatim = t; await pause(t - Date.now()); return lire('Nominatim', u2, lireNominatim); };
  const tous = (await Promise.all([['fr', 'it', 'ch', 'es', 'ad'].includes(pays) ? lire('IGN', u1, lireIgn) : [], nominatim()])).flat().filter(p => distance(p.coord, centre) < km * 1000), l = [];
  for (const p of tous.sort((a, b) => b.force - a.force)) if (!l.some(q => q.type === p.type && distance(q.coord, p.coord) < 150)) l.push(p);
  const g = groupe(l, centre, estPrecis(nom)); if (g.length || !rates) { situes.set(cle, g); if (g.length) memoZone('lieu|' + cle, g); } return g;
}
// Secteur qui contient le départ et tous les lieux demandés, calé sur une grille : deux recherches voisines partagent les mêmes données.
export function secteurPour(depart, points, rayonKm, max = 35) {
  if (!points.length) return { coord: depart, rayonKm };
  const tous = [depart, ...points], loin = c => Math.max(...tous.map(p => Math.max(distance([p[0], c[1]], c), distance([c[0], p[1]], c)))) / 1000; if (loin(depart) + 5 <= rayonKm) return { coord: depart, rayonKm };
  const milieu = i => { const v = tous.map(p => p[i]); return Math.round((Math.min(...v) + Math.max(...v)) / 2 * 20) / 20; }, c = [milieu(0), milieu(1)];
  return { coord: c, rayonKm: Math.min(max, Math.max(12, Math.ceil((loin(c) + 6) / 2) * 2)) };
}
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
    if (e.type === 'way' && e.geometry) { equipes.push({ nom: t.name || '', type: t.highway === 'via_ferrata' || t.via_ferrata_scale ? 'via ferrata' : 'passage équipé', ...(t.via_ferrata_scale ? { cote: t.via_ferrata_scale } : {}), ligne: geom(e.geometry) }); continue; }
    if (t.boundary) { if (t.name) parcs.add(t.name); continue; }
    const lon = e.lon ?? e.center?.lon, lat = e.lat ?? e.center?.lat;
    if (lon == null) continue;
    const beau = t.tourism === 'viewpoint' ? 'point de vue' : t.natural === 'water' ? 'lac' : t.waterway === 'waterfall' ? 'cascade' : t.natural === 'peak' ? 'sommet' : t.amenity === 'drinking_water' ? 'eau' : null;
    if (beau === 'lac' && (/^(basin|wastewater|canal|river|stream|lock)$/.test(t.water || '') || /usine|bassin|piscine|lagunage|retenue (collinaire|d)/i.test(t.name || ''))) continue; // ni lac artificiel technique, ni rivière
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
      ouverture: t.opening_hours || null, reserver: lien(t['website:booking'] || t['reservation:website'] || t['booking:website'] || t['contact:booking']), mail: t.email || t['contact:email'] || null, ...(['refuge', 'cabane', 'gite'].includes(type) ? { confort: confortOsm(t), ...etatOsm(t) } : {}),
      ...(t.winter_room === 'yes' || /24\/7|Dec|Jan|Feb/.test(t.opening_hours || '') ? { hiver: true } : {}), ...(type === 'camping' && (/^no$/.test(t.tents || '') || /^(private|no|members)$/.test(t.access || '') || t.group_only === 'yes' || /^(yes|obligatory|designated)$/.test(t.nudism || '') || /\bFKK\b/.test(t.name || '')) ? { sansTente: true } : {}), ...(type === 'aéroport' ? { sansRoute: true } : {}), source: `https://www.openstreetmap.org/${e.type}/${e.id}` });
  }
  return { lieux, equipes, glaciers, spots, parcs: [...parcs].slice(0, 12) };
}
export function lireRefugesInfo(json) {
  const types = { 7: 'cabane', 9: 'refuge', 10: 'refuge' };
  return (json.features || []).filter(f => types[f.properties?.type?.id]).map(f => {
    const p = f.properties;
    return { type: types[p.type.id], nom: p.nom, coord: f.geometry.coordinates.slice(0, 2).map(Number), alt: Number(p.coord?.alt) || null,
      ...etatRi(p), ...signalement(p), tel: String(p.proprio?.valeur || '').match(/(?:\+|00)[\d .]{9,18}\d|\b0\d(?:[ .]?\d\d){4}\b/)?.[0] || null, site: lien(String(p.remarque?.valeur || '').match(/https?:\/\/[^\s<>"')]+/)?.[0]), hiver: p.type.id === 7 || /en hiver|refuge d.hiver|local d.hiver/i.test(JSON.stringify(p.remarque || '') + JSON.stringify(p.acces || '')) || undefined, source: lien(p.lien), genre: p.type.valeur, confort: confortRi(p) };
  });
}
export const lirePassages = json => (json.features || []).filter(f => f.properties?.type?.id === 3).map(f => ({ nom: f.properties.nom, type: 'passage délicat', source: lien(f.properties.lien), ligne: [f.geometry.coordinates.slice(0, 2).map(Number)] }));
const PREFIXE = { refuge: 'R', cabane: 'K', camping: 'T', gite: 'G', col: 'C', gare: 'A', 'aéroport': 'A', parking: 'A', village: 'A' };
const PLAFOND = { R: 70, K: 40, T: 30, G: 50, C: 130, A: 120 };
// Le local d'hiver est souvent à côté du refuge gardé, avec presque le même nom : chacun garde sa propre fiche.
const LOCAL = /hiver|hivernal|hors[- ]gardiennage|non[- ]gard|winterraum|invernale/i;
export function fusionner(osm, ri, centre, large = 1) {
  const lieux = osm.map(l => ({ ...l }));
  // Chaque fiche va à son vrai jumeau, une seule fois : même nom d'abord, puis le plus proche. Une casemate voisine ne prend pas la place du bivouac.
  const mots = x => new Set(String(x).toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/bivacco/g, 'bivouac').replace(/rifugio/g, 'refuge').split(/[^\p{L}\d]+/u).filter(w => w.length > 2)), paires = [], pris = new Set(), lies = new Set(), osmToits = lieux.filter(l => l.type === 'refuge' || l.type === 'cabane');
  for (const r of ri) for (const m of osmToits) { const d = distance(m.coord, r.coord); if (d < 200) { const a = mots(r.nom), b = mots(m.nom), n = [...a].filter(w => b.has(w)).length; paires.push([d - 200 * n / Math.max(1, Math.min(a.size, b.size)) - 60 * n / Math.max(1, a.size, b.size) + (LOCAL.test(r.nom) === LOCAL.test(m.nom) ? 0 : 250), r, m]); } }
  for (const [, r, m] of paires.sort((x, y) => x[0] - y[0])) {
    if (pris.has(m) || lies.has(r)) continue; pris.add(m); lies.add(r);
    fusionToit(m, r); m.alt ??= r.alt; m.fiche = r.source; m.recoupe = true; m.tel ??= r.tel; m.site ??= r.site; if (r.hiver) m.hiver = true; m.confort = { ...r.confort, ...m.confort, ...(r.confort?.garde != null ? { garde: r.confort.garde } : {}) }; if (r.confort?.garde === false) delete m.confort.tenu;
  }
  for (const r of ri) if (!lies.has(r)) lieux.push({ ...r, fiche: r.source });
  const vus = new Set(), n = {}, gites = [];
  return lieux.sort((a, b) => distance(a.coord, centre) - distance(b.coord, centre)).filter(l => {
    const cle = `${PREFIXE[l.type]}|${l.nom.toLowerCase()}|${l.coord.map(v => v.toFixed(2))}`;
    if (vus.has(cle)) return false;
    vus.add(cle);
    if (l.type === 'gite') { if (gites.some(g => distance(g, l.coord) < 1200)) return false; gites.push(l.coord); } // un lodge par village suffit, pour couvrir toute la zone
    const p = PREFIXE[l.type]; n[p] = (n[p] || 0) + 1;
    // Au-delà du plafond, un accès ou un toit reste sur la carte sans entrer dans les combinaisons : il sert s'il est demandé, ou en repli.
    if (n[p] > PLAFOND[p] * large) { if (p === 'C' || n[p] > PLAFOND[p] * large * 5) return false; l.surplus = true; }
    l.id = p + n[p]; return true;
  });
}
// Deux serveurs publics : le second est sollicité si le premier refuse ou traîne plus de 6 secondes.
// Celui qui vient de répondre passe en tête : un serveur en panne ne fait attendre qu'une fois, pas à chaque secteur.
let ordre = [...OVERPASS];
// `recevoir` : pour les gros fichiers de sentiers, chaque lot est transmis dès qu'il arrive. Un lot reçu deux fois est sans effet.
export async function overpass(requete, suivre, recevoir = null) {
  let erreur, encore = 5; const attentes = [0, 4000, 9000, 15000, 30000, 60000]; // on insiste de plus en plus doucement, sans abandonner la recherche au premier refus
  for (let k = 0; k < attentes.length; k++) {
    const attente = attentes[k], debut = Date.now();
    if (attente > 15000) for (let s = attente / 1000; s > 0; s -= 5) { suivre?.(`Serveurs de cartes saturés : nouvel essai dans ${s} s`); await pause(5000); } else if (attente) { suivre?.('Serveurs de cartes chargés, on patiente'); await pause(attente); }
    await capter(suivre); let fini = false, commence = false; const corps = new URLSearchParams({ data: requete }), stop = new AbortController();
    const [un, deux] = ordre, gagne = (u, r) => { if (u !== ordre[0]) ordre = [u, ...OVERPASS.filter(x => x !== u)]; return r; }, essai = async (u, retard) => {
      if (retard) { await Promise.race([pause(retard), echec]); if (commence && !fini) await echec; } if (fini) throw new Error('inutile'); // le second serveur n'est dérangé que si le premier refuse ou se tait
      const r = await fetch(u, { method: 'POST', body: corps, signal: AbortSignal.any ? AbortSignal.any([stop.signal, AbortSignal.timeout(95000)]) : stop.signal }).catch(e => { throw new ErreurService('OpenStreetMap', e.name === 'TimeoutError' ? 'pas de réponse à temps' : 'injoignable'); });
      if (!r.ok) throw new ErreurService('OpenStreetMap', `erreur ${r.status}`);
      commence = true; if (recevoir) { const lots = []; await lireElements(r, elements => { const l = compacter({ elements }); recevoir(l); lots.push(JSON.stringify(l) + '\n'); }).catch(e => { throw new ErreurService('OpenStreetMap', e.message); }); return gagne(u, lots); }
      const j = await r.json(); if (/error|timed out|out of memory/i.test(j.remark || '')) throw new ErreurService('OpenStreetMap', j.remark.slice(0, 140)); // calcul coupé : données partielles, refusées
      return gagne(u, j);
    };
    let rate; const echec = new Promise(s => { rate = s; }), premier = essai(un, 0); premier.catch(rate);
    try { const j = await Promise.any([premier, essai(deux, 6000)]); fini = true; stop.abort(); return j; } catch (e) { erreur = e.errors?.find(x => x.message !== 'inutile') || e; if (encore-- > 0 && await revenue(debut)) k = -1; }
  }
  throw /400/.test(erreur?.message) ? erreur : new ErreurService('OpenStreetMap', 'les serveurs publics de cartes sont saturés. Réessaie dans quelques minutes : ce qui est déjà chargé est gardé.');
}
// Lieux, sentiers et relief demandés en même temps, par carrés d'environ 30 km, gardés 30 jours sur l'appareil.
export async function chargerTout(coord, rayonKm, suivre = () => {}, decoder) {
  const attente = chargerZone(coord, rayonKm); attente.catch(() => {});
  const b = boite(coord, rayonKm), n = Math.max(1, Math.ceil(rayonKm * 2 / 34)), carres = [], recus = []; let faits = 0;
  if (zones.has([...coord.map(v => v.toFixed(3)), rayonKm].join())) { const z = await Promise.race([attente, pause(0)]); if (z?.reseau) return z; }
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) carres.push({ ouest: b.ouest + (b.est - b.ouest) * i / n, est: b.ouest + (b.est - b.ouest) * (i + 1) / n, sud: b.sud + (b.nord - b.sud) * j / n, nord: b.sud + (b.nord - b.sud) * (j + 1) / n });
  const r = new Reseau(), relief = Relief.charger(boite(coord, rayonKm + 1), decoder); relief.catch(() => {});
  const lire = async () => { for (let c; (c = carres.shift());) {
    const cle = 'reseau|' + Object.values(c).map(v => v.toFixed(4)); const recevoir = l => r.ajouter(l);
    if (!await relire(cle, recevoir)) conserver(cle, await overpass(requeteReseau(c), suivre, recevoir)); suivre(n > 1 ? `Sentiers chargés : ${++faits} secteur${faits > 1 ? 's' : ''} sur ${n * n}` : 'Sentiers chargés');
  } };
  const sentiers = Promise.all([lire(), attente.then(lire)]); sentiers.catch(() => {});
  const zone = await attente; if (zone.reseau) return zone;
  suivre('Refuges, cols et accès chargés');
  const [rel] = await Promise.all([relief, sentiers]); suivre('Analyse du terrain'); await pause(0);
  for (const l of zone.lieux) { const z = rel.alt(...l.coord); if (l.alt == null && Number.isFinite(z)) l.alt = Math.round(z); }
  r.construire(zone.lieux, rel, zone.glaciers, zone.equipes);
  // Une gare sans vraie route à moins de 300 m est une station d'altitude (funiculaire, crémaillère) : ce n'est pas un départ.
  const routes = r.aretes.filter(a => /^(primary|secondary|tertiary|unclassified|residential|living_street)$/.test(r.voies[a.v].highway || ''));
  zone.lieux = zone.lieux.filter(l => l.type !== 'gare' || routes.some(a => a.pres(l.coord, .006, .004) && distanceLigne(l.coord, a.c) < 300));
  Object.defineProperties(zone, { reseau: { value: r, configurable: true }, relief: { value: rel, configurable: true } }); // hors sauvegarde
  return zone;
}
const zones = new Map();
// Zones gardées 30 jours sur l'appareil, pour ménager les serveurs publics.
async function memoZone(cle, valeur) {
  try {
    caches.delete('zones-v7'); caches.delete('zones-v8'); caches.delete('zones-v9'); caches.delete('zones-v10'); const c = await caches.open('zones-v11'), u = `https://zone.invalid/${encodeURIComponent(cle)}`;
    if (valeur) { await c.put(u, new Response(JSON.stringify({ le: Date.now(), valeur }))); return null; }
    const j = await (await c.match(u))?.json(); return j && Date.now() - j.le < 30 * 864e5 ? j.valeur : null;
  } catch { return null; }
}
// Sentiers gardés 30 jours, ligne par ligne. Une réserve incomplète ou trop vieille est ignorée : on retélécharge.
const RESERVE = 'sentiers-v1', MOIS = 30 * 864e5, adresse = cle => `https://zone.invalid/${encodeURIComponent(cle)}`;
async function relire(cle, recevoir) {
  try { const r = await (await caches.open(RESERVE)).match(adresse(cle)); if (!r || !(Date.now() - r.headers.get('x-le') < MOIS)) return false; let fin = 0; const n = await lireLignes(r, x => { if (x.fin) fin = x.fin; else recevoir(x); }); return fin === n - 1 && fin > 0; } catch { return false; }
}
let menage = null;
async function conserver(cle, lots) {
  try {
    const c = await caches.open(RESERVE); await c.put(adresse(cle), new Response(new Blob([...lots, `{"fin":${lots.length}}\n`]), { headers: { 'x-le': String(Date.now()) } }));
    // Une fois par visite : les vieux secteurs partent, pour ne pas remplir le téléphone.
    await (menage ??= (async () => { const l = []; for (const k of await c.keys()) l.push([+(await c.match(k))?.headers.get('x-le') || 0, k]); l.sort((a, b) => b[0] - a[0]); for (const [, k] of l.filter(([le], i) => i >= 30 || Date.now() - le > MOIS)) await c.delete(k); const z = await caches.open('zones-v6'); for (const k of await z.keys()) if (k.url.includes('/reseau%7C')) await z.delete(k); })());
  } catch { /* pas de réserve : le secteur sera retéléchargé la prochaine fois */ }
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

// Refuges d'un secteur, sans les sentiers : assez léger pour choisir ses nuits avant de lancer la recherche.
const lits = new Map();
export async function litsAutour(centre, rayonKm, suivre = () => {}) {
  const c = centre.map(v => +v.toFixed(2)), cle = `lits|${c}|${Math.ceil(rayonKm / 4) * 4}`, b = boite(c, Math.ceil(rayonKm / 4) * 4), z = [b.sud, b.ouest, b.nord, b.est].map(v => v.toFixed(5)).join(',');
  if (!lits.has(cle)) {
    const p = memoZone(cle).then(async m => {
      if (m) return m; const [o, r] = await Promise.allSettled([overpass(`[out:json][timeout:40];(nwr["tourism"~"^(alpine_hut|wilderness_hut|guest_house|hostel|hotel|camp_site)$"](${z});nwr["shelter_type"~"^(basic_hut|lean_to)$"](${z}););out tags center 900;`, suivre), appeler('refuges.info', `https://www.refuges.info/api/bbox?bbox=${[b.ouest, b.sud, b.est, b.nord].map(v => v.toFixed(5))}&type_points=refuge,gite,cabane&nb_points=all&format=geojson&detail=complet&format_texte=texte`, {}, 30000).then(x => x.json())]);
      if (o.status === 'rejected' && r.status === 'rejected') throw o.reason; const l = fusionner(o.value ? lireOverpass(o.value).lieux : [], r.value ? lireRefugesInfo(r.value) : [], c, 3); if (o.value && r.value) memoZone(cle, l); return l;
    }); lits.set(cle, p); p.catch(() => lits.delete(cle));
  }
  return lits.get(cle);
}
// Pays, région et parcs de chaque emplacement de tente. Gardé 30 jours. Au-delà de 25 s, on s'en passe : les règles sont alors « à vérifier ».
export async function reglesAutour(points) {
  const cle = `tente|${points.map(p => p.map(v => v.toFixed(4)))}`, garde = await memoZone(cle); if (garde) return garde;
  const l = lireRegles(await Promise.race([overpass(requeteRegles(points)), pause(25000).then(() => { throw new Error('pas de réponse à temps'); })]), points.length); if (l.some(Boolean)) memoZone(cle, l); return l;
}
// BRouter : calcul d'itinéraire libre, sur les sentiers OpenStreetMap. Une seule demande à la fois.
const memoire = new Map(); let file = Promise.resolve();
export function urlBrouter(points, { sac, ferrata, interdits = [] }) {
  const u = new URL('https://brouter.de/brouter');
  u.search = new URLSearchParams({ lonlats: points.map(p => p.slice(0, 2).map(v => v.toFixed(6)).join(',')).join('|'), profile: 'hiking-mountain', alternativeidx: '0', format: 'geojson',
    'profile:SAC_scale_limit': String(sac), 'profile:SAC_scale_preferred': String(Math.min(sac, 2)), 'profile:hiking_routes_preference': '0.05', // ne pas ramener vers les grands itinéraires balisés
    'profile:SAC_access_penalty': '40', // quelques mètres trop difficiles ne valent pas 30 km de détour ; ils restent signalés
    'profile:via_ferrata_scale_limit': ferrata ? String(ferrata === true ? 2 : ferrata) : '-1', ...(interdits.length ? { nogos: interdits.map(p => `${p[0].toFixed(6)},${p[1].toFixed(6)},10`).join('|') } : {}) });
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
// Un morceau de tracé entre deux points, à pied : BRouter, puis l'itinéraire piéton de l'IGN en France s'il ne répond pas. L'app ne demande que les morceaux qui manquent, un à la fois.
export const urlTroncon = (a, b, mode) => { const u = new URL(urlBrouter([a, b], { sac: 3 })); u.searchParams.set('profile:hiking_routes_preference', '0'); u.searchParams.set('profile:Offroad_factor', mode === 'route' ? '-2' : '1'); return u.href; };
export async function relier(a, b, mode) {
  const demande = file.then(async () => {
    let texte; try { texte = await (await appeler('BRouter', urlTroncon(a, b, mode), {}, 20000, 1, 1)).text(); }
    catch (e) { if (/position not mapped|no track found|not found/i.test(e.message)) throw new Error('Aucun chemin connu ne relie ces deux points.'); throw e; }
    let f; try { f = JSON.parse(texte).features[0]; } catch { if (/not mapped|no track|not found/i.test(texte)) throw new Error('Aucun chemin connu ne relie ces deux points.'); throw new ErreurService('BRouter', 'réponse illisible'); }
    return lireBrouter(f);
  });
  file = demande.then(() => pause(250), () => pause(600));
  try { return await demande; } catch (e) { if (!(e instanceof ErreurService) || e.service === 'Réseau') throw e; const x = await relierIgn(a, b).catch(() => null); if (x) return x; throw new Error('Le serveur de tracés ne répond pas.'); }
}
// Sans la nature du sol ni la difficulté : c'est « non renseigné », jamais deviné.
async function relierIgn(a, b) {
  if (![a, b].every(c => c[0] > -5.5 && c[0] < 9.7 && c[1] > 41.2 && c[1] < 51.2)) return null;
  const f = v => v.map(x => x.toFixed(6)).join(), j = await (await appeler('IGN', `https://data.geopf.fr/navigation/itineraire?resource=bdtopo-osrm&start=${f(a)}&end=${f(b)}&profile=pedestrian&optimization=shortest&getSteps=false&getBbox=false&distanceUnit=meter`, {}, 15000, 1, 1)).json(), l = j.geometry?.coordinates; if (!(l?.length > 1)) return null;
  const coords = await altitudesIGN(l); return coords && { coords, segments: [{ m: Math.round(j.distance) || 1, tags: {} }] };
}
// Le village du départ et son pays, pour nommer la sortie.
export async function nommerDepart([lon, lat]) {
  const u = new URL('https://nominatim.openstreetmap.org/reverse'); u.search = new URLSearchParams({ lat: lat.toFixed(4), lon: lon.toFixed(4), format: 'jsonv2', zoom: '14', addressdetails: '1', 'accept-language': 'fr' });
  const t = Math.max(Date.now(), dernierNominatim + 1100); dernierNominatim = t; await pause(t - Date.now()); const j = await (await appeler('Nominatim', u, {}, 8000, 0, 0)).json(), a = j.address || {};
  return { nom: j.name || a.village || a.hamlet || a.town || a.city || null, pays: a.country_code || null };
}
export function lireBrouter(f) {
  const lignes = f.properties.messages || [], iD = lignes[0]?.indexOf('Distance'), iT = lignes[0]?.indexOf('WayTags');
  let derniere = 0;
  const coords = f.geometry.coordinates.map(([x, y, z]) => { if (Number.isFinite(z)) derniere = z; return [x, y, derniere]; });
  const segments = lignes.slice(1).map(l => ({ m: Number(l[iD]) || 0, tags: Object.fromEntries(String(l[iT] || '').split(' ').filter(s => s.includes('=')).map(s => { const i = s.indexOf('='); return [s.slice(0, i), s.slice(i + 1)]; })) }));
  return { coords, segments };
}

// Altitudes officielles IGN (RGE ALTI), sans clé. Hors de France, l'IGN répond -99999 : on garde alors celles de BRouter.
// Service lent ou en panne : on n'attend pas à chaque étape, la fiche dit alors que l'altitude vient du relief.
let panneIgn = 0;
export async function altitudesIGN(coords) {
  if (Date.now() - panneIgn < 60000) return null;
  if (!coords.every(c => c[0] > -5.5 && c[0] < 9.7 && c[1] > 41.2 && c[1] < 51.2)) return null;
  const z = [], t0 = Date.now();
  try {
    for (let i = 0; i < coords.length; i += 2000) {
      const l = coords.slice(i, i + 2000), j = await (await appeler('IGN', 'https://data.geopf.fr/altimetrie/1.0/calcul/alti/rest/elevation.json', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ lon: l.map(c => c[0]).join('|'), lat: l.map(c => c[1]).join('|'), resource: 'ign_rge_alti_wld', delimiter: '|', indent: 'false', measures: 'false', zonly: 'true' }) }, 9000)).json();
      z.push(...j.elevations);
      if (j.elevations.some(v => !(v > -500))) return null;
    }
  } catch { if (Date.now() - t0 > 4000) panneIgn = Date.now(); return null; }
  return z.length === coords.length ? coords.map((c, i) => [c[0], c[1], z[i]]) : null;
}

// Petite question à la carte, sans insister : une chance par serveur.
export async function overpassLeger(requete) {
  let erreur; for (const u of ordre) try { const r = await fetch(u, { method: 'POST', body: new URLSearchParams({ data: requete }), signal: AbortSignal.timeout(30000) }); if (!r.ok) throw new Error(`erreur ${r.status}`); const j = await r.json(); if (/error|timed out|out of memory/i.test(j.remark || '')) throw new Error('calcul coupé'); return j; } catch (e) { erreur = e; }
  throw erreur;
}
// Circuits balisés, parkings et sommets autour d'un lieu, gardés 30 jours. Trois essais : sans eux, les sorties se calculent quand même.
export async function circuitsAutour(coord) {
  const cle = `circuits|${coord.map(v => v.toFixed(3))}`, garde = await memoZone(cle); if (garde) return garde; let erreur;
  for (const attente of [0, 3000, 8000]) try { await pause(attente); const l = lireCircuits(await overpassLeger(requeteCircuits(coord))); memoZone(cle, l); return l; } catch (e) { erreur = e; } throw erreur;
}
// Pour l'onglet « Carte » : les circuits dans un rayon, du plus proche au plus loin, par pages. La liste et chaque tracé sont gardés 30 jours : rien n'est demandé deux fois.
const insister3 = async f => { let erreur; for (const attente of [0, 3000, 8000]) try { await pause(attente); return await f(); } catch (e) { erreur = e; } throw erreur; }, tracesVues = new Map();
// D'abord les fichiers préparés sur le site ; le serveur public ne sert qu'ailleurs. Un fichier déjà lu et inchangé n'est pas redemandé.
let sommaire = null; const casesLues = new Map();
// L'application lit le site, toujours à jour : ces fichiers ne sont pas livrés avec elle, ils pèseraient trop.
async function preparer(f, court) {
  const r = await fetch(`${natif ? SITE : ''}circuits/${f}`, { signal: AbortSignal.timeout(court) }); if (!r.ok) throw new Error(`erreur ${r.status}`); return r.json();
}
const lireSommaire = () => (sommaire ||= preparer('index.json', 8000).then(x => { memoZone('circuits-prets', x); return x; }, async e => { const x = await memoZone('circuits-prets'); if (x) return x; throw e; }).catch(e => { sommaire = null; throw e; }));
async function lireCase(k) {
  const h = (await lireSommaire()).tuiles[k]; if (!h) return { c: [], l: [] }; const cle = `case|${k}|${h}`; if (!casesLues.has(cle)) { const p = memoZone(cle).then(x => x || preparer(`${k}.json?h=${h}`, 20000).then(x => { memoZone(cle, x); return x; })); casesLues.set(cle, p); p.catch(() => casesLues.delete(cle)); } return casesLues.get(cle);
}
// Tout ce qui est connu dans le rayon, du plus proche au plus loin : les départs, et les grands tracés qui y passent. Un tracé à cheval sur plusieurs cases compte une fois.
// `recu` donne ce qui est déjà lu, sans attendre le dernier fichier. Un fichier qui ne vient pas n'efface pas les autres : `rates` les compte.
async function circuitsPrets(coord, km, recu = null) {
  const { le, tours = [] } = await lireSommaire(), m = (x, y) => distance(coord, [x, y]) / 1000, lues = []; let rates = 0, dit = Date.now(), fini = false;
  const assembler = tout => {
    const grands = new Map(); if (tout) for (const g of lues.flatMap(x => x.g || [])) grands.get(g[0])?.push(g) ?? grands.set(g[0], [g]);
    const l = [...lues.flatMap(x => [...x.c, ...(x.f || [])]).filter(c => m(c[8], c[9]) <= km).map(c => deplier(c, lireTrace)), ...[...grands.values()].map(g => reunirGrand(g, coord, km, lireTrace)).filter(Boolean).map(g => Object.assign(g, { boucle: tours.includes(g.id) }))].map(x => [m(...x.depart), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]); return { circuits: l, reste: 0, le, rates, parkings: lues.flatMap(x => x.p || []).filter(p => m(p[0], p[1]) <= km) };
  };
  await Promise.all(casesAutour(coord, km).map(k => lireCase(k).catch(() => lireCase(k)).then(x => { lues.push(x); if (recu && !fini && Date.now() - dit > 300) { dit = Date.now(); recu(assembler(false)); } }, () => { rates++; }))); fini = true;
  if (!lues.length) throw new Error('injoignable'); return assembler(true);
}
// Les noms (cols, sommets, lacs, refuges) autour d'un point, pour nommer une boucle.
export async function nomsPres(coord, km = 8) { try { return (await Promise.all(casesAutour(coord, km).map(lireCase))).flatMap(x => x.l); } catch { return []; } }
// `large` : la carte montre trop grand pour le serveur public, seuls les fichiers préparés comptent.
// Les fichiers préparés d'abord, partout : eux seuls connaissent l'hiver. Au bord de ce qui est préparé, le serveur public complète, sans faire attendre ce qu'on a déjà. `recu(r, sur)` : `sur` quand les fichiers préparés sont tous lus.
export async function circuitsPres(coord, km, page = 0, large = false, recu = () => {}) {
  const k = caseDe(...coord), s = await lireSommaire().catch(() => null), pret = s && k in s.tuiles && !s.bords?.includes(k), r = s && !page ? await circuitsPrets(coord, km, x => recu(x, false)).catch(() => null) : null;
  if (r && (pret || large)) return r; if (large) return { circuits: [], reste: 0 }; if (r) recu(r, true);
  try { const p = await circuitsPublics(coord, km, page); if (!r) return p; const ids = new Set(r.circuits.map(c => c.id)); return { ...r, circuits: [...r.circuits, ...p.circuits.filter(c => !ids.has(c.id))], reste: p.reste }; } catch (e) { if (r?.circuits.length) return r; throw e; }
}
// De petites boucles tracées par l'app depuis un point, une demande à la fois. `recu` les donne dès qu'elles arrivent ; `encore()` dit si elles sont toujours attendues.
export async function bouclesPres(coord, recu, encore) {
  const p = coord.map(v => +v.toFixed(3)), cle = `boucles|${p}`, deja = await memoZone(cle); if (deja) { recu(deja); return; }
  const noms = await nomsPres(p), l = []; let erreur = null, rates = 0;
  for (const d of demandesBoucles(p, noms)) {
    if (l.length >= 6) break;
    try {
      const f = []; for (const u of d) { if (!encore()) return; const tour = file.then(() => appeler('BRouter', u, {}, 20000, 0, 0)).then(r => r.json()); file = tour.then(() => pause(250), () => pause(600)); f.push((await tour).features[0]); }
      const x = lireBoucle(enchainerDemandes(f), p, noms, l); if (x) { l.push(x); if (encore()) recu([...l]); }
    } catch (e) { erreur = e; if (++rates > 2) break; }
  }
  if (!l.length && erreur) throw erreur; if (!erreur || l.length > 2) memoZone(cle, l);
}
async function circuitsPublics(coord, km, page = 0) {
  const cle = `liste|${coord.map(v => v.toFixed(3))}|${km}`; let ids = await memoZone(cle); if (!ids) { ids = choisirListe(await insister3(() => overpassLeger(requeteListe(coord, km))), coord, km); memoZone(cle, ids); }
  const voulus = ids.slice(page * PLUS_PROCHES, (page + 1) * PLUS_PROCHES); await Promise.all(voulus.filter(id => !tracesVues.has(id)).map(async id => { const x = await memoZone(`trace|${id}`); if (x) tracesVues.set(id, x); }));
  const manque = voulus.filter(id => !tracesVues.has(id)); if (manque.length) { const lus = lireCircuits(await insister3(() => overpassLeger(requeteTraces(manque))), true).circuits; for (const id of manque) tracesVues.set(id, null); for (const c of lus) { const x = { ...c, lignes: c.lignes.map(l => simplifier(l, 6).map(p => p.map(v => +v.toFixed(5)))) }; tracesVues.set(c.id, x); memoZone(`trace|${c.id}`, x); } }
  return { circuits: voulus.map(id => tracesVues.get(id)).filter(Boolean), reste: Math.max(0, ids.length - (page + 1) * PLUS_PROCHES) };
}
// Trajet en voiture entre deux points proches (navette), sur les routes d'OpenStreetMap.
const trajetsVus = new Map();
export async function routeVoiture(a, b) {
  const cle = [...a, ...b].map(v => v.toFixed(4)).join(); if (trajetsVus.has(cle)) return trajetsVus.get(cle);
  try {
    const r = await fetch(`https://brouter.de/brouter?lonlats=${a.map(v => v.toFixed(5)).join()}|${b.map(v => v.toFixed(5)).join()}&profile=car-fast&alternativeidx=0&format=geojson`, { signal: AbortSignal.timeout(25000) }); if (!r.ok) return null;
    const p = (await r.json()).features?.[0]?.properties, km = p?.['track-length'] / 1000, minutes = p?.['total-time'] / 60; const o = km > 0 && minutes > 0 ? { km: Math.round(km), minutes: Math.round(minutes) } : null; if (o) trajetsVus.set(cle, o); return o;
  } catch { return null; }
}
// Suggestions pendant la frappe. France : complétion officielle de l'IGN. Ailleurs : Photon, moteur libre sur OpenStreetMap fait pour ça.
const GENRES = [[/^(peak|sommet|volcano|volcan)$|pic|^sommet/i, 'sommet', 'Sommet'], [/saddle|mountain_pass|^col$/i, 'col', 'Col'], [/alpine_hut|wilderness_hut|refuge/i, 'refuge', 'Refuge'], [/^(lac|water|lake)$|glacier/i, 'lac', 'Lac'], [/^(city|town|village|hamlet|commune|municipality|suburb|locality|quartier|lieu-dit habité)$/i, 'lieu', 'Village'], [/station|gare/i, 'gare', 'Gare']];
const genre = l => { for (const [r, t, n] of GENRES) if (l.some(x => r.test(x))) return [t, n]; return ['lieu', 'Lieu']; };
const suggIgn = async (texte, signal) => { const j = await (await fetch(`https://data.geopf.fr/geocodage/completion?text=${encodeURIComponent(texte)}&type=PositionOfInterest&maximumResponses=8`, { signal })).json();
  return (j.results || []).filter(r => r.metropole !== false && !/cours d'eau|mairie|office|route|voie|parking|canal|construction|quartier|t[ée]l[ée]ph[ée]rique|remont[ée]e/i.test((r.poiType || []).join()) && ((r.poiType || []).includes('commune') || !(r.poiType || []).includes('administratif'))).map(r => { const [type, sorte] = genre(r.poiType || []), nom = r.names?.[0] || r.fulltext.split(',')[0]; return { nom, detail: [sorte === 'Lieu' ? r.poiType?.[0] : sorte, r.zipcode && `${r.zipcode.slice(0, 2)}, France`].filter(Boolean).join(', '), type, coord: [r.x, r.y], pays: 'fr', rang: /commune/.test(r.poiType?.join()) ? 3 : type !== 'lieu' || r.poiType?.includes('montagne') ? 2 : 1 }; }); };
const suggPhoton = async (texte, signal, pres, zoom = 6) => { const j = await (await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(texte)}&lang=fr&limit=10${pres ? `&lon=${pres[0].toFixed(2)}&lat=${pres[1].toFixed(2)}&zoom=${zoom}` : ''}`, { signal })).json();
  return (j.features || []).flatMap(f => { const p = f.properties, k = p.osm_key, v = p.osm_value; if (!p.name || !(k === 'place' || k === 'natural' || k === 'mountain_pass' || (k === 'tourism' && /hut/.test(v)) || (k === 'railway' && v === 'station') || (k === 'boundary'))) return []; const [type, sorte] = genre([v, k]); return [{ nom: p.name, detail: [sorte, p.state || p.county, p.country].filter((x, i, l) => x && x !== p.name && l.indexOf(x) === i).join(', '), type, coord: f.geometry.coordinates.slice(0, 2), pays: (p.countrycode || '').toLowerCase(), rang: /city|town|village/.test(v) ? 3 : type !== 'lieu' || v === 'region' ? 2 : 1 }]; }); };
const vuesSugg = new Map();
// Le même lieu arrive des deux services : on garde le premier, à moins de 3 km et même nom.
function reunir(t, listes) {
  const cherche = simple(t), out = [];
  for (const x of listes.flat().map((x, i) => ({ ...x, note: (simple(x.nom).startsWith(cherche) ? 10 : simple(x.nom).includes(cherche) || aPeuPres(t, x.nom) ? 5 : 0) + x.rang * 2 - i * .05 })).sort((a, b) => b.note - a.note)) if (Number.isFinite(x.coord[0] + x.coord[1]) && !out.some(o => distance(o.coord, x.coord) < (simple(o.nom) === simple(x.nom) ? 8000 : 3000) && (simple(o.nom) === simple(x.nom) || (o.type === x.type && o.nom.includes(x.nom))))) out.push(x);
  return out.slice(0, 7);
}
// `partiel` reçoit les premiers résultats sans attendre le service le plus lent. Photon en panne est laissé de côté deux minutes.
let pannePhoton = 0;
export async function suggerer(texte, signal, pres = null, partiel = null) {
  const t = texte.trim().replace(/^(le )?sommet (du |de la |de l['’]|des |de |d['’])(?=\p{L}{2})/iu, ''), cle = `${t.toLowerCase()}|${pres ? pres.map(v => v.toFixed(1)) : ''}`; if (t.length < 2) return []; if (vuesSugg.has(cle)) return vuesSugg.get(cle);
  const recus = [[], []], suivre = (k, f) => f.then(l => { recus[k] = l; if (l.length && !signal?.aborted) partiel?.(reunir(t, recus)); });
  const r = await Promise.allSettled([suivre(0, suggIgn(t, signal)), Date.now() - pannePhoton < 120000 ? Promise.reject(new Error('en pause')) : suivre(1, suggPhoton(t, signal, pres).catch(e => { if (!signal?.aborted) pannePhoton = Date.now(); throw e; }))]); if (signal?.aborted && !recus.flat().length) return [];
  const l = reunir(t, recus); if (r.every(x => x.status === 'fulfilled')) vuesSugg.set(cle, l); else if (!l.length && r.every(x => x.status === 'rejected')) throw new Error('Suggestions indisponibles'); return l;
}
// Suggestions autour du départ, pour les points de passage : cols, lacs, refuges et sommets d'abord, du plus proche au plus loin.
export async function suggererPres(texte, signal, centre, km = 45) {
  const t = texte.trim(); if (t.length < 2) return []; const cherche = simple(t), noms = { col: 'Col', lac: 'Lac', cascade: 'Cascade', sommet: 'Sommet', refuge: 'Refuge', plateau: 'Plateau', village: 'Village' };
  const u = `https://data.geopf.fr/geocodage/search?q=${encodeURIComponent(t)}&index=poi&autocomplete=1&limit=15&lat=${centre[1].toFixed(4)}&lon=${centre[0].toFixed(4)}`;
  const officiel = async () => (await (await fetch(u, { signal })).json()).features?.flatMap(f => { const nom = [f.properties.name].flat()[0], cat = f.properties.category || []; if (!nom || cat.some(c => /cours d'eau|quartier|voie|route|transport|t[ée]l[ée]ph[ée]rique|remont[ée]e|parking|r[ée]servoir|construction|canalisation|epci|d[ée]partement|r[ée]gion|arrondissement/.test(c))) return []; const type = [[/refuge/, 'refuge'], [/^col$|^pas$/, 'col'], [/^lac$|plan d'eau/, 'lac'], [/cascade/, 'cascade'], [/sommet|pic$/, 'sommet'], [/plaine|plateau/, 'plateau'], [/hameau|commune|village/, 'village']].find(([r]) => cat.some(c => r.test(c)))?.[1] || 'lieu'; return [{ nom, type, coord: f.geometry.coordinates.slice(0, 2), detail: noms[type] || 'Lieu' }]; }) || [];
  const r = await Promise.allSettled([officiel(), Date.now() - pannePhoton < 120000 ? Promise.reject(new Error('en pause')) : suggPhoton(t, signal, centre, 11).then(l => l.map(x => ({ ...x, type: x.type === 'lieu' && x.detail.startsWith('Village') ? 'village' : x.type, detail: x.detail.split(',')[0] })))]);
  if (!signal?.aborted && r[1].status === 'rejected' && r[1].reason?.message !== 'en pause') pannePhoton = Date.now();
  if (r.every(x => x.status === 'rejected')) throw new Error('Suggestions indisponibles'); const out = [];
  for (const x of r.flatMap(x => x.value || []).map(x => ({ ...x, d: distance(x.coord, centre) / 1000 })).filter(x => x.d <= km && (simple(x.nom).split(/[^\p{L}\p{N}]+/u).some(m => cherche.split(/[^\p{L}\p{N}]+/u).some(c => c.length > 1 && m.startsWith(c))) || aPeuPres(t, x.nom))).sort((a, b) => (simple(b.nom).includes(cherche) - simple(a.nom).includes(cherche)) || (aPeuPres(t, b.nom) > 0) - (aPeuPres(t, a.nom) > 0) || a.d - b.d)) if (!out.some(o => simple(o.nom) === simple(x.nom) && distance(o.coord, x.coord) < 1500)) out.push({ nom: x.nom, type: x.type, coord: x.coord, detail: `${x.detail}, à ${x.d < 10 ? x.d.toFixed(1).replace('.', ',') : Math.round(x.d)} km du départ` });
  return out.slice(0, 7);
}
// Recherche mondiale demandée par un appui, jamais pendant la frappe : c'est la règle de Nominatim.
export async function chercherPartout(texte) {
  const u = new URL('https://nominatim.openstreetmap.org/search'); u.search = new URLSearchParams({ q: texte.trim(), format: 'jsonv2', limit: '8', addressdetails: '1', 'accept-language': 'fr' });
  const t = Math.max(Date.now(), dernierNominatim + 1100); dernierNominatim = t; await pause(t - Date.now());
  const l = (await (await appeler('Nominatim', u, {}, 12000)).json()).filter(x => /^(place|natural|boundary|mountain_pass|tourism|water|railway|leisure|landuse)$/.test(x.category)).map(x => { const [type, sorte] = genre([x.addresstype || '', x.type, x.category]), a = x.address || {}, nom = x.name || x.display_name.split(',')[0]; return { nom, detail: [sorte, a.state || a.county, a.country].filter((d, i, m) => d && d !== nom && m.indexOf(d) === i).join(', '), type, coord: [Number(x.lon), Number(x.lat)], pays: a.country_code || null, rang: 1 }; });
  return reunir(texte, [l]);
}
// Trajet depuis la ville, sur les routes de l'IGN (France seulement).
export async function routeIgn(a, b) {
  try { const r = await fetch(`https://data.geopf.fr/navigation/itineraire?resource=bdtopo-osrm&start=${a.map(v => v.toFixed(5)).join()}&end=${b.map(v => v.toFixed(5)).join()}&profile=car&optimization=fastest&getSteps=false&getBbox=false&distanceUnit=kilometer&timeUnit=minute`, { signal: AbortSignal.timeout(15000) }); if (!r.ok) return null; const j = await r.json(); return j.distance > 0 && j.duration > 0 ? { km: Math.round(j.distance), minutes: Math.round(j.duration) } : null; } catch { return null; }
}
