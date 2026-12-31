// Ce qui ne dépend ni du serveur ni de l'écran : liens d'invitation, tracé résumé pour les proches, fraîcheur d'une position, rythme des envois.
import { jourDe } from './calendrier.js';
import { distance, distanceSegment } from './geo.js';

// ---- Liens ----
// L'identifiant et la clé sont tirés au hasard sur 128 bits. L'identifiant donne le droit de demander, la clé celui de lire. Après le « # », rien n'est envoyé au site qui héberge la page.
const base64url = octets => btoa(String.fromCharCode(...octets)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const secret = n => base64url(crypto.getRandomValues(new Uint8Array(n)));
export const nouvelId = () => secret(16), nouveauCode = () => secret(9), nouvelleCle = () => secret(16);
export const SITE = 'https://nico-sup.github.io/planificateur-montagne/';
export const lienProches = (id, cle, site = SITE) => `${site}#suivre=${id}.${cle}`, lienMembre = (id, code, cle, site = SITE) => `${site}#rejoindre=${id}.${code}.${cle}`;
export function lireLien(texte) {
  const m = String(texte || '').match(/#?(suivre|rejoindre)=([\w-]{22})(?:\.([\w-]{12}))?\.([\w-]{22})(?![\w.-]*[\w-])/); if (!m || (m[1] === 'rejoindre') !== !!m[3]) return null;
  return m[1] === 'suivre' ? { type: 'suivre', id: m[2], cle: m[4] } : { type: 'rejoindre', id: m[2], code: m[3], cle: m[4] };
}

// ---- Tracé résumé ----
// Douglas-Peucker sans récursion : le tracé garde sa forme à `tolerance` mètres près.
export function simplifier(l, tolerance = 12) {
  if (l.length < 3) return l; const garde = new Uint8Array(l.length); garde[0] = garde[l.length - 1] = 1; const pile = [[0, l.length - 1]];
  while (pile.length) { const [a, b] = pile.pop(); let pire = 0, k = -1; for (let i = a + 1; i < b; i++) { const d = distanceSegment(l[i], l[a], l[b]); if (d > pire) { pire = d; k = i; } } if (pire > tolerance) { garde[k] = 1; pile.push([a, k], [k, b]); } }
  return l.filter((_, i) => garde[i]);
}
const nombre = v => { let n = v < 0 ? ~(v << 1) : v << 1, s = ''; while (n >= 32) { s += String.fromCharCode((32 | (n & 31)) + 63); n >>= 5; } return s + String.fromCharCode(n + 63); };
export function coder(l) { let x = 0, y = 0, s = ''; for (const [lon, lat] of l) { const a = Math.round(lat * 1e5), b = Math.round(lon * 1e5); s += nombre(a - y) + nombre(b - x); y = a; x = b; } return s; }
export function decoder(s) { const l = []; let i = 0, x = 0, y = 0; const lire = () => { let r = 0, d = 0, c; do { c = s.charCodeAt(i++) - 63; if (!(c >= 0)) throw new Error('Tracé illisible'); r |= (c & 31) << d; d += 5; } while (c >= 32); return r & 1 ? ~(r >> 1) : r >> 1; }; while (i < s.length) { y += lire(); x += lire(); l.push([x / 1e5, y / 1e5]); } return l; }
const plusJours = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
// Les proches voient le tracé, les étapes et les dates. Ni budget, ni description, ni profil.
export function resumer(t, date) {
  return { trace: t.etapes.map(e => coder(simplifier(e.coords))).join(' '), jours: t.etapes.map((e, i) => ({ de: e.points[0].nom, a: e.points.at(-1).nom, km: Math.round(e.km * 10) / 10, dplus: Math.round(e.dplus), date: date ? plusJours(date, jourDe(t, i)) : '' })) };
}
export const lireTrace = s => s.split(' ').filter(Boolean).map(decoder);
// Fin du partage : le lendemain soir du dernier jour. Sans date, le nombre de jours plus une semaine de marge.
export function finPrevue(date, jours, maintenant = Date.now()) { const d = date ? Date.parse(`${plusJours(date, jours)}T22:00:00Z`) : 0; return new Date(d > maintenant + 36e5 ? d : maintenant + (jours + 7) * 864e5); }

// ---- Position ----
export const initiales = nom => (nom.trim().match(/\p{L}/gu) || ['?']).slice(0, 2).join('').replace(/^./u, c => c.toUpperCase());
export function age(ms) { const m = Math.floor(ms / 6e4); return m < 1 ? 'à l’instant' : m < 60 ? `il y a ${m} min` : m < 1440 ? `il y a ${Math.floor(m / 60)} h${m % 60 && m < 600 ? ` ${String(m % 60).padStart(2, '0')}` : ''}` : `il y a ${Math.floor(m / 1440)} jour${m >= 2880 ? 's' : ''}`; }
// Une position vieille n'est jamais montrée comme si elle était en direct.
export function fraicheur(quand, maintenant = Date.now(), direct = 6e5) { const d = Math.max(0, maintenant - quand); return { etat: d < direct ? 'direct' : d < 36e5 ? 'recent' : 'ancien', texte: age(d) }; }
// On envoie quand on a bougé de 150 m, sinon toutes les 8 minutes pour dire que le téléphone répond, jamais plus d'une fois par minute : la batterie et le service gratuit tiennent la journée.
export const doitEnvoyer = (dernier, p, maintenant = Date.now()) => !dernier || (maintenant - dernier.t >= 6e4 && (maintenant - dernier.t >= 48e4 || distance(dernier.p, p) >= 150));
// Fil des derniers points : pour les secours, le sens de marche compte autant que le dernier point.
export function ajouterFil(fil, [lon, lat], quand, max = 40) { const l = fil ? fil.split(';') : [], d = l.at(-1)?.split(','); if (d && distance([+d[1], +d[0]], [lon, lat]) < 80) return fil; return [...l, `${lat.toFixed(5)},${lon.toFixed(5)},${Math.round(quand / 6e4)}`].slice(-max).join(';'); }
export const lireFil = fil => (fil ? fil.split(';') : []).map(x => x.split(',').map(Number)).filter(x => x.length === 3 && x.every(Number.isFinite)).map(([lat, lon, m]) => ({ p: [lon, lat], quand: m * 6e4 }));
// ---- Partir ensemble ----
// Qui marche en ce moment : c'est ce qui propose le départ aux autres. Une position de plus d'une heure ne propose rien. `lance` manque chez ceux qui ont une version plus ancienne.
export const lancements = (positions, moi, maintenant = Date.now()) => positions.filter(x => x.uid !== moi && x.etat === 'marche' && maintenant - x.quand < 36e5).sort((a, b) => (a.lance ?? a.quand) - (b.lance ?? b.quand));
export const enListe = l => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} et ${l.at(-1)}`);
// Une couleur par personne, la même sur tous les téléphones. Deux personnes n'ont la même que si le groupe dépasse le nombre de couleurs.
export function couleursDe(uids, n) { const pris = new Set(), r = new Map(); for (const uid of [...new Set(uids)].sort()) { let k = [...uid].reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 7) % n; if (pris.size < n) while (pris.has(k)) k = (k + 1) % n; pris.add(k); r.set(uid, k); } return r; }
// Des points qui se touchent à l'écran se rangent côte à côte au lieu de se cacher. `xy` : leur place en pixels. Plus large que haut : le prénom est au-dessus.
export function grappes(l, [large, haut] = [64, 46]) { const r = []; for (const x of l) { const pres = r.filter(g => g.some(y => Math.hypot((x.xy.x - y.xy.x) / large, (x.xy.y - y.xy.y) / haut) < 1)), g = [...pres.flat(), x]; for (const p of pres) r.splice(r.indexOf(p), 1); r.push(g); } return r; }
// En courant, une position de plus de deux minutes n'est plus du direct.
export const fraisDe = x => fraicheur(x.quand, Date.now(), x.lance && x.jour == null && x.jourLance == null ? 12e4 : 6e5);
// Où j'étais, et vers où j'allais, à l'heure `quand`. `trace` : { pts, debut } de mon activité.
function moiA({ pts, debut }, quand) {
  const s = (quand - debut) / 1000; let i = pts.length - 1; if (i < 1 || s < pts[0][3] || s - pts[i][3] > 60) return null; while (i > 0 && pts[i - 1][3] >= s) i--;
  const b = pts[i], a = pts[i - 1] || b, u = b[3] > a[3] ? Math.min(1, Math.max(0, (s - a[3]) / (b[3] - a[3]))) : 1, p = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
  let k = i - 1; while (k > 0 && distance(pts[k], b) < 25) k--; return { p, de: pts[Math.max(0, k)], a: b };
}
// Où est l'autre par rapport à moi. « Devant » ou « derrière » seulement si les deux positions sont fraîches et sur la trace du même jour.
export function ecartAvec(x, moi, maintenant = Date.now()) {
  if (!moi) return null; const frais = maintenant - x.quand < 6e5 && maintenant - moi.quand < 6e5; if (frais && !x.hors && !moi.hors && x.km != null && moi.km != null && x.jour === moi.jour && Math.abs(x.km - moi.km) >= .1) return { m: Math.abs(x.km - moi.km) * 1000, sens: x.km > moi.km ? 'devant' : 'derrière' };
  // Sans itinéraire : sa position a quelques secondes, la mienne est de maintenant. On compare les deux au même instant, sinon celui qui court à côté paraît toujours derrière.
  const la = frais && moi.trace && moiA(moi.trace, x.quand); if (!la) return { m: distance(x.p, moi.p), sens: '' };
  const m = distance(x.p, la.p), kx = Math.cos(la.p[1] * Math.PI / 180), vx = (la.a[0] - la.de[0]) * kx, vy = la.a[1] - la.de[1], dx = (x.p[0] - la.p[0]) * kx, dy = x.p[1] - la.p[1], c = (vx * dx + vy * dy) / (Math.hypot(vx, vy) * Math.hypot(dx, dy) || 1);
  return { m, sens: m >= 30 && m < 1000 && maintenant - x.quand < 12e4 && Math.abs(c) > .6 ? (c > 0 ? 'devant' : 'derrière') : '' };
}
// Le groupe marche à l'allure du plus lent.
export const allureGroupe = membres => { const l = membres.map(m => m.rythme).filter(Number.isFinite); return l.length ? Math.min(...l) : null; };
// Une position se vérifie à l'envoi, et encore à la réception : le serveur, qui ne la lit pas, ne peut pas le faire.
const borne = (x, a, b) => Number.isFinite(x) && x >= a && x <= b, peut = (x, a, b) => x == null || borne(x, a, b);
export const positionSaine = x => !!x && typeof x.prenom === 'string' && x.prenom.trim().length > 0 && x.prenom.length <= 30 && borne(x.lat, -90, 90) && borne(x.lon, -180, 180) && peut(x.alt, -500, 9000) && borne(x.precision, 0, 1e6) && borne(x.quand, 1.5e12, Date.now() + 864e5) && peut(x.jour, 0, 60) && peut(x.km, 0, 1000) && typeof x.fil === 'string' && x.fil.length <= 3000 && ['marche', 'arrive'].includes(x.etat) && peut(x.lance, 1.5e12, Date.now() + 864e5) && peut(x.jourLance, 0, 60) && peut(x.regarde, 0, Date.now() + 864e5) && (x.v == null || (Array.isArray(x.v) && x.v.length === 2 && x.v.every(n => borne(n, -10, 10))));
// Un séjour reçu d'une autre personne : on vérifie sa forme avant de l'enregistrer.
const fini = Number.isFinite; export const sejourSain = s => { const t = s?.props?.[0]; return t && typeof t.nom === 'string' && Array.isArray(t.etapes) && t.etapes.length > 0 && t.etapes.length <= 21 && t.etapes.every(e => Array.isArray(e.coords) && e.coords.length > 1 && e.coords.every(c => Array.isArray(c) && fini(c[0]) && fini(c[1])) && Array.isArray(e.points) && e.points.length > 1 && fini(e.km)) && t.bilan && s.criteres; };
