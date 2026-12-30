// Soleil ou ombre sur le chemin : pour chaque point, à l'heure où l'on y passe, la ligne vers le soleil touche-t-elle une montagne ?
// Tout se calcule sur l'appareil avec le relief déjà chargé pour la recherche. Ni les arbres ni les nuages ne sont comptés.
import { jourDe } from './calendrier.js';
import { cumul } from './geo.js';
import { PAUSES, tempsA } from './meteo.js';
import { Relief } from './relief.js';
const RAD = Math.PI / 180, PAS = 200, OEIL = 2, PORTEE = 25000;
export const DEPART = 8; // heure de départ supposée
// Hauteur et direction du soleil en degrés : 0 au nord, 90 à l'est.
export function positionSoleil(t, [lon, lat]) {
  const d = t / 864e5 - 10957.5, g = (357.529 + .98560028 * d) * RAD, l = (280.459 + .98564736 * d + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * RAD, e = 23.439 * RAD, ra = Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l)), dec = Math.asin(Math.sin(e) * Math.sin(l)), h = ((18.697374558 + 24.06570982441908 * d) * 15 + lon) * RAD - ra, f = lat * RAD;
  const haut = Math.asin(Math.sin(f) * Math.sin(dec) + Math.cos(f) * Math.cos(dec) * Math.cos(h)), az = Math.atan2(-Math.sin(h) * Math.cos(dec), Math.sin(dec) * Math.cos(f) - Math.cos(dec) * Math.sin(f) * Math.cos(h)); return [haut / RAD, (az / RAD + 360) % 360];
}
// 8 h à la montre, en heures d'avance sur UTC : celle du téléphone si le massif est dans son coin du monde, sinon celle du méridien.
export function decalage(date, lon, ici = -new Date(`${date}T12:00:00`).getTimezoneOffset() / 60) { return Math.abs(ici - lon / 15) <= 2.6 ? ici : Math.round(lon / 15); }
// Le soleil est-il visible d'ici ? Hors du relief chargé, on considère que rien ne le cache.
export function auSoleil(relief, [lon, lat], haut, az) {
  if (haut <= 0) return false; const z0 = relief.alt(lon, lat); if (!Number.isFinite(z0)) return null;
  const tan = Math.tan(haut * RAD), dx = Math.sin(az * RAD) / (111320 * Math.cos(lat * RAD)), dy = Math.cos(az * RAD) / 110570;
  for (let d = 70; d < PORTEE; d *= 1.09) { const ligne = z0 + OEIL + d * tan + d * d / 14.7e6; if (ligne > 4900 && z0 < 4800) break; const z = relief.alt(lon + dx * d, lat + dy * d); if (!Number.isFinite(z)) break; if (z > ligne) return false; }
  return true;
}
// Part du temps de marche au soleil dans la journée, de 0 à 1.
export function soleilEtape(e, relief, date, ici) {
  const d = cumul(e.coords), tot = d.at(-1); if (!(tot > 0)) return null; const n = Math.max(2, Math.round(tot / PAS)), minuit = Date.parse(`${date}T00:00:00Z`) - decalage(date, e.coords[0][0], ici) * 36e5, facteur = (e.km || tot / 1000) / (tot / 1000);
  let i = 1, avant = 0, clair = 0, total = 0;
  for (let k = 1; k <= n; k++) {
    const h = tempsA(e, tot * k / n / 1000 * facteur), m = tot * (k - .5) / n; while (i < d.length - 1 && d[i] < m) i++; const u = d[i] > d[i - 1] ? (m - d[i - 1]) / (d[i] - d[i - 1]) : 0, p = [0, 1].map(j => e.coords[i - 1][j] + (e.coords[i][j] - e.coords[i - 1][j]) * u);
    const x = auSoleil(relief, p, ...positionSoleil(minuit + (DEPART + (avant + h) / 2 * PAUSES) * 36e5, p)), w = Math.max(0, h - avant); avant = h; if (x == null) continue; total += w; if (x) clair += w;
  }
  return total ? clair / total : null;
}
// Le jour où l'on marche chaque étape. Sans date choisie : le 15 juillet, ou le 15 janvier pour l'hiver, l'inverse au sud.
export const sansDate = (c, lat) => `2027-${(lat > 0) === (c.saison === 'hiver') ? '01' : '07'}-15`;
const jourVoulu = (t, j, c) => (c.date ? new Date(Date.parse(`${c.date}T12:00:00Z`) + jourDe(t, j) * 864e5).toISOString().slice(0, 10) : sansDate(c, t.etapes[j].coords[0][1]));
// Dix jours d'écart ne changent presque rien : le calcul reste bon.
const bon = (t, j, c) => { const s = t.etapes[j].soleil; return !!s && Math.abs(Date.parse(s.date) - Date.parse(jourVoulu(t, j, c))) <= 10 * 864e5; };
// Part du séjour entier au soleil, ou null si elle n'est pas connue pour ces dates.
export function partSoleil(t, c) { if (!t.etapes.every((_, j) => bon(t, j, c))) return null; let a = 0, b = 0; for (const e of t.etapes) if (e.soleil.part != null) { a += e.soleil.part * e.heures; b += e.heures; } return b ? a / b : null; }
export const soleilConnu = (props, c) => props.every(t => t.etapes.every((_, j) => bon(t, j, c)));
// Remplit ce qui manque. Le relief de la recherche sert s'il est là, sinon celui gardé sur l'appareil autour des traces.
export async function ensoleiller(props, c, relief = null, charger = b => Relief.charger(b)) {
  if (soleilConnu(props, c)) return false;
  if (!relief) { const l = props.flatMap(t => t.etapes.flatMap(e => e.coords)); let b = [180, 90, -180, -90]; for (const q of l) b = [Math.min(b[0], q[0]), Math.min(b[1], q[1]), Math.max(b[2], q[0]), Math.max(b[3], q[1])]; relief = await charger({ ouest: b[0] - .03, sud: b[1] - .02, est: b[2] + .03, nord: b[3] + .02 }); }
  for (const t of props) { for (const [j, e] of t.etapes.entries()) if (!bon(t, j, c)) { const date = jourVoulu(t, j, c), part = soleilEtape(e, relief, date); e.soleil = { date, part: part == null ? null : +part.toFixed(3) }; } await new Promise(r => setTimeout(r)); }
  return true;
}
