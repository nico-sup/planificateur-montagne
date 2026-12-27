// Transports autour des deux bouts d'un séjour : lignes de bus et de train, taxis, vrais horaires du jour.
// Lignes et taxis viennent d'OpenStreetMap, les horaires de Transitous (données ouvertes des transporteurs).
import { overpassLeger } from './services.js';
import { distance } from './geo.js';
const FUSEAUX = { fr: 'Europe/Paris', it: 'Europe/Rome', ch: 'Europe/Zurich', at: 'Europe/Vienna', es: 'Europe/Madrid', ad: 'Europe/Andorra', de: 'Europe/Berlin', si: 'Europe/Ljubljana', pl: 'Europe/Warsaw', sk: 'Europe/Bratislava', no: 'Europe/Oslo', se: 'Europe/Stockholm', gb: 'Europe/London', ie: 'Europe/Dublin', pt: 'Europe/Lisbon', gr: 'Europe/Athens', ro: 'Europe/Bucharest', bg: 'Europe/Sofia', hr: 'Europe/Zagreb', is: 'Atlantic/Reykjavik', np: 'Asia/Kathmandu', jp: 'Asia/Tokyo', ma: 'Africa/Casablanca', nz: 'Pacific/Auckland' };
export const fuseau = pays => FUSEAUX[pays] || null;
const decalage = (t, tz) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(t).map(x => [x.type, x.value])); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - Math.floor(t / 6e4) * 6e4; };
// L'instant exact d'une heure locale : « le 20 août à 8 h 30, à Paris ». Sans fuseau connu, l'heure solaire du lieu.
export function instant(jour, h, tz, lon = 0) { const t = Date.parse(`${jour}T00:00:00Z`) + Math.round(h * 60) * 6e4; if (!tz) return new Date(t - Math.round(lon / 15) * 36e5); return new Date(t - decalage(t - decalage(t, tz), tz)); }
export const heureLocale = (iso, tz) => new Intl.DateTimeFormat('fr-FR', { timeZone: tz || 'UTC', hour: 'numeric', minute: '2-digit' }).format(new Date(iso)).replace(/^0(?=\d)/, '').replace(':', '\u00a0h\u00a0');

const RAYON = 1500, ZONE_TAXI = 20000, ECOLE = /coll[èe]ge|lyc[ée]e|scolaire|school|scuola/i;
const propre = (x, n = 60) => String(x || '').replace(/\s+/g, ' ').trim().slice(0, n);
export const lienSur = u => { try { const x = new URL(/^https?:/.test(u) ? u : `https://${u}`); return /^https?:$/.test(x.protocol) && x.hostname.includes('.') ? x.href : null; } catch { return null; } };
// Un seul numéro, tel quel à l'écran, sans espace pour l'appel.
export const numero = v => { const x = propre(String(v || '').split(/[;,/]/)[0], 24), n = x.replace(/[^\d+]/g, ''); return /^\+?\d{6,15}$/.test(n) ? { texte: x, appel: `tel:${n}` } : null; };
export function requeteLignes(a, d) {
  const [A, D] = [a, d].map(p => `${p[1].toFixed(4)},${p[0].toFixed(4)}`), r = (p, n) => `relation["route"~"^(bus|train|coach|share_taxi)$"](around:${RAYON},${p})->.${n};.${n} out count;.${n} out tags bb;`, t = p => `nwr["amenity"="taxi"](around:${ZONE_TAXI},${p});nwr["office"="taxi"](around:${ZONE_TAXI},${p});`;
  return `[out:json][timeout:25];${r(A, 'a')}${r(D, 'd')}(${t(A)}${A === D ? '' : t(D)})->.t;.t out count;.t out tags center;`;
}
const ecartBoite = (p, b) => (b ? distance(p, [Math.max(b.minlon, Math.min(b.maxlon, p[0])), Math.max(b.minlat, Math.min(b.maxlat, p[1]))]) / 1000 : 99);
const envergure = b => (b ? distance([b.minlon, b.minlat], [b.maxlon, b.maxlat]) / 1000 : 0);
export function lireLignes(j, a, d) {
  const tas = [[], [], []]; let k = -1; for (const e of j.elements || []) { if (e.type === 'count') { k++; continue; } if (k >= 0 && k < 3) tas[k].push(e); }
  if (k < 2) throw new Error('Réponse incomplète sur les lignes de bus');
  const ranger = (l, autre) => { const m = new Map(); for (const { tags: t = {}, bounds: b } of l) {
    if (ECOLE.test(`${t.name} ${t.from} ${t.to}`) || t.school === 'yes' || t.disused === 'yes' || envergure(b) < 5) continue; // ni car scolaire, ni navette de village
    const nom = propre(t.ref || t.name?.split(/[:(]/)[0], 40); if (!nom) continue; const cle = `${propre(t.network || t.operator).toLowerCase()}|${nom.toLowerCase()}`, x = m.get(cle) || { cle, nom, sorte: t.route === 'train' ? 'Train' : 'Bus', reseau: propre(t.network || t.operator), bouts: [], url: null, loin: 99 };
    for (const v of [t.from, t.to]) { const y = propre(v, 40); if (y && x.bouts.length < 2 && !x.bouts.includes(y)) x.bouts.push(y); } x.url ||= lienSur(t.website || t['contact:website'] || t['operator:website'] || ''); x.loin = Math.min(x.loin, ecartBoite(autre, b)); m.set(cle, x); }
    return [...m.values()].sort((x, y) => x.loin - y.loin); };
  const la = ranger(tas[0], d), ld = ranger(tas[1], a), communes = new Set(ld.map(x => x.cle).filter(c => la.some(x => x.cle === c))), vus = new Set(), leger = ({ loin, ...x }) => x;
  const taxis = tas[2].flatMap(({ tags: t = {}, lat, lon, center }) => { const n = numero(t.phone || t['contact:phone'] || t['contact:mobile']), p = center ? [center.lon, center.lat] : [lon, lat]; if (!n || vus.has(n.appel)) return []; vus.add(n.appel); return [{ nom: propre(t.name || t.operator || 'Taxi'), ...n, km: Math.round(Math.min(distance(p, a), distance(p, d)) / 1000) }]; }).filter(x => x.km <= 25).sort((x, y) => x.km - y.km).slice(0, 4);
  return { directes: la.filter(x => communes.has(x.cle)).slice(0, 3).map(leger), arrivee: la.filter(x => !communes.has(x.cle)).slice(0, 4).map(leger), depart: ld.filter(x => !communes.has(x.cle)).slice(0, 4).map(leger), taxis };
}
export const lignesAutour = async (a, d) => lireLignes(await overpassLeger(requeteLignes(a, d)), a, d);

// Horaires réels. `avant` : on doit être arrivé à cette heure. Sinon : on part après cette heure.
export const SERVICE_HORAIRES = 'https://api.transitous.org/api/v6/plan', SOURCES_HORAIRES = 'https://transitous.org/sources/';
const MODES = { BUS: 'Bus', COACH: 'Car', RAIL: 'Train', HIGHSPEED_RAIL: 'Train rapide', LONG_DISTANCE: 'Train', NIGHT_RAIL: 'Train de nuit', REGIONAL_RAIL: 'Train régional', REGIONAL_FAST_RAIL: 'Train régional', SUBURBAN: 'Train', METRO: 'Métro', SUBWAY: 'Métro', TRAM: 'Tram', FERRY: 'Bateau', FUNICULAR: 'Funiculaire', AERIAL_LIFT: 'Remontée', CABLE_CAR: 'Remontée', ODM: 'Transport à la demande', FLEX: 'Transport à la demande', RIDE_SHARING: 'Covoiturage', AIRPLANE: 'Avion' };
const adresse = (de, vers, t, avant) => { const q = new URLSearchParams({ fromPlace: `${de[1].toFixed(4)},${de[0].toFixed(4)}`, toPlace: `${vers[1].toFixed(4)},${vers[0].toFixed(4)}`, time: t.toISOString().replace(/\.\d+/, ''), arriveBy: String(!!avant), numItineraries: '4', maxPreTransitTime: '1800', maxPostTransitTime: '1800', detailedLegs: 'false' }); return `${SERVICE_HORAIRES}?${q}`; };
export function lireHoraires(j, { jour, tz, limite, avant }) {
  if (!Array.isArray(j?.itineraries)) throw new Error('Réponse illisible du service d’horaires');
  const l = []; for (const it of j.itineraries) { const roule = (it.legs || []).filter(x => MODES[x.mode]); if (!roule.length || roule.some(x => x.cancelled)) continue; const debut = roule[0], fin = roule.at(-1), zone = debut.from?.tz || tz, h = x => heureLocale(x, zone);
    const dep = Date.parse(it.startTime), arr = Date.parse(it.endTime); if (!(arr > dep) || (avant ? arr > +limite + 6e4 : dep < +limite - 6e4)) continue; // un horaire qui ne tient pas la limite n'est pas proposé
    const local = new Intl.DateTimeFormat('en-CA', { timeZone: zone || 'UTC' }).format(dep); if (local !== jour) continue;
    l.push({ t0: dep, depart: h(debut.startTime), arrivee: h(fin.endTime), minutes: Math.round((arr - dep) / 6e4), changements: roule.length - 1, aPied: Math.round((it.legs || []).filter(x => x.mode === 'WALK').reduce((s, x) => s + (x.duration || 0), 0) / 60),
      trajets: roule.map(x => ({ sorte: MODES[x.mode], nom: propre(x.displayName || x.routeShortName || x.routeLongName, 30), sens: propre(x.headsign, 50), de: propre(x.from?.name), a: propre(x.to?.name), depart: h(x.startTime), arrivee: h(x.endTime), par: propre(x.agencyName, 50), url: x.agencyUrl ? lienSur(x.agencyUrl) : null })) }); }
  const vus = new Set(); return l.sort((x, y) => x.t0 - y.t0).filter(x => { const k = x.trajets.map(y => y.nom + y.depart).join(); return !vus.has(k) && vus.add(k); }).map(({ t0, ...x }) => x);
}
export async function horaires(de, vers, { jour, heure, avant, pays }) {
  const tz = fuseau(pays), limite = instant(jour, heure, tz, de[0]), r = await fetch(adresse(de, vers, limite, avant), { signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error(`Service d’horaires : erreur ${r.status}`);
  return lireHoraires(await r.json(), { jour, tz, limite, avant });
}
