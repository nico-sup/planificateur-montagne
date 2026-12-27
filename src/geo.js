// Calculs purs : aucune dépendance, tout est testé dans tests/.
const R = 6371008.8, rad = Math.PI / 180;
export function distance(a, b) {
  const dLat = (b[1] - a[1]) * rad, dLon = (b[0] - a[0]) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}
export function boite([lon, lat], km) {
  const dLat = km / 111.32, dLon = km / (111.32 * Math.cos(lat * rad));
  return { ouest: lon - dLon, sud: lat - dLat, est: lon + dLon, nord: lat + dLat };
}
export function cumul(coords) {
  const d = [0];
  for (let i = 1; i < coords.length; i++) d.push(d[i - 1] + distance(coords[i - 1], coords[i]));
  return d;
}
// Dénivelé avec seuil : ignore les petites oscillations du modèle de terrain.
export function denivele(alts, seuil = 10) {
  let plus = 0, moins = 0, ref = alts[0];
  for (const z of alts) {
    if (z - ref >= seuil) { plus += z - ref; ref = z; }
    else if (ref - z >= seuil) { moins += ref - z; ref = z; }
  }
  return { plus: Math.round(plus), moins: Math.round(moins) };
}
export const duree = (km, dplus, rythme) => (km + dplus / 100) / rythme;
export function heures(h) {
  const q = Math.round(h * 4) / 4, e = Math.floor(q), m = Math.round((q - e) * 60);
  return m ? `${e} h ${String(m).padStart(2, '0')}` : `${e} h`;
}
export function distanceSegment(p, a, b) {
  const kx = 111320 * Math.cos(p[1] * rad), ky = 111320;
  const ax = (a[0] - p[0]) * kx, ay = (a[1] - p[1]) * ky, bx = (b[0] - p[0]) * kx, by = (b[1] - p[1]) * ky;
  const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy;
  const t = l ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l)) : 0;
  return Math.hypot(ax + t * dx, ay + t * dy);
}
export function distanceLigne(p, ligne) {
  if (ligne.length === 1) return distance(p, ligne[0]);
  let m = Infinity;
  for (let i = 1; i < ligne.length; i++) m = Math.min(m, distanceSegment(p, ligne[i - 1], ligne[i]));
  return m;
}
// Un point est-il à moins de `max` mètres d'une ligne ? Le cadre de la ligne écarte d'abord presque tous les points.
export const cadreDe = l => { let a = 9e9, b = 9e9, c = -9e9, d = -9e9; for (const q of l) { if (q[0] < a) a = q[0]; if (q[1] < b) b = q[1]; if (q[0] > c) c = q[0]; if (q[1] > d) d = q[1]; } return [a, b, c, d]; };
export function presDe(p, ligne, max, k = cadreDe(ligne)) { const dy = max / 110000, dx = dy / Math.max(.01, Math.cos(p[1] * rad)); return p[0] > k[0] - dx && p[0] < k[2] + dx && p[1] > k[1] - dy && p[1] < k[3] + dy && distanceLigne(p, ligne) < max; }
export function dansAnneau(p, anneau) {
  let dedans = false;
  for (let i = 0, j = anneau.length - 1; i < anneau.length; j = i++) {
    const [xi, yi] = anneau[i], [xj, yj] = anneau[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) dedans = !dedans;
  }
  return dedans;
}
// Recolle les morceaux d'un contour OSM (relations) en anneaux fermés.
export function joindreAnneaux(morceaux) {
  const reste = morceaux.filter(m => m.length > 1).map(m => m.slice()), anneaux = [];
  const meme = (a, b) => a[0] === b[0] && a[1] === b[1];
  while (reste.length) {
    const a = reste.pop();
    let suite = true;
    while (!meme(a[0], a[a.length - 1]) && suite) {
      suite = false;
      for (let i = 0; i < reste.length; i++) {
        const m = reste[i], fin = a[a.length - 1];
        if (meme(m[0], fin)) a.push(...m.slice(1));
        else if (meme(m[m.length - 1], fin)) a.push(...m.slice(0, -1).reverse());
        else continue;
        reste.splice(i, 1); suite = true; break;
      }
    }
    if (a.length > 3 && meme(a[0], a[a.length - 1])) anneaux.push(a);
  }
  return anneaux;
}
// Points réguliers le long de la trace, pour les contrôles de proximité.
export function echantillon(coords, pas = 25) {
  const out = [coords[0]];
  for (let i = 1; i < coords.length; i++) {
    const a = coords[i - 1], b = coords[i], n = Math.max(1, Math.ceil(distance(a, b) / pas));
    for (let k = 1; k <= n; k++) out.push(a.map((v, j) => v + ((b[j] ?? v) - v) * k / n));
  }
  return out;
}
