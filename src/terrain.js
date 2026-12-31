// Sur le terrain, sans réseau : où suis-je sur la trace, qu'est-ce qui m'attend, où est l'abri le plus proche. Calculs purs, la position ne quitte pas l'appareil.
import { cumul, distance } from './geo.js';
import { ouvrir } from './bis.js';
import { PAUSES, tempsA } from './meteo.js';
import { abrite, fermeLe } from './toit.js';
const RAD = Math.PI / 180;
// Point le plus proche sur une ligne : écart en mètres et distance déjà parcourue.
export function projeter(p, ligne, d = cumul(ligne)) {
  const kx = 111320 * Math.cos(p[1] * RAD), ky = 111320; let m = { ecart: Infinity, m: 0, coord: ligne[0] };
  for (let i = 1; i < ligne.length; i++) { const a = ligne[i - 1], b = ligne[i], ax = (a[0] - p[0]) * kx, ay = (a[1] - p[1]) * ky, dx = (b[0] - a[0]) * kx, dy = (b[1] - a[1]) * ky, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l)) : 0, e = Math.hypot(ax + t * dx, ay + t * dy); if (e < m.ecart) m = { ecart: e, m: d[i - 1] + t * (d[i] - d[i - 1]), coord: [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]), a[2] + t * ((b[2] ?? a[2]) - a[2])] }; }
  return m;
}
// Un aller-retour passe deux fois au même endroit : le bon passage est celui qui suit la dernière position (`suite`, en mètres). Avancer est plus probable que revenir en arrière.
export function projeterSuite(p, ligne, suite = null, d = cumul(ligne)) {
  const seul = projeter(p, ligne, d); if (suite == null) return seul; const rang = m => (m >= suite ? m - suite : 4 * (suite - m)), kx = 111320 * Math.cos(p[1] * RAD), ky = 111320, marge = seul.ecart + 25; let mieux = seul, ici = null; const finir = () => { if (ici && rang(ici.m) < rang(mieux.m)) mieux = ici; ici = null; };
  for (let i = 1; i < ligne.length; i++) {
    const a = ligne[i - 1], b = ligne[i], ax = (a[0] - p[0]) * kx, ay = (a[1] - p[1]) * ky, dx = (b[0] - a[0]) * kx, dy = (b[1] - a[1]) * ky, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l)) : 0, e = Math.hypot(ax + t * dx, ay + t * dy);
    if (ici && Math.hypot(ax, ay) > ici.ecart + 15) finir(); // la trace s'est éloignée depuis, même entre deux points espacés
    if (e > marge) { finir(); continue; }
    if (!ici || e < ici.ecart) ici = { ecart: e, m: d[i - 1] + t * (d[i] - d[i - 1]), coord: [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]), a[2] + t * ((b[2] ?? a[2]) - a[2])] };
  }
  finir(); return mieux;
}
// Où l'on est : l'étape la plus proche. À égalité (aller et retour, départ et arrivée au même refuge), l'étape conseillée par la date, puis la suite de la dernière position connue.
export function situerSurTrace(t, p, { jour = null, avant = null } = {}) {
  const l = t.etapes.map((e, j) => ({ j, ...projeterSuite(p, e.coords, avant?.j === j && avant.km != null ? avant.km * 1000 : null) })), min = Math.min(...l.map(x => x.ecart)), pres = l.filter(x => x.ecart <= min + 25);
  const x = pres.find(q => q.j === (avant?.j ?? jour)) || pres.find(q => avant && q.j === avant.j + 1) || pres.find(q => q.j === jour) || pres[0], e = t.etapes[x.j], km = x.m / 1000, total = cumul(e.coords).at(-1) / 1000;
  const s = (e.sections || []).find(q => km < q.km0 + q.km - .02) || null, suivant = s ? e.sections[e.sections.indexOf(s) + 1] || null : null, dur = (e.sections || []).flatMap(q => q.points || []).filter(q => q.n >= 2 && q.km1 > km).sort((a, b) => a.km0 - b.km0)[0] || null;
  let monte = 0, dernier = x.coord[2]; const d = cumul(e.coords); e.coords.forEach((c, i) => { if (d[i] > x.m && c[2] != null) { if (c[2] > dernier) monte += c[2] - dernier; dernier = c[2]; } });
  return { j: x.j, km, ecart: x.ecart, coord: x.coord, reste: Math.max(0, total - km), monte: Math.round(monte), heures: Math.max(0, e.heures - tempsA(e, km)) * PAUSES, section: s, suivant, dur: dur && { ...dur, dans: Math.max(0, dur.km0 - km) } };
}
// Loin de la trace : au-delà de l'imprécision du téléphone, et jamais pour quelques mètres.
export const horsTrace = (ecart, precision = 0) => ecart > Math.max(60, precision * 1.5 + 25);
export const confirme = (l, v) => { l.push(v); if (l.length > 3) l.shift(); return l.length === 3 && l.every(Boolean); };
export const POINTS = ['nord', 'nord-est', 'est', 'sud-est', 'sud', 'sud-ouest', 'ouest', 'nord-ouest'];
export function direction(a, b) { const y = Math.sin((b[0] - a[0]) * RAD) * Math.cos(b[1] * RAD), x = Math.cos(a[1] * RAD) * Math.sin(b[1] * RAD) - Math.sin(a[1] * RAD) * Math.cos(b[1] * RAD) * Math.cos((b[0] - a[0]) * RAD); return POINTS[Math.round(((Math.atan2(y, x) / RAD + 360) % 360) / 45) % 8]; }
// Les abris connus du séjour : refuges et villages de la trace et des plans B. Un parking ou une gare n'abrite de rien : ils comptent à part, comme route la plus proche (type « route »).
// Distance à vol d'oiseau, et le long de la trace quand le lieu est dessus.
export function abris(t, p, ici, date = '') {
  const l = new Map(), ajoute = (nom, coord, type, { garde, petit, doute, ...x } = {}) => { const ferme = fermeLe(x.point || x, date); if (!coord || [...l.values()].some(x => (x.type === 'route') === (type === 'route') && distance(x.coord, coord) < 150)) return; l.set(`${type}|${nom}|${coord}`, { nom, coord, type, garde, ...(petit ? { petit } : {}), ...(doute || ferme ? { doute: true } : {}), ...(ferme ? { ferme } : {}), vol: distance(p, coord), vers: direction(p, coord) }); };
  t.etapes.forEach((e, j) => { for (const q of e.points) if (/refuge|cabane|gite|abri|hotel/.test(q.type || '') && abrite(q)) ajoute(q.nom, q.coord, 'refuge', q); else if (q.type === 'village') ajoute(q.nom, q.coord, 'village'); else if (/parking|gare|a[ée]roport/.test(q.type || '')) ajoute(q.nom, q.coord, 'route'); for (const b of t.planB?.[j] || []) if (b.type !== 'bas') ajoute(b.nom, b.point?.coord || b.coords?.at(-1), b.type !== 'sortie' ? 'refuge' : b.point?.type === 'village' ? 'village' : 'route', b); });
  for (const x of l.values()) if (ici && ici.ecart < 150) { const e = t.etapes[ici.j], q = projeter(x.coord, e.coords); if (q.ecart < 120) { const k = q.m / 1000; x.marche = Math.abs(k - ici.km); x.sens = k >= ici.km ? 'devant' : 'derrière'; x.heures = Math.abs(tempsA(e, k) - tempsA(e, ici.km)) * PAUSES; } }
  return [...l.values()].sort((a, b) => (a.marche != null ? a.marche * 1000 : a.vol * 1.6) - (b.marche != null ? b.marche * 1000 : b.vol * 1.6));
}
// Les deux à annoncer : le plus proche, et toujours un qui n'est pas signalé peut-être fermé, s'il en existe un.
export const deuxAbris = tous => { const l = tous.filter(a => a.type !== 'route'), d = l.slice(0, 2), sur = l.find(a => !a.doute); return sur && d.every(a => a.doute) ? [d[0], sur] : d; };
// Pour quitter la montagne : la route connue la plus proche, village compris.
export const routeProche = l => l.find(a => a.type === 'route' || a.type === 'village') || null;
// La portion délicate qui arrive, ou celle où l'on est. `choix` : le carrefour où le détour quitte la trace, à ne pas dépasser sans s'être décidé.
export function douteIci(t, ici, loin = 1) {
  if (!ici) return null; const e = t.etapes[ici.j], x = (e.doutes || []).find(x => !x.court && x.m >= 60 && x.km1 > ici.km + .02 && x.km0 - (x.detour?.retour || 0) - ici.km < loin); if (!x) return null; const choix = x.km0 - (x.detour?.retour || 0);
  return { x, choix, dans: x.km0 - ici.km, avant: choix - ici.km, dedans: ici.km >= x.km0 - .02 };
}
// Le chemin bis connu pour le passage en cours ou le suivant.
export const bisIci = ici => { const s = ici?.section; if (!s) return null; const b = s.demi || s.bis; return b ? { s, b, trace: ouvrir(b.voie.trace) } : null; };
// La position, prête à lire au téléphone des secours.
export const position = ([lon, lat]) => `${lat.toFixed(5)}, ${lon.toFixed(5)}`;
export const dicter = ([lon, lat]) => { const f = (v, a, b) => { const k = Math.round(Math.abs(v) * 6e4), d = Math.floor(k / 6e4), m = (k - d * 6e4) / 1000; return `${d}° ${m.toFixed(3).replace('.', ',')}' ${v >= 0 ? a : b}`; }; return `${f(lat, 'Nord', 'Sud')}, ${f(lon, 'Est', 'Ouest')}`; };
export const messageSecours = (p, { alt, precision, etape } = {}) => `Besoin d'aide en montagne. Position : ${position(p)}${alt ? `, altitude ${Math.round(alt)} m` : ''}${precision ? ` (à ${Math.round(precision)} m près)` : ''}.${etape ? ` Itinéraire : ${etape}.` : ''} https://maps.google.com/?q=${position(p).replace(' ', '')}`;
