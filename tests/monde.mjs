// Petit massif inventé, sans réseau : relief calculé, sentiers, refuges, et un raccourci câblé qu'il ne faut pas prendre.
import zlib from 'node:zlib';
export const CENTRE = [7.1, 45.55];
const KX = 111.32 * Math.cos(CENTRE[1] * Math.PI / 180), KY = 110.57;
export const geo = (x, y) => [CENTRE[0] + x / KX, CENTRE[1] + y / KY];
// Des pics tous différents, posés par un essai qui a besoin d'une vraie crête à reconnaître : [x, y, hauteur, largeur] en km et en mètres.
export const PICS = [];
export const altitude = (lon, lat) => { const x = (lon - CENTRE[0]) * KX, y = (lat - CENTRE[1]) * KY; let h = 1750 + 75 * Math.min(9, Math.hypot(x, y)) + 130 * Math.cos(x * 1.5) + 130 * Math.cos(y * 1.2); for (const [a, b, haut, l] of PICS) { const d = Math.hypot(x - a, y - b) / l; if (d < 4) h += haut * Math.exp(-1.6 * d); } return h; };
// Un tour d'horizon crédible, toujours le même : une quarantaine de pics entre 5 et 16 km.
export function poserPics() { let g = 23; const al = () => (g = g * 16807 % 2147483647) / 2147483647; PICS.length = 0; for (let k = 0; k < 40; k++) { const a = (k * 9 + 7 * al()) * Math.PI / 180, d = 5 + 11 * al(); PICS.push([Math.sin(a) * d, Math.cos(a) * d, 350 + 1300 * al() ** 1.5, .5 + 1.1 * al()]); } }
const crc = b => { let c = ~0; for (const o of b) { c ^= o; for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1; } return ~c >>> 0; };
const bloc = (t, d) => { const l = Buffer.alloc(4), x = Buffer.concat([Buffer.from(t), d]), c = Buffer.alloc(4); l.writeUInt32BE(d.length); c.writeUInt32BE(crc(x)); return Buffer.concat([l, x, c]); };
const tuiles = new Map();
export function tuileRelief(z, x, y) {
  const cle = `${z}/${x}/${y}`; if (tuiles.has(cle)) return tuiles.get(cle); const N = 256, r = Buffer.alloc((N * 3 + 1) * N), n = 2 ** z; let k = 0;
  for (let j = 0; j < N; j++) { r[k++] = 0; const lat = Math.atan(Math.sinh(Math.PI * (1 - 2 * (y + (j + .5) / N) / n))) * 180 / Math.PI; for (let i = 0; i < N; i++) { const h = altitude((x + (i + .5) / N) / n * 360 - 180, lat) + 32768; r[k++] = h >> 8; r[k++] = h & 255; r[k++] = (h % 1) * 256; } }
  const e = Buffer.alloc(13); e.writeUInt32BE(N, 0); e.writeUInt32BE(N, 4); e[8] = 8; e[9] = 2;
  const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bloc('IHDR', e), bloc('IDAT', zlib.deflateSync(r, { level: 1 })), bloc('IEND', Buffer.alloc(0))]); tuiles.set(cle, png); return png;
}
const P = { D: [0, 0], R1: [6, 1], R2: [9, 8], R3: [1.5, 9.5], R4: [-6, 5], C1: [8.5, 4], C2: [5.5, 10], C3: [-2.5, 8.5] };
const NOMS = { R1: 'Refuge des Lacs', R2: 'Refuge du Vallon', R3: 'Refuge de la Crête', R4: 'Refuge du Plan' };
const ways = []; let id = 1000; const ident = {};
function sentier(a, b, tags, ondule = .25) {
  const [x0, y0] = P[a], [x1, y1] = P[b], L = Math.hypot(x1 - x0, y1 - y0), n = Math.round(L * 12), nodes = [], geometry = [];
  for (let i = 0; i <= n; i++) { const t = i / n, w = Math.sin(t * Math.PI * 4) * ondule * Math.sin(t * Math.PI), [lon, lat] = geo(x0 + (x1 - x0) * t - (y1 - y0) / L * w, y0 + (y1 - y0) * t + (x1 - x0) / L * w); geometry.push({ lon, lat }); nodes.push(i === 0 ? ident[a] ??= ++id : i === n ? ident[b] ??= ++id : ++id); }
  ways.push({ type: 'way', id: ++id, nodes, geometry, tags });
}
const S = { highway: 'path', sac_scale: 'mountain_hiking', trail_visibility: 'good', surface: 'ground' };
sentier('D', 'R1', S); sentier('R1', 'C1', S); sentier('C1', 'R2', { highway: 'path' }); sentier('R2', 'C2', S); sentier('C2', 'R3', S); sentier('R3', 'C3', S); sentier('C3', 'R4', S); sentier('R4', 'D', S); sentier('R1', 'R3', S); sentier('D', 'R3', S);
sentier('R2', 'R3', { ...S, name: 'Raccourci câblé', assisted_trail: 'yes', safety_rope: 'yes' }, 0);
// En option : un bon sentier sous la portion mal décrite entre C1 et R2, pour les essais de détour.
export function sentierDuBas() { const [a, b] = [P.C1, P.R2], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); P.V = [(a[0] + b[0]) / 2 + dy / l * .7, (a[1] + b[1]) / 2 - dx / l * .7]; sentier('C1', 'V', S); sentier('V', 'R2', S); }
const lieu = (c, name, tags) => { const [lon, lat] = geo(...c); return { type: 'node', id: ++id, lon, lat, tags: { name, ...tags } }; };
const cable = ways.at(-1);
export const LIEUX = { elements: [lieu(P.D, 'Le Hameau', { amenity: 'parking' }), lieu([.12, .02], 'Les Granges', { place: 'hamlet' }), lieu([8.4, 4.05], 'Glacier Express', { railway: 'station', station: 'funicular' }), lieu([5.6, 9.9], 'Gare du Sommet', { railway: 'station' }),
  ...Object.entries(NOMS).map(([k, n]) => lieu(P[k], n, { tourism: 'alpine_hut', capacity: '40', ...(k === 'R1' ? { website: 'https://exemple.fr/lacs', phone: '+33 4 00 00 00 01', email: 'lacs@exemple.fr', shower: 'yes', food: 'yes', drinking_water: 'yes', toilets: 'yes' } : k === 'R2' ? { 'website:booking': 'https://exemple.fr/reserver', winter_room: 'yes' } : {}) })),
  ...['C1', 'C2', 'C3'].map((k, i) => lieu(P[k], ['Col des Marmottes', 'Col du Vent', 'Col Perdu'][i], { natural: 'saddle' })),
  lieu([3, .7], 'Lac Bleu', { natural: 'water' }), lieu([5.4, 9.8], 'Cascade <b>Blanche</b>', { waterway: 'waterfall' }), lieu([-3, 7.6], 'Le Belvédère', { tourism: 'viewpoint' }), lieu([4, .5], 'Fontaine', { amenity: 'drinking_water' }), lieu([2, 5], 'Appartamento Rosa', { tourism: 'guest_house' }),
  { type: 'way', id: cable.id, geometry: cable.geometry, tags: cable.tags }] };
// En option : une seconde route au Col du Vent, pour les essais de traversée.
export function secondeRoute() { LIEUX.elements.push(lieu(P.C2, 'Parking du Vent', { amenity: 'parking' })); }
export const SENTIERS = { elements: ways };
// Un circuit balisé en boucle : Le Hameau, Refuge des Lacs, Refuge de la Crête, et un GR qui sort du secteur.
export const CIRCUITS = { elements: [{ type: 'relation', id: 77, tags: { route: 'hiking', network: 'lwn', name: 'Tour des Lacs', operator: 'Commune-Essai' }, members: [ways[0], ways[8], ways[9]].map(w => ({ type: 'way', ref: w.id, role: '', geometry: w.geometry })) }, { type: 'relation', id: 78, tags: { route: 'hiking', network: 'nwn', name: 'GR des Essais' }, members: [{ type: 'way', ref: ways[7].id, role: '', geometry: [null, ways[7].geometry[0]] }] }, ...LIEUX.elements.filter(e => e.tags?.amenity === 'parking')] };
// Dix ans de météo inventée : sec en septembre, pluvieux en juillet.
export function archive() { const d = { time: [], precipitation_sum: [], snowfall_sum: [], temperature_2m_min: [], temperature_2m_max: [], wind_gusts_10m_max: [] }; for (let t = Date.UTC(2016, 0, 1), i = 0; t < Date.UTC(2026, 0, 1); t += 864e5, i++) { const j = new Date(t), m = j.getUTCMonth() + 1; d.time.push(j.toISOString().slice(0, 10)); d.precipitation_sum.push(i % 10 < (m === 9 ? 1 : m === 7 ? 6 : 4) ? 8 : 0); d.snowfall_sum.push(m < 5 || m > 10 ? 3 : 0); d.temperature_2m_min.push(m > 5 && m < 10 ? 4 : -9); d.temperature_2m_max.push(m > 5 && m < 10 ? 14 : -1); d.wind_gusts_10m_max.push(i % 10 === 9 ? 80 : 30); } return { daily: d }; }
// Réponse simulée à une adresse, ou null si on ne la connaît pas.
// Sept jours fabriqués : beau, orage l'après-midi, tempête, beau, instable toute la journée, beau, orage non mesuré.
export function previsions(q) {
  const debut = new Date(new Date().toISOString().slice(0, 10)), jours = Array.from({ length: 7 }, (_, i) => new Date(+debut + i * 864e5).toISOString().slice(0, 10)), h = jours.flatMap((d, j) => Array.from({ length: 24 }, (_, x) => ({ d, j, x }))), l = f => h.map(f), cape = ({ j, x }) => (j === 6 ? null : j === 1 && x >= 14 && x < 19 ? 1500 : j === 4 && x > 3 && x < 23 ? 1200 : 20), un = z => ({ utc_offset_seconds: 0, elevation: z, daily: { time: jours, sunrise: jours.map(d => `${d}T06:00`), sunset: jours.map(d => `${d}T21:00`) }, hourly: { time: l(({ d, x }) => `${d}T${String(x).padStart(2, '0')}:00`), weather_code: l(({ j, x }) => (j === 1 && x >= 15 && x < 18 ? 95 : j === 2 ? 61 : 1)), temperature_2m: l(({ x }) => 6 + 6 * Math.sin((x - 8) / 24 * 6.28)), precipitation: l(({ j }) => (j === 2 ? 3 : 0)), precipitation_probability: l(o => (o.j === 6 ? null : cape(o) > 500 ? 70 : o.j === 2 ? 95 : 5)), cape: l(cape), wind_gusts_10m: l(({ j }) => (j === 2 ? 90 : 20)), freezing_level_height: l(() => 4000), snowfall: l(() => 0), visibility: l(() => 30000) } });
  const zs = q.get('elevation').split(',').map(Number); return zs.length > 1 ? zs.map(un) : un(zs[0]);
}
// Un car régional relie les deux bouts, une navette de village et un car scolaire doivent être ignorés.
const large = { minlon: 5.5, minlat: 45.2, maxlon: 6.4, maxlat: 45.9 }, car = (id, tags, bounds = large) => ({ type: 'relation', id, bounds, tags: { route: 'bus', ...tags } });
export const BUS = { elements: [{ type: 'count' }, car(1, { ref: '55', network: 'Cars Région', from: 'Aval', to: 'Ville', website: 'https://cars.example.org' }), car(2, { ref: 'M', name: 'Navette', from: 'Bas', to: 'Haut' }, { minlon: 5.9, minlat: 45.6, maxlon: 5.91, maxlat: 45.61 }), car(3, { ref: 'S26', from: 'Collège', to: 'Aval' }), { type: 'count' }, car(4, { ref: '55', network: 'Cars Région', from: 'Ville', to: 'Aval' }), car(5, { ref: 'T76', network: 'Cars Région', from: 'Hameau', to: 'Ville' }), { type: 'count' }, { type: 'node', id: 6, lat: 45.55, lon: 7.1, tags: { amenity: 'taxi', name: 'Taxi des Cimes', phone: '+33 4 76 00 00 00' } }, { type: 'node', id: 7, lat: 45.6, lon: 5.9, tags: { amenity: 'taxi' } }] };
export function horairesFabriques(q) {
  const t = Date.parse(q.get('time')), avant = q.get('arriveBy') === 'true', lieu = name => ({ name, tz: 'Europe/Paris' }), h = m => new Date(t + m * 6e4).toISOString().replace('.000', ''), un = (a, b) => ({ startTime: h(a), endTime: h(b), duration: (b - a) * 60, transfers: 0, legs: [{ mode: 'WALK', duration: 480, from: lieu('START'), to: lieu('Aval, mairie'), startTime: h(a), endTime: h(a + 8) }, { mode: 'BUS', displayName: '55', headsign: 'Ville', agencyName: 'Cars Région', agencyUrl: 'https://cars.example.org', from: lieu('Aval, mairie'), to: lieu('Le Hameau'), startTime: h(a + 8), endTime: h(b), duration: (b - a - 8) * 60 }] });
  return { itineraries: avant ? [un(-150, -80), un(-90, -20), un(-60, 30)] : [un(20, 95), un(80, 155), { startTime: h(5), endTime: h(400), legs: [{ mode: 'WALK', duration: 23700, from: lieu('START'), to: lieu('END'), startTime: h(5), endTime: h(400) }] }] };
}
// Bosses du relief simulé, avec leur vraie altitude, et les cols et refuges du séjour.
const bosse = ([x, y], nom, plus = {}) => { const e = lieu([x, y], nom, { natural: 'peak', ...plus }); e.tags.ele = String(Math.round(altitude(e.lon, e.lat))); return e; };
const SOMMETS = { elements: [...[[4.19, 5.24], [-4.19, 5.24], [4.19, 10.47], [-4.19, 10.47], [8.38, 5.24], [0, 5.24], [0, 10.47], [8.38, 0], [-8.38, 5.24], [4.19, -5.24]].map((c, i) => bosse(c, ['Pic des Essais', 'Aiguille du Test / Ago della Prova', 'Tête Ronde', 'Mont Cube', 'Grande Pointe', 'Petit Dôme', 'Signal du Nord', 'Pic de l’Est', 'Rocher Blanc', 'Tête du Sud'][i], i ? {} : { wikipedia: 'fr:Pic des Essais' })), ...LIEUX.elements.filter(e => e.tags?.natural === 'saddle' || e.tags?.tourism === 'alpine_hut')] };
export function repondre(u, corps = '') {
  const m = u.match(/terrarium\/(\d+)\/(\d+)\/(\d+)\.png/); if (m) return { type: 'image/png', corps: tuileRelief(+m[1], +m[2], +m[3]) };
  const j = o => ({ type: 'application/json', corps: Buffer.from(JSON.stringify(o)) }), q = decodeURIComponent(corps.replace(/\+/g, ' '));
  if (/geocodage\/completion/.test(u)) return j({ results: /ham/i.test(decodeURIComponent(u)) ? [{ fulltext: 'Le Hameau, 73000 Le Hameau', names: ['Le Hameau'], poiType: ['commune'], zipcode: '73000', x: 5.9, y: 45.6, metropole: true }] : [] });
  if (/photon\.komoot/.test(u) && /aigu/i.test(decodeURIComponent(u))) return j({ features: [['Maison-Rouge', 'place', 'village', [3.15, 48.55]], ['Aiguilles Rouges', 'place', 'region', [6.8633, 45.9587]]].map(([name, osm_key, osm_value, coordinates]) => ({ geometry: { coordinates }, properties: { name, osm_key, osm_value, state: 'Auvergne-Rhône-Alpes', country: 'France', countrycode: 'FR' } })) });
  if (/photon\.komoot/.test(u)) return j({ features: /ham/i.test(decodeURIComponent(u)) ? [{ geometry: { coordinates: CENTRE }, properties: { name: 'Le Hameau', osm_key: 'place', osm_value: 'village', state: 'Vallée d’Aoste', country: 'Italie', countrycode: 'IT' } }] : [] });
  // Un morceau tracé point par point : une route en léger zigzag, avec ses altitudes.
  if (/brouter\.de.*Offroad_factor/.test(u)) { const [a, b] = new URL(u).searchParams.get('lonlats').split('|').map(x => x.split(',').map(Number)), n = 24, coordinates = Array.from({ length: n + 1 }, (_, i) => [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n + (i % n ? (i % 2 ? 1e-4 : -1e-4) : 0), 1500 + Math.round((a[0] + (b[0] - a[0]) * i / n - 6.8) * 2000)]), m = Math.round(Math.hypot((b[0] - a[0]) * 78000, (b[1] - a[1]) * 111320)); return j({ features: [{ geometry: { coordinates }, properties: { messages: [['Distance', 'WayTags'], [String(m), 'highway=tertiary surface=asphalt']] } }] }); }
  // Une boucle depuis un point : un carré dans la direction demandée. Loin des montagnes simulées, un aller-retour, que l'app écarte.
  if (/brouter\.de.*engineMode=4/.test(u)) { const s = new URL(u).searchParams, [x, y] = s.get('lonlats').split(',').map(Number), r = +s.get('roundTripDistance') / 1e5, a = s.get('direction') * Math.PI / 180, p = (f, c) => [x + (Math.sin(a) * f + Math.cos(a) * c) * r * 1.4, y + (Math.cos(a) * f - Math.sin(a) * c) * r], coins = x < 5 ? [p(0, 0), p(2, 0), p(0, 0)] : [p(0, 0), p(1, 1), p(2, 0), p(1, -1), p(0, 0)], c = coins.slice(1).flatMap((q, i) => Array.from({ length: 12 }, (_, k) => [coins[i][0] + (q[0] - coins[i][0]) * k / 12, coins[i][1] + (q[1] - coins[i][1]) * k / 12, 1500])).concat([[x, y, 1500]]); return j({ features: [{ geometry: { coordinates: c }, properties: { 'filtered ascend': '240', messages: [['Distance', 'WayTags'], ['4000', 'highway=path']] } }] }); }
  if (/brouter\.de.*car-fast/.test(u)) return j({ features: [{ properties: { 'track-length': '26600', 'total-time': '2820' } }] });
  if (/navigation\/itineraire/.test(u)) return j({ distance: 337, duration: 263 });
  if (/geocodage\/search.*autocomplete=1/.test(u)) return j({ features: /perd/i.test(decodeURIComponent(u)) ? [{ geometry: { coordinates: geo(...P.C3) }, properties: { name: ['Col Perdu'], category: ['col', 'détail orographique'] } }] : [] });
  if (/geocodage\/search/.test(u)) return j({ features: [] });
  // L'onglet « Carte » : la liste (étendues seulement), puis les tracés demandés par leur numéro.
  if (/overpass/.test(u) && /hiking\|foot\|running/.test(q) && /out tags bb/.test(q)) { const n = q.match(/\((-?[\d.]+,-?[\d.]+,-?[\d.]+,-?[\d.]+)\)/)[1].split(',').map(Number); return j({ elements: CIRCUITS.elements.filter(e => e.type === 'relation').map(e => { const p = e.members.flatMap(m => m.geometry).filter(Boolean), X = p.map(q => q.lon), Y = p.map(q => q.lat), b = { minlat: Math.min(...Y), maxlat: Math.max(...Y), minlon: Math.min(...X), maxlon: Math.max(...X) }; return { type: 'relation', id: e.id, tags: e.tags, bounds: b }; }).filter(e => e.id === 77 && e.bounds.maxlat > n[0] && e.bounds.minlat < n[2] && e.bounds.maxlon > n[1] && e.bounds.minlon < n[3]) }); }
  if (/overpass/.test(u) && /relation\(id:/.test(q)) return j({ elements: CIRCUITS.elements.filter(e => e.type === 'relation' && q.includes(String(e.id))) });
  if (/overpass/.test(u) && /hiking\|foot\|running/.test(q)) return j(CIRCUITS);
  if (/overpass/.test(u) && /share_taxi/.test(q)) return j(BUS);
  if (/api\.transitous\.org/.test(u)) return j(horairesFabriques(new URL(u).searchParams));
  if (/overpass/.test(u) && /\^\(peak\|volcano\|saddle/.test(q)) return j(SOMMETS);
  if (/overpass/.test(u) && /"wikidata"/.test(q)) return j({ elements: [] });
  if (/overpass/.test(u)) return j(/piste:type/.test(q) ? SENTIERS : LIEUX);
  if (/nominatim.*Clermont/.test(u)) return j([{ display_name: 'Clermont-Ferrand, France', lon: '3.0870', lat: '45.7772', address: { country_code: 'fr' } }]);
  if (/nominatim.*reverse.*zoom=10/.test(u)) return j({ address: { village: 'Commune-Essai', country_code: 'it' } });
  if (/nominatim/.test(u)) return j([{ name: 'Le Hameau', category: 'place', type: 'village', display_name: 'Le Hameau, Italie', lon: String(CENTRE[0]), lat: String(CENTRE[1]), address: { country_code: 'it' } }]);
  if (/api\.open-meteo\.com.*hourly/.test(decodeURIComponent(u))) return j(previsions(new URL(u).searchParams));
  if (/refuges\.info/.test(u)) return j({ features: [] }); if (/archive-api/.test(u)) return j(archive());
  // Wikidata connaît trois refuges et un lac ; Commons donne leur auteur. Le Refuge du Plan n'y est pas : il est cherché sur place.
  if (/query\.wikidata\.org/.test(u)) return j({ results: { bindings: [...['R1', 'R2', 'R3'].map(k => [k, NOMS[k], 'refuge de montagne', P[k]]), ['L', 'Lac Bleu', 'lac', [3, .7]]].map(([k, nom, sorte, c]) => ({ i: { value: k }, iLabel: { value: nom }, tLabel: { value: sorte }, c: { value: `Point(${geo(...c).join(' ')})` }, img: { value: `http://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(nom)}.jpg` } })) } });
  if (/commons\.wikimedia/.test(u) && new URL(u).searchParams.get('titles')) return j({ query: { pages: Object.fromEntries(new URL(u).searchParams.get('titles').split('|').map((t, i) => [i + 1, { title: t, imageinfo: [{ thumburl: `https://thumb.wikimedia.org/x/500px-${i}.jpg`, descriptionurl: `https://commons.wikimedia.org/wiki/${encodeURIComponent(t)}`, mime: 'image/jpeg', width: 2000, height: 1300, extmetadata: { Artist: { value: 'Zoé' }, LicenseShortName: { value: 'CC BY-SA 4.0' } } }] }])) } });
  // Près du Belvédère, une photo prise sur place ; partout ailleurs, la seule photo est au Lac Bleu.
  const vise = /commons\.wikimedia/.test(u) && decodeURIComponent(u).match(/ggscoord=([\d.]+)\|([\d.]+)/), col = geo(-3, 7.6), auCol = vise && Math.hypot(vise[1] - col[1], vise[2] - col[0]) < .008;
  if (/commons\.wikimedia/.test(u)) return j({ query: { pages: { 1: { pageid: 1, title: 'File:Lac Bleu.jpg', coordinates: [{ lat: auCol ? col[1] : geo(3, .7)[1], lon: auCol ? col[0] : geo(3, .7)[0] }], imageinfo: [{ thumburl: 'https://thumb.wikimedia.org/x/320px-lac.jpg', descriptionurl: 'https://commons.wikimedia.org/wiki/File:Lac_Bleu.jpg', url: 'https://upload.wikimedia.org/x/lac.jpg', mime: 'image/jpeg', width: 2000, height: 1300, extmetadata: { Artist: { value: '<a href="#">Ana</a>' }, LicenseShortName: { value: 'CC BY-SA 4.0' } } }] } } } });
  return null;
}
