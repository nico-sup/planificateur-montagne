// Meilleurs moments : climat des dix dernières années (Open-Meteo) et calendrier d'affluence. Des tendances, jamais une prévision.
import { enEurope } from './pays.js';
const JOUR = 864e5, iso = d => d.toISOString().slice(0, 10), borne = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const FERIES = { fr: ['05-01', '05-08', '07-14', '08-15'], it: ['04-25', '05-01', '06-02', '08-15'], ch: ['08-01', '08-15'], es: ['08-15'], at: ['08-15'] };
// Affluence de 0 à 1 : saison, vacances scolaires, week-ends et jours fériés.
export function affluence(d, pays, hiver) {
  const m = d.getUTCMonth() + 1, j = d.getUTCDate(), n = m * 100 + j, s = d.getUTCDay(); let a;
  if (enEurope(pays) === false) a = .4;
  else if (hiver) a = n >= 1219 || n <= 104 ? .8 : n >= 206 && n <= 308 ? .75 : n >= 309 && n <= 430 ? .4 : .25;
  else a = n >= 714 && n <= 820 ? (pays === 'it' && n >= 805 ? .9 : .78) : n >= 821 && n <= 831 ? .55 : n >= 701 && n <= 713 ? .5 : n >= 901 && n <= 915 ? .32 : n >= 615 && n <= 630 ? .28 : n >= 916 && n <= 930 ? .22 : .12;
  if (s === 5 || s === 6) a += .2; // nuits du vendredi et du samedi
  if ((FERIES[pays] || []).some(f => Math.abs(new Date(`${d.getUTCFullYear()}-${f}T00:00:00Z`) - d) <= JOUR)) a += .12;
  return borne(a);
}
// Jours de l'année où l'on part vraiment, selon l'hémisphère.
export function dansSaison(d, lat, hiver) {
  const m = d.getUTCMonth() + 1, n = (lat >= 0 ? m : (m + 5) % 12 + 1) * 100 + d.getUTCDate();
  if (Math.abs(lat) < 30) return true;
  return hiver ? n >= 1215 || n <= 415 : n >= 610 && n <= 1005;
}
export function climat(j) {
  const d = j.daily, par = Array.from({ length: 366 }, () => []), rang = t => Math.floor((Date.UTC(2024, +t.slice(5, 7) - 1, +t.slice(8, 10)) - Date.UTC(2024, 0, 1)) / JOUR);
  d.time.forEach((t, i) => { if (d.precipitation_sum[i] != null) par[rang(t)].push({ sec: d.precipitation_sum[i] < 2, vent: (d.wind_gusts_10m_max[i] ?? 0) < 65, neige: (d.snowfall_sum[i] ?? 0) >= 2, min: d.temperature_2m_min[i], max: d.temperature_2m_max[i] }); });
  // Chaque jour est moyenné avec les 5 jours voisins, sur toutes les années.
  return par.map((_, k) => { const l = []; for (let i = -5; i <= 5; i++) l.push(...par[(k + i + 366) % 366]); const p = f => l.filter(f).length / Math.max(1, l.length), m = c => l.reduce((a, x) => a + x[c], 0) / Math.max(1, l.length); return { bon: p(x => x.sec && x.vent), sec: p(x => x.sec), neige: p(x => x.neige), min: m('min'), max: m('max') }; });
}
// Sans météo (clim absent), il reste le calendrier d'affluence.
export function meilleurs({ clim, lat, pays, jours, hiver, depuis = new Date(), pointHaut = 0 }) {
  const t0 = Date.UTC(depuis.getUTCFullYear(), depuis.getUTCMonth(), depuis.getUTCDate()) + JOUR, rang = d => Math.floor((Date.UTC(2024, d.getUTCMonth(), d.getUTCDate()) - Date.UTC(2024, 0, 1)) / JOUR), jrs = [];
  for (let i = 0; i < 365 + jours; i++) { const d = new Date(t0 + i * JOUR), c = clim ? clim[rang(d)] : { bon: 0, min: 0, max: 0 }, n = (lat >= 0 ? d.getUTCMonth() + 1 : (d.getUTCMonth() + 6) % 12 + 1) * 100 + d.getUTCDate(); const neves = !hiver && pointHaut > 2500 && Math.abs(lat) >= 30 && n < 705 ? .25 : 0; jrs.push({ d, ok: dansSaison(d, lat, hiver), bon: c.bon, foule: affluence(d, pays, hiver), c, neves }); }
  const dep = []; for (let i = 0; i < 365; i++) { const l = jrs.slice(i, i + jours); if (!l.every(x => x.ok)) continue; const moy = k => l.reduce((a, x) => a + x[k], 0) / l.length, bon = moy('bon'), foule = moy('foule'), neves = moy('neves'); dep.push({ debut: iso(l[0].d), fin: iso(l.at(-1).d), bon, foule, neves: neves > 0, min: Math.round(l.reduce((a, x) => a + x.c.min, 0) / l.length), max: Math.round(l.reduce((a, x) => a + x.c.max, 0) / l.length), note: .6 * bon + .4 * (1 - foule) - neves * .5 }); }
  const top = []; for (const x of [...dep].sort((a, b) => b.note - a.note)) { if (top.some(y => Math.abs(new Date(y.debut) - new Date(x.debut)) < 12 * JOUR)) continue; top.push(x); if (top.length === 3) break; }
  const semaines = []; for (let i = 0; i < 365; i += 7) { const l = jrs.slice(i, i + 7).filter(x => x.ok); if (l.length > 3) semaines.push({ d: iso(l[0].d), bon: l.reduce((a, x) => a + x.bon, 0) / l.length, foule: l.reduce((a, x) => a + x.foule, 0) / l.length }); }
  return { top, semaines, dep };
}
const lire = async u => { const r = await fetch(u, { signal: AbortSignal.timeout(25000) }).catch(() => { throw new Error('Le service météo Open-Meteo ne répond pas. Réessaie dans un moment.'); }); if (r.status === 429) throw new Error('Le quota météo gratuit du jour est atteint sur cette connexion. Réessaie demain, ou en changeant de réseau.'); if (!r.ok) throw new Error(`Open-Meteo : erreur ${r.status}`); return r.json(); };
const dejaLus = new Map(); // un même massif ne se demande qu'une fois par visite
export async function lireClimat([lon, lat], alt) {
  const fin = new Date(Date.now() - 10 * JOUR), a = fin.getUTCFullYear(), u = new URL('https://archive-api.open-meteo.com/v1/archive');
  u.search = new URLSearchParams({ latitude: lat.toFixed(2), longitude: lon.toFixed(2), elevation: Math.round(alt / 100) * 100, start_date: `${a - 10}-01-01`, end_date: iso(fin), daily: 'precipitation_sum,snowfall_sum,temperature_2m_min,temperature_2m_max,wind_gusts_10m_max', timezone: 'auto' });
  const cle = `${lat.toFixed(1)},${lon.toFixed(1)},${Math.round(alt / 300)}`; if (!dejaLus.has(cle)) dejaLus.set(cle, climat(await lire(u))); return dejaLus.get(cle);
}
// Prévision réelle, seulement quand le départ est à moins de deux semaines.
export async function prevision([lon, lat], alt, debut, jours) {
  const d = new Date(`${debut}T00:00:00Z`), ecart = (d - Date.now()) / JOUR; if (ecart < -1 || ecart + jours > 15) return null;
  const u = new URL('https://api.open-meteo.com/v1/forecast'); u.search = new URLSearchParams({ latitude: lat.toFixed(3), longitude: lon.toFixed(3), elevation: Math.round(alt), start_date: debut, end_date: iso(new Date(+d + (jours - 1) * JOUR)), daily: 'precipitation_sum,precipitation_probability_max,temperature_2m_min,temperature_2m_max,wind_gusts_10m_max,snowfall_sum', timezone: 'auto' });
  const j = (await lire(u)).daily; return j.time.map((t, i) => ({ date: t, pluie: j.precipitation_sum[i], risque: j.precipitation_probability_max[i], min: Math.round(j.temperature_2m_min[i]), max: Math.round(j.temperature_2m_max[i]), rafales: Math.round(j.wind_gusts_10m_max[i]), neige: j.snowfall_sum[i] }));
}
// Fréquentation du parcours lui-même : ce qui attire du monde, avec les raisons.
export function frequentation(t) {
  const r = []; let n = 0;
  if (t.bilan.partBalisee > .5) { n += 2; r.push('plus de la moitié sur de grands itinéraires balisés'); } else if (t.bilan.partBalisee > .25) { n++; r.push(`${Math.round(t.bilan.partBalisee * 100)} % sur de grands itinéraires`); }
  const gros = t.etapes.slice(0, -1).map(e => e.points.at(-1)).filter(p => p.places >= 80); if (gros.length) { n++; r.push(`${gros.map(p => p.nom).join(', ')} : grand refuge`); }
  if (t.bilan.sol.route / Math.max(1, t.bilan.km * 1000) > .15) { n++; r.push('portions accessibles en voiture'); }
  return { niveau: n >= 3 ? 'forte' : n >= 1 ? 'moyenne' : 'faible', raisons: r };
}
