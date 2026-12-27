// Mesure chaque massif avec le vrai calcul de l'app, puis écrit src/massifs.json. À relancer à la main, rarement : ce sont des serveurs publics.
// node scripts/mesurer-massifs.mjs <dossier de réserve> [minutes d'attente avant de commencer]. Un massif à la fois, jamais deux scripts ensemble : ces serveurs refusent vite
import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto';
import candidats from './massifs-candidats.mjs'; import { decoder } from '../tests/png.mjs';
import { climat } from '../src/moments.js';
import { chargerTout } from '../src/services.js'; import { RAYON, evaluer } from './evaluer.mjs'; import { distance } from '../src/geo.js';
const [,, reserve = '/tmp/massifs', attente = 0] = process.argv, pause = ms => new Promise(r => setTimeout(r, ms)); fs.mkdirSync(reserve, { recursive: true });
// Chaque réponse est gardée sur le disque : relancer le script ne redemande rien.
const vrai = globalThis.fetch; globalThis.fetch = async (u, o = {}) => {
  const f = path.join(reserve, createHash('sha1').update(`${u}|${o.body || ''}`).digest('hex')); if (fs.existsSync(f)) return new Response(fs.readFileSync(f));
  const r = await vrai(u, { ...o, headers: { ...o.headers, 'user-agent': 'hiking-planner-script/1.0', accept: '*/*' } }); if (!r.ok) return r; const b = Buffer.from(await r.arrayBuffer()); if (!/"remark"\s*:/.test(b.subarray(-600).toString())) fs.writeFileSync(f, b); return new Response(b);
};
async function lireClimatCourt([lon, lat], alt) {
  const a = new Date().getUTCFullYear(), u = `https://archive-api.open-meteo.com/v1/archive?${new URLSearchParams({ latitude: lat.toFixed(2), longitude: lon.toFixed(2), elevation: alt, start_date: `${a - 5}-01-01`, end_date: `${a - 1}-12-31`, daily: 'precipitation_sum,snowfall_sum,temperature_2m_min,temperature_2m_max,wind_gusts_10m_max', timezone: 'auto' })}`;
  const r = await fetch(u); if (!r.ok) throw new Error(`climat ${r.status}`); const c = climat(await r.json()), l = []; for (let i = 0; i < 366; i += 10) { const x = c.slice(i, i + 10), m = k => x.reduce((s, y) => s + y[k], 0) / x.length; l.push([Math.round(m('bon') * 100), Math.round(m('min')), Math.round(m('max'))]); } return l;
}
const sorties = path.join(reserve, 'mesures.json'), faits = fs.existsSync(sorties) ? JSON.parse(fs.readFileSync(sorties)) : {};
await pause(attente * 60000); let satures = 0;
// Le premier massif de chaque pays, puis le deuxième : une mesure interrompue couvre déjà tous les pays.
const rang = m => candidats.filter(x => x.pays === m.pays).indexOf(m);
for (const m of [...candidats].sort((a, b) => rang(a) - rang(b))) {
  const cle = `${m.pays}|${m.lieu}`; if (faits[cle]?.clim) continue; const t0 = Date.now(), o = { ...m, essais: {} };
  try {
    const g = await (await fetch(`https://photon.komoot.io/api?${new URLSearchParams({ q: m.lieu, limit: 5, lat: m.coord[1], lon: m.coord[0] })}`)).json(), d = (g.features || []).map(f => [distance(f.geometry.coordinates, m.coord) / 1000, f.properties.name, f.properties.countrycode]).sort((a, b) => a[0] - b[0])[0]; o.verif = d ? `${d[0].toFixed(1)} km ${d[1]} ${d[2]}` : 'introuvable';
    const zone = await chargerTout(m.coord, RAYON, () => {}, decoder); if (!zone.reseau) throw new Error('réseau absent');
    Object.assign(o, await evaluer(m, zone)); o.clim = await lireClimatCourt(m.coord, o.alt);
  } catch (e) { o.erreur = e.message; }
  faits[cle] = o; fs.writeFileSync(sorties, JSON.stringify(faits)); console.log(cle, o.erreur || Object.entries(o.essais).map(([k, x]) => `${k}:${x.n ?? 'x'}(${x.nb ?? 0})`).join(' '), o.verif, `${Math.round((Date.now() - t0) / 1000)} s`); 
  // Serveurs saturés : on s'écarte de plus en plus longtemps, puis on arrête. Relancer le script reprend là où il en était.
  if (/OpenStreetMap/.test(o.erreur || '')) { if (++satures > 4) { console.log('Serveurs saturés : arrêt'); break; } await pause(satures * 180000); } else { satures = 0; await pause(12000); }
}
