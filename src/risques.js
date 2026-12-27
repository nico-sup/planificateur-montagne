// Les risques connus d'une étape, lus à la source : bulletin d'avalanche, sentiers fermés, mouvements de terrain, pentes raides.
// Règle : une donnée absente est « inconnue ». Rien ici ne dit jamais qu'un endroit est sans danger.
import { cadreDe, cumul, dansAnneau, distance, presDe } from './geo.js';
export const SERVICES = {
  fr: jour => `https://static.avalanche.report/eaws_bulletins/${jour}/${jour}-FR.json`, // bulletins de Météo-France, relayés par les services européens d'avalanche
  ch: 'https://aws.slf.ch/api/bulletin/caaml/fr/geojson',
  terrain: ([o, s, e, n]) => `https://mapsref.brgm.fr/wxs/georisques/risques?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=ms:MVT_LOCALISE&COUNT=${MAX_TERRAIN}&SRSNAME=EPSG:4326&BBOX=${[s, o, n, e].map(v => v.toFixed(4)).join(',')},urn:ogc:def:crs:EPSG::4326&OUTPUTFORMAT=geojson`,
  fermetures: b => `https://api3.geo.admin.ch/rest/services/api/MapServer/identify?geometryType=esriGeometryEnvelope&geometry=${b.map(v => v.toFixed(4)).join(',')}&mapExtent=${b.map(v => v.toFixed(4)).join(',')}&imageDisplay=500,500,96&tolerance=0&layers=all:ch.astra.wanderland-sperrungen_umleitungen&lang=fr&sr=4326&returnGeometry=true&geometryFormat=geojson`,
};
export const MAX_TERRAIN = 1000, MAX_FERMETURES = 200, PRES_TERRAIN = 200;
export const NIVEAUX_AVALANCHE = [null, 'Faible', 'Limité', 'Marqué', 'Fort', 'Très fort'];
const DEGRES = { low: 1, moderate: 2, considerable: 3, high: 4, very_high: 5 };
const PROBLEMES = { new_snow: 'neige fraîche', wind_slab: 'neige soufflée', persistent_weak_layers: 'couches fragiles', wet_snow: 'neige mouillée', gliding_snow: 'glissement du manteau', cornices: 'corniches' };
const MOUVEMENTS = { 1: 'glissement de terrain', 2: 'éboulement ou chute de blocs', 3: 'coulée de boue', 4: 'effondrement', 5: 'érosion de berge' };
const HEURE = 36e5, metres = v => (/^\d+$/.test(v ?? '') ? +v : null);
const reduire = (b, nom, id) => ({ id, nom, de: Date.parse(b.validTime?.startTime), a: Date.parse(b.validTime?.endTime), publie: Date.parse(b.publicationTime) || null,
  niveaux: (b.dangerRatings || []).flatMap(d => (DEGRES[d.mainValue] ? [{ n: DEGRES[d.mainValue], bas: metres(d.elevation?.lowerBound), haut: metres(d.elevation?.upperBound), moment: { earlier: 'le matin', later: 'l’après-midi' }[d.validTimePeriod] || null }] : [])),
  problemes: [...new Set((b.avalancheProblems || []).map(p => PROBLEMES[p.problemType]).filter(Boolean))] });
// Un point tous les 150 m environ suffit pour savoir quels massifs on traverse.
export function echantillon(coords, pas = 150) { const l = [coords[0]]; for (const c of coords) if (distance(l.at(-1), c) >= pas) l.push(c); if (l.at(-1) !== coords.at(-1)) l.push(coords.at(-1)); return l; }
// Massifs touchés par la trace. `zones` : [{ id, nom, a: [anneaux] }]. `dehors` : part de l'étape hors de tout massif connu.
export function massifsTraverses(coords, zones) {
  const pts = echantillon(coords), l = new Map(); let dehors = 0; const [x0, y0, x1, y1] = cadreDe(pts), utiles = zones.filter(z => z.a.some(a => { const c = cadreDe(a); return c[0] <= x1 && c[2] >= x0 && c[1] <= y1 && c[3] >= y0; }));
  for (const p of pts) { const z = utiles.find(q => q.a.some(a => dansAnneau(p, a))); if (z) l.set(z.id, z); else dehors++; }
  return { massifs: [...l.values()].map(({ id, nom }) => ({ id, nom })), dehors: dehors / pts.length };
}
export const lireFrance = (j, massifs) => (j.bulletins || []).flatMap(b => (b.regions || []).flatMap(r => { const m = massifs.find(x => x.id === r.regionID); return m ? [{ ...reduire(b, m.nom, m.id), source: 'fr' }] : []; }));
// La Suisse donne le contour avec le bulletin. Un secteur sans niveau reste dans la liste : il est « inconnu », pas oublié.
export const lireSuisse = j => (j.features || []).filter(f => f.geometry && f.properties?.regions?.length).map(f => { const r = f.properties.regions[0]; return { id: r.regionID, nom: r.name, a: (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).map(q => q[0]), b: { ...reduire(f.properties, r.name, r.regionID), source: 'ch' } }; });
const jourParis = t => new Date(t).toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' });
// Bulletin valable pendant la marche du jour demandé, sinon rien. On regarde à 11 h, heure de Paris à une heure près.
const couvre = (b, t) => b.niveaux.length > 0 && b.de <= t && t <= b.a;
export const instantDe = date => Date.parse(`${date}T10:00:00Z`);
// Ce qu'on peut dire du risque d'avalanche ce jour-là : le plus haut niveau des massifs traversés, jamais une moyenne.
export function jugerAvalanche(x, date, maintenant = Date.now()) {
  const massifs = x?.massifs || [], lus = x?.bulletins || [], a = t => { const l = massifs.map(m => lus.filter(b => b.id === m.id && couvre(b, t)).sort((p, q) => (q.publie || q.de) - (p.publie || p.de))[0]).filter(Boolean); return l.length ? { l, n: Math.max(...l.flatMap(b => b.niveaux.map(v => v.n))), manque: massifs.filter(m => !l.some(b => b.id === m.id)) } : null; };
  const jour = date && a(instantDe(date)), mois = date ? +date.slice(5, 7) : 0;
  if (jour) return { ...jour, pour: 'etape', complet: !jour.manque.length && x.dehors < .1 };
  const passe = date && date < jourParis(maintenant), actuel = passe ? null : a(maintenant);
  const motif = !massifs.length ? (x?.panne ? 'panne' : 'hors') : passe ? 'passe' : date && date > jourParis(maintenant) ? (mois >= 6 && mois <= 10 ? 'ete' : 'tot') : x.panne ? 'panne' : !date ? 'sansdate' : 'vide';
  return { n: null, motif, actuel, massifs };
}
// Mouvements de terrain recensés à moins de 200 m du chemin, avec leur place sur l'étape.
export function lireTerrain(j, coords) {
  const cadre = cadreDe(coords), d = cumul(coords);
  return (j.features || []).flatMap(f => { const c = f.geometry?.coordinates, type = MOUVEMENTS[f.properties?.type_mvt]; if (!type || !presDe(c, coords, PRES_TERRAIN, cadre)) return []; let k = 0, m = Infinity; coords.forEach((q, i) => { const e = distance(q, c); if (e < m) { m = e; k = i; } });
    const an = String(f.properties.date_deb_mvt || '').match(/\b(1[5-9]|20)\d\d\b/)?.[0] || null; return [{ type, coord: c.slice(0, 2), km: Math.round(d[k] / 100) / 10, ecart: Math.round(m), ...(an ? { an } : {}), ...(f.properties.lieu_dit ? { lieu: String(f.properties.lieu_dit).slice(0, 80) } : {}) }]; }).sort((a, b) => a.km - b.km);
}
const court = (v, n = 220) => (v ? String(v).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n) : null);
// Un sentier fermé est « sur le chemin » quand la trace le suit sur 60 m au moins ; à moins de 1,5 km, il est seulement dessiné sur la carte.
export function lireFermetures(j, coords) {
  const d = cumul(coords), l = [];
  for (const f of j.results || []) {
    const p = f.properties || {}, g = f.geometry; if (!g) continue; const lignes = (g.type === 'MultiLineString' ? g.coordinates : g.type === 'LineString' ? [g.coordinates] : []).filter(q => q.length > 1); if (!lignes.length) continue; const cadres = lignes.map(cadreDe), sur = coords.map(c => lignes.some((q, i) => presDe(c, q, 25, cadres[i])));
    let m = 0, k0 = null; for (let i = 1; i < coords.length; i++) if (sur[i] && sur[i - 1]) { m += d[i] - d[i - 1]; k0 ??= d[i - 1]; }
    const fermee = p.sperrungen_type === 'closed_way', dessus = fermee && m >= 60; if (!dessus && !lignes.some(q => q.some((c, i) => i % 4 === 0 && presDe(c, coords, 1500)))) continue;
    l.push({ id: f.featureId ?? f.id, titre: court(p.title_fr || p.title_de, 120) || 'Sentier signalé', motif: court(p.reason_fr), duree: court(p.duration_fr, 80), texte: court(p.abstract_fr), fermee, sur: dessus, m: Math.round(m), ...(dessus ? { km: Math.round(k0 / 100) / 10 } : {}), lignes: lignes.map(q => echantillon(q, 20)) });
  }
  return l.sort((a, b) => b.sur - a.sur || (a.km ?? 99) - (b.km ?? 99));
}
// Mètres de sentier dans une pente de 30° ou plus, et mètres dominés par une pente de 33° ou plus à une centaine de mètres. Rien si l'étape n'a pas été mesurée.
export function pentesEtape(e) {
  if (!e.qualite?.length || e.qualite.some(q => q.raide == null)) return null; const d = cumul(e.coords); let raide = 0, expose = 0, pire = null;
  for (const q of e.qualite) { raide += q.raide; expose += q.expose || 0; if (q.raide > (pire?.raide || 0)) pire = { raide: q.raide, km: Math.round((d[q.i0] || 0) / 100) / 10 }; }
  return { raide: Math.round(raide), expose: Math.round(expose), ...(pire?.raide >= 30 ? { km: pire.km } : {}) };
}
// Géorisques répond par une page vide, en geojson, quand rien n'est recensé dans le cadre. Partout ailleurs, une réponse vide est une panne.
export const lireReponse = (u, type, texte) => (!texte && u.includes('MVT_LOCALISE') && /geojson/.test(type || '') ? { features: [] } : JSON.parse(texte));
const marge = (coords, m) => { const [a, b, c, d] = cadreDe(coords), y = m / 110570, x = y / Math.cos(b * Math.PI / 180); return [a - x, b - y, c + x, d + y]; };
const enSuisse = ([a, b, c, d]) => a < 10.5 && c > 5.9 && b < 47.85 && d > 45.8;
const marqueDe = e => `${e.coords.length}|${e.coords[0].slice(0, 2)}|${e.coords.at(-1).slice(0, 2)}|${Math.round(e.km * 100)}`;
export const vide = () => ({ v: 1, etapes: [] });
// Lit ce qui manque ou a vieilli, et garde l'ancien si un service ne répond pas : l'heure de lecture reste celle d'origine.
export async function lireRisques(t, { avant = t.risques, maintenant = Date.now(), force = false, zones, demander = async u => { const r = await fetch(u, { signal: AbortSignal.timeout(25000) }); if (!r.ok) throw new Error(`erreur ${r.status}`); return lireReponse(u, r.headers.get('content-type'), await r.text()); } } = {}) {
  const vieux = (x, h) => force || !x?.lu || maintenant - x.lu > h * HEURE, r = { v: 1, etapes: t.etapes.map((e, i) => { const a = avant?.v === 1 ? avant.etapes[i] : null; return a?.marque === marqueDe(e) ? { ...a } : { marque: marqueDe(e) }; }) };
  const cadres = t.etapes.map(e => cadreDe(e.coords)), fr = t.etapes.map(e => massifsTraverses(e.coords, zones)), france = fr.map(x => t.pays === 'fr' || x.massifs.length > 0), suisse = cadres.map(enSuisse);
  // Avalanches : un seul fichier par pays pour tout le séjour.
  if (r.etapes.some(x => vieux(x.avalanche, 1) || x.avalanche.panne)) {
    let bf = [], pf = false, zs = [], ps = false; const jours = [jourParis(maintenant), jourParis(maintenant + 24 * HEURE)];
    await Promise.all([fr.some(x => x.massifs.length) && Promise.all(jours.map(async (j, k) => { try { bf.push(...lireFrance(await demander(SERVICES.fr(j)), fr.flatMap(x => x.massifs))); } catch (e) { if (!k || !/40[34]/.test(e.message)) pf = true; } })), suisse.some(Boolean) && demander(SERVICES.ch).then(j => { zs = lireSuisse(j); if (!zs.length) ps = true; }, () => { ps = true; })]); // le bulletin du lendemain manque jusqu'au milieu de l'après-midi : ce n'est pas une panne
    r.etapes.forEach((x, i) => {
      const s = suisse[i] && zs.length ? massifsTraverses(t.etapes[i].coords, zs) : { massifs: [], dehors: 1 }, massifs = [...fr[i].massifs, ...s.massifs], ids = new Set(massifs.map(m => m.id)), panne = (fr[i].massifs.length > 0 && pf) || (suisse[i] && ps && (t.pays === 'ch' || t.pays === 'li' || fr[i].dehors > .1));
      if (panne && x.avalanche?.bulletins?.length) { x.avalanche = { ...x.avalanche, panne: true }; return; }
      x.avalanche = { lu: maintenant, massifs, dehors: Math.max(0, fr[i].dehors + s.dehors - 1), bulletins: [...bf.filter(b => ids.has(b.id)), ...zs.filter(z => ids.has(z.id)).map(z => z.b)], ...(panne ? { panne: true } : {}) };
    });
  }
  const file = [];
  r.etapes.forEach((x, i) => {
    const c = t.etapes[i].coords, ch = ['ch', 'li'].includes(t.pays) || !!x.avalanche?.massifs.some(m => m.id.startsWith('CH')); x.fr = france[i]; x.ch = ch;
    const lire = (cle, h, u, f, trop) => { if (!vieux(x[cle], h) && !x[cle].panne) return; file.push(async () => { try { const j = await demander(u); x[cle] = { lu: maintenant, l: f(j, c), ...(trop(j) ? { coupe: true } : {}) }; } catch { x[cle] = x[cle]?.l ? { ...x[cle], panne: true } : { panne: true }; } }); };
    if (france[i]) lire('terrain', 24 * 7, SERVICES.terrain(marge(c, PRES_TERRAIN)), lireTerrain, j => (j.features || []).length >= MAX_TERRAIN);
    if (ch) lire('fermetures', 6, SERVICES.fermetures(marge(c, 1500)), lireFermetures, j => (j.results || []).length >= MAX_FERMETURES);
  });
  await Promise.all([1, 2, 3].map(async () => { for (let f; (f = file.shift());) await f(); }));
  return r;
}
