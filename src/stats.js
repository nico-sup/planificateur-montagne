// Statistiques d'un séjour prévu, et comparaison avec l'activité réalisée (GPX exporté de Strava ou d'une montre).
import { cumul, denivele, distance, distanceLigne } from './geo.js';
export function statsEtape(e) {
  const c = e.coords, d = cumul(c); let montee = 0, descente = 0, haut = 0, raide = 0, i = 0; const seuil = 2500;
  // Pentes lues sur des pas de 100 m, pour ne pas mesurer le bruit du relief.
  for (let k = 1; k < c.length; k++) { if (d[k] - d[i] < 100 && k < c.length - 1) continue; const L = d[k] - d[i], p = L > 20 ? (c[k][2] - c[i][2]) / L * 100 : 0; if (p > 3) montee += L; if (p < -3) descente += L; if (L > 80) raide = Math.max(raide, Math.abs(p)); if ((c[k][2] + c[i][2]) / 2 >= seuil) haut += L; i = k; }
  return { km: e.km, dplus: e.dplus, dmoins: e.dmoins, heures: e.heures, effort: e.km + e.dplus / 100, vitesse: e.km / e.heures, monteeKm: montee / 1000, descenteKm: descente / 1000, pentemax: Math.round(raide), haut: haut / 1000, max: e.max, min: e.min };
}
export function statsSejour(t) { const l = t.etapes.map(statsEtape), s = k => l.reduce((a, x) => a + x[k], 0); return { jours: l, km: s('km'), dplus: s('dplus'), dmoins: s('dmoins'), heures: s('heures'), effort: s('effort'), vitesse: s('km') / s('heures'), monteeKm: s('monteeKm'), descenteKm: s('descenteKm'), haut: s('haut'), pentemax: Math.max(...l.map(x => x.pentemax)), max: Math.max(...l.map(x => x.max)), min: Math.min(...l.map(x => x.min)) }; }
export function lireGpx(xml) {
  const doc = new DOMParser().parseFromString(xml, 'application/xml'); if (doc.querySelector('parsererror')) throw new Error("Ce fichier n'est pas un GPX lisible.");
  // Un itinéraire (rtept) se lit aussi, s'il n'y a pas de trace enregistrée.
  const trk = [...doc.getElementsByTagName('trkpt')], l = (trk.length ? trk : [...doc.getElementsByTagName('rtept')]).map(p => ({ c: [+p.getAttribute('lon'), +p.getAttribute('lat')], z: parseFloat(p.getElementsByTagName('ele')[0]?.textContent), t: Date.parse(p.getElementsByTagName('time')[0]?.textContent || '') })).filter(p => p.c.every(Number.isFinite));
  if (l.length < 10) throw new Error('Ce GPX ne contient pas de trace.');
  return l;
}
export function analyser(l) {
  let m = 0, mouv = 0; for (let i = 1; i < l.length; i++) { const d = distance(l[i - 1].c, l[i].c), dt = (l[i].t - l[i - 1].t) / 1000; m += d; if (dt > 0 && dt < 600 && d / dt > .25) mouv += dt; }
  const z = l.map(p => p.z).filter(Number.isFinite), { plus, moins } = z.length > l.length / 2 ? denivele(z) : { plus: 0, moins: 0 }, dates = l.map(p => p.t).filter(Number.isFinite);
  return { km: m / 1000, dplus: plus, dmoins: moins, mouvement: mouv / 3600, total: dates.length ? (dates.at(-1) - dates[0]) / 36e5 : 0, debut: dates[0] || null, max: z.length ? Math.round(Math.max(...z)) : null, rythme: mouv ? (m / 1000 + plus / 100) / (mouv / 3600) : null };
}
// Part de l'activité faite à moins de 100 m de la trace prévue, et jours reconnus.
export function comparer(l, t) {
  const pas = Math.max(1, Math.floor(l.length / 500)), e = l.filter((_, i) => i % pas === 0), jours = t.etapes.map(x => x.coords.filter((_, i, a) => i % Math.max(1, Math.floor(a.length / 300)) === 0 || i === a.length - 1).map(c => c.slice(0, 2)));
  const pres = jours.map(j => e.filter(p => distanceLigne(p.c, j) < 100).length / e.length); let suivi = e.filter(p => jours.some(j => distanceLigne(p.c, j) < 100)).length / e.length;
  return { suivi, jours: pres.map((p, i) => (p > .15 ? i + 1 : 0)).filter(Boolean) };
}
