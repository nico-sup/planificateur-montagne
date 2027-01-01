// Un itinéraire noté, puis partagé sur la carte si son auteur le veut : ce qui part, et ce qu'on accepte de lire. Calculs purs.
// Visible par tous les comptes : pseudo, nom, texte, étoiles, tracé. Jamais : date, ville de départ, prénom, identifiant de compte, ni le début et la fin du tracé, sauf si l'auteur choisit de les montrer.
import { cumul, distance, distanceLigne, presDe } from './geo.js';
import { coder, lireTrace, simplifier } from './groupe.js';
import { ACTIVITES } from './sac.js';
export const TAGS = [['beaute', 'Beau parcours'], ['spots', 'Beaux spots'], ['soleil', 'Au soleil'], ['ombre', 'À l’ombre'], ['technique', 'Technique'], ['court', 'Court'], ['doux', 'Peu de montée'], ['calme', 'Peu de monde'], ['refuges', 'Beaux refuges'], ['haut', 'En altitude']]; // les mêmes que « Trier »
export const MOTIFS = [['danger', 'Le passage est dangereux ou interdit'], ['prive', 'Il montre une adresse ou une personne'], ['insulte', 'Le texte est insultant ou choquant'], ['pub', 'C’est de la publicité'], ['autre', 'Autre chose']];
export const NOM_MAX = 80, TEXTE_MAX = 600, TRACE_MAX = 12000, LIMITE = 100;
export const tagsPropres = l => TAGS.map(([k]) => k).filter(k => Array.isArray(l) && l.includes(k));
export const noteValable = n => Number.isInteger(n) && n >= 1 && n <= 5;
// Une adresse, un numéro ou un lien n'ont rien à faire sur une carte publique.
export function souciTexte(t) {
  if (/[^\s@]+@[^\s@]+\.\w/.test(t)) return 'Retire l’adresse e-mail : tout le monde la verrait.'; if (/https?:|www\.|\b[\w-]+\.(com|fr|net|org|io|app)\b/i.test(t)) return 'Retire le lien : il n’est pas permis ici.';
  return /(?:\+|\b0)\d(?:[ .-]?\d){7,}/.test(t) ? 'Retire le numéro de téléphone : tout le monde le verrait.' : null;
}
// ---- Départ et arrivée cachés ----
// Un rond de la distance choisie, jamais centré sur le vrai point : sinon le milieu du trou dirait où l'on habite. Le vrai point reste à une demi-distance du bord au moins.
// Le même rond ressert pour tous les parcours qui partent du même endroit avec la même distance : plusieurs ronds différents se recouperaient sur la maison.
export const DISTANCES = [0, 100, 200, 500], DISTANCE = 200;
export function rondPour(p, ronds, m = DISTANCE, hasard = Math.random) {
  const deja = ronds.find(r => r.m === m && distance(r.c, p) < m * .6); if (deja) return deja; const d = hasard() * m / 2, a = hasard() * 2 * Math.PI;
  const x = { c: [p[0] + d * Math.cos(a) / (111320 * Math.cos(p[1] * Math.PI / 180)), p[1] + d * Math.sin(a) / 111320], r: m, m }; ronds.push(x); return x;
}
// Tout ce qui passe dans un rond disparaît, même au milieu du parcours. Distance 0 : la personne a choisi de tout montrer.
export function cacherBouts(lignes, ronds, m = DISTANCE, hasard) {
  const p = lignes.flat(); if (p.length < 2) return []; if (!m) return lignes.filter(l => l.length > 1); const l = [rondPour(p[0], ronds, m, hasard), rondPour(p.at(-1), ronds, m, hasard)], out = [];
  for (const ligne of lignes) {
    let m = []; const finir = () => { if (m.length > 1) out.push(m); m = []; };
    // Des points tous les 25 m au plus : une longue ligne droite ne traverse pas un rond sans être vue.
    ligne.forEach((q, i) => { const a = ligne[i - 1], n = a ? Math.max(1, Math.ceil(distance(a, q) / 25)) : 1; for (let k = 1; k <= n; k++) { const y = a ? [a[0] + (q[0] - a[0]) * k / n, a[1] + (q[1] - a[1]) * k / n] : [q[0], q[1]]; if (l.some(r => distance(r.c, y) < r.r)) finir(); else m.push(y); } }); finir();
  }
  return out;
}
export const longueur = lignes => lignes.reduce((s, l) => s + cumul(l).at(-1), 0) / 1000;
// Les carrés où chercher : 1 degré de près, 5 degrés de loin.
const carre = (n, x, y) => `c${n}:${Math.floor(y / n)}_${Math.floor(x / n)}`;
export const casesDe = ([x, y]) => [carre(1, x, y), carre(5, x, y)];
// Null : la carte montre trop grand.
export function casesVues([a, b, c, d]) { for (const n of [1, 5]) { const l = new Set(); for (let x = Math.floor(a / n); x <= Math.floor(c / n); x++) for (let y = Math.floor(b / n); y <= Math.floor(d / n); y++) { l.add(carre(n, x * n, y * n)); if (l.size > 30) break; } if (l.size <= (n === 1 ? 9 : 30)) return [...l]; } return null; }
// Les activités que la carte connaît : les mêmes que dans firestore.rules. L'app ne prépare pas de séjour à ski de fond, mais on peut en partager une trace.
export const PARTAGEES = [...Object.keys(ACTIVITES), 'skifond'];
// Ce qui part. Distance et montée sont celles de la sortie entière, les mêmes que dans l'activité : seul le tracé est coupé. `x` : { nom, activite, jours, dplus, lignes } ; `avis` : { note, tags, texte, distance }.
export function enParcours(x, avis, ronds, hasard) {
  const nom = String(x.nom || '').trim().slice(0, NOM_MAX), texte = String(avis.texte || '').trim().slice(0, TEXTE_MAX), non = souci => ({ souci }), s = souciTexte(`${nom}\n${texte}`);
  if (!nom) return non('Donne un nom à l’itinéraire.'); if (!noteValable(avis.note)) return non('Choisis de 1 à 5 étoiles.'); if (s) return non(s);
  const cache = DISTANCES.includes(avis.distance) ? avis.distance : DISTANCE, vues = cacherBouts(x.lignes, ronds, cache, hasard), km = longueur(x.lignes); if (longueur(vues) < 1) return non('Une fois le départ et l’arrivée cachés, il reste trop peu de tracé pour le partager.');
  // Ce qui se voit doit pouvoir se suivre : 2 m près, et moins fin seulement si le tracé est trop long.
  let trace = ''; for (const t of [2, 4, 8, 15, 30, 60, 120, 250]) { trace = vues.map(l => coder(simplifier(l, t))).join(' '); if (trace.length <= TRACE_MAX) break; } if (trace.length > TRACE_MAX) return non('Ce tracé est trop long pour la carte.');
  const p = vues.flat(); return { parcours: { cache, nom, texte, tags: tagsPropres(avis.tags), activite: PARTAGEES.includes(x.activite) ? x.activite : 'rando', jours: Math.max(1, Math.min(60, Math.round(x.jours || 1))), km: Math.max(1, Math.round(km)), dplus: Math.max(0, Math.round((x.dplus || 0) / 10) * 10), cases: casesDe(p[Math.floor(p.length / 2)]), trace } };
}
// Écrit par quelqu'un d'autre : une fiche bancale est ignorée.
const borne = (x, a, b) => Number.isFinite(x) && x >= a && x <= b;
export function lireParcours(id, d) {
  try {
    if (typeof d?.nom !== 'string' || typeof d.pseudo !== 'string' || typeof d.trace !== 'string' || d.trace.length > TRACE_MAX || !PARTAGEES.includes(d.activite) || !borne(d.km, 0, 2000) || !borne(d.dplus, 0, 2e5) || !borne(d.jours, 1, 60) || !borne(d.nb, 1, 1e9) || !borne(d.total, d.nb, 5 * d.nb)) return null;
    const lignes = lireTrace(d.trace).filter(l => l.length > 1 && l.every(p => borne(p[0], -180, 180) && borne(p[1], -90, 90))); if (!lignes.length) return null;
    return { id, pseudo: d.pseudo.slice(0, 30), nom: d.nom.slice(0, NOM_MAX), texte: String(d.texte || '').slice(0, TEXTE_MAX), tags: tagsPropres(d.tags), activite: d.activite, jours: d.jours, km: d.km, dplus: d.dplus, nb: d.nb, moyenne: d.total / d.nb, cache: DISTANCES.includes(d.cache) ? d.cache : null, lignes }; // null : partagé avant que l'auteur puisse choisir, donc caché
  } catch { return null; }
}
export const garderPour = (l, { activite = '', tag = '' }) => l.filter(x => (!activite || x.activite === activite) && (!tag || x.tags.includes(tag)));
// D'un grand tracé, ce qu'on peut faire d'ici : au plus 8 km de chaque côté du point le plus proche.
export function morceau(lignes, p, m = 8000) { let l = null, k = 0, d = Infinity; for (const x of lignes) x.forEach((q, i) => { const e = distance(p, q); if (e < d) { d = e; l = x; k = i; } }); const c = cumul(l), a = c.findIndex(v => v >= c[k] - m), b = c.findLastIndex(v => v <= c[k] + m); return l.slice(a, b + 1); }
// Pour refaire le tracé soi-même : assez de points pour suivre le même chemin, pas plus que l'écran de tracé n'en accepte.
// `exact` : le tracé même, entre deux points de suite. Rien là où il y a un trou.
export function aRefaire(lignes, max) {
  const points = jalons(lignes, max), l = lignes.flat().map(p => p.slice(0, 2).map(v => +v.toFixed(5))), trous = new Set(); let n = 0; for (const x of lignes) { if (n && distance(l[n - 1], l[n]) > 30) trous.add(n); n += x.length; }
  const exact = {}; let i = l.findIndex(p => String(p) === String(points[0].coord)); for (let k = 1; k < points.length; k++) { let j = i + 1; while (j < l.length && String(l[j]) !== String(points[k].coord)) j++; if (j >= l.length) break; let perce = false; for (let q = i + 1; q <= j; q++) perce ||= trous.has(q); if (!perce) exact[`${points[k - 1].coord}|${points[k].coord}`] = coder(l.slice(i, j + 1)); i = j; }
  return { points, exact };
}
// Le chemin proposé `a` est-il le même que le tracé `b`, à 20 m près ? Il connaît alors le sol et la difficulté.
// `souple`, pour un circuit d'OpenStreetMap : un petit trou y est parfois une ligne droite, le chemin proposé peut alors la contourner.
export const memeChemin = (a, b, souple = false, m = 20) => { const x = cumul(a).at(-1), y = cumul(b).at(-1); return Math.abs(x - y) < 60 + (souple ? .4 : .1) * y && (souple || a.every(p => distanceLigne(p, b) < m)) && b.every(p => distanceLigne(p, a) < m); };
export function jalons(lignes, max = 30) { const l = lignes.flat(), d = cumul(l), n = Math.min(max, Math.max(2, Math.round(d.at(-1) / 700) + 1)), out = []; let i = 0; for (let k = 0; k < n; k++) { const m = d.at(-1) * k / (n - 1); while (i < l.length - 1 && d[i] < m) i++; out.push({ coord: l[i].map(v => +v.toFixed(5)) }); } return out.filter((p, k) => !k || String(p.coord) !== String(out[k - 1].coord)); }
// ---- Circuits connus ----
// OpenStreetMap donne des tronçons, chacun dans son sens : on les met bout à bout. Ce qui est trop loin de la suite reste de côté.
export function enchainer(lignes) {
  const reste = lignes.filter(l => l.length > 1).map(l => [...l]); if (!reste.length) return []; let out = reste.shift(); if (reste.length) { const loin = p => Math.min(...reste.flatMap(l => [distance(p, l[0]), distance(p, l.at(-1))])); if (loin(out[0]) < loin(out.at(-1))) out.reverse(); }
  while (reste.length) { const p = out.at(-1); let k = 0, d = Infinity; for (let i = 0; i < reste.length && d > 5; i++) { const e = Math.min(distance(p, reste[i][0]), distance(p, reste[i].at(-1))); if (e < d) { d = e; k = i; } } if (d > 300) break; const [l] = reste.splice(k, 1); if (distance(p, l.at(-1)) < distance(p, l[0])) l.reverse(); out = out.concat(l); }
  return out;
}
// Un numéro n'est pas un nom. `propre` : écrit sur la carte, donc jamais traduit.
export const GENRES = { ferrata: 'Via ferrata', skifond: 'Ski de fond', skirando: 'Ski de rando', raquettes: 'Raquettes' };
// La carte suit la saison : en hiver les tracés sur neige, le reste de l'année ceux à pied. De décembre à la mi-avril, sauf si la personne choisit l'autre.
// Le parking le plus proche d'un tracé connu : du départ, ou de n'importe où sur une boucle, puisqu'on peut la commencer partout. Null au-delà d'un kilomètre et demi.
export function parkingDe(parkings, lignes, partout) {
  let mieux = null, d = 1500; const debut = lignes[0]?.[0]; if (!debut) return null;
  for (const p of parkings) { const e = partout ? Math.min(...lignes.map(l => (presDe(p, l, d) ? distanceLigne(p, l) : Infinity))) : distance(p, debut); if (e < d) { d = e; mieux = p; } } return mieux && { coord: [mieux[0], mieux[1]], nom: mieux[2] || '', m: Math.round(d / 50) * 50 };
}
export const HIVER = ['skifond', 'skirando', 'raquettes'];
export const saisonDe = d => (d.getMonth() === 11 || d.getMonth() < 3 || (d.getMonth() === 3 && d.getDate() <= 15) ? 'hiver' : 'ete');
export const saisonDuType = t => (HIVER.includes(t) ? 'hiver' : 'ete'); // l'activité décide, pas la date de la sortie
export const typeCircuit = c => c.genre || (c.course ? 'trail' : 'rando');
export const deSaison = (c, saison, activite = '') => { const t = typeCircuit(c); return saisonDuType(t) === saison && (!activite || t === activite || (activite === 'balade' && t === 'rando')); };
export const nomCircuit = c => (!c.nom ? { nom: GENRES[c.genre] || 'Sentier balisé', propre: false } : /\p{L}{3}/u.test(c.nom) ? { nom: c.nom, propre: true } : c.de && c.vers && c.de !== c.vers ? { nom: `${c.de} → ${c.vers}`, propre: true } : /\p{L}/u.test(c.nom) ? { nom: c.nom, propre: true } : { nom: `Sentier balisé n° ${c.nom}`, propre: false });
// L'effort d'une journée : 100 m de montée comptent comme 1 km. Il ne dit rien des passages techniques.
export const effort = (km, dplus, jours = 1) => { const e = (km + dplus / 100) / jours; return e < 12 ? 'Facile' : e < 20 ? 'Modéré' : e < 32 ? 'Soutenu' : 'Très soutenu'; };
// Une boucle : plus de la moitié du tracé fait le tour de quelque chose. On le dessine sur une petite grille et on regarde ce qu'il enferme : l'ordre des tronçons, un départ à côté de l'arrivée ou une queue jusqu'au parking n'y changent rien, et un aller-retour n'enferme rien. `dite` : son nom annonce une boucle, on lui pardonne alors un plus grand trou.
export function estBoucle(lignes, dite = false) {
  const pts = lignes.flat(); if (pts.length < 3) return false; let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const ky = 111320, kx = ky * Math.cos((y0 + y1) / 2 * Math.PI / 180), cote = Math.max((x1 - x0) * kx, (y1 - y0) * ky), pas = Math.max(20, cote / 120), W = Math.ceil((x1 - x0) * kx / pas) + 4, H = Math.ceil((y1 - y0) * ky / pas) + 4, g = new Uint8Array(W * H); // 0 libre, 1 tracé, 2 dehors, 3 dedans
  const c = ([x, y]) => [Math.round((x - x0) * kx / pas) + 1, Math.round((y - y0) * ky / pas) + 1], tirer = (p, q) => { const [a, b] = c(p), [d, e] = c(q), n = Math.max(Math.abs(d - a), Math.abs(e - b), 1); for (let i = 0; i <= n; i++) g[Math.round(b + (e - b) * i / n) * W + Math.round(a + (d - a) * i / n)] = 1; };
  for (const l of lignes) for (let i = 1; i < l.length; i++) tirer(l[i - 1], l[i]);
  // Deux bouts voisins se rejoignent : le départ et l'arrivée sont souvent de part et d'autre d'une place ou d'un parking.
  const bouts = lignes.flatMap(l => [l[0], l.at(-1)]), ecart = dite ? Math.min(1500, Math.max(300, cote * .4)) : Math.min(300, Math.max(100, cote * .06)); if (bouts.length < 400) bouts.forEach((p, i) => { let m = ecart, q = null; bouts.forEach((r, j) => { const d = i === j ? Infinity : Math.hypot((p[0] - r[0]) * kx, (p[1] - r[1]) * ky); if (d < m) { m = d; q = r; } }); if (q) tirer(p, q); });
  const remplir = (k, v) => { const f = [k]; let n = 0; g[k] = v; while (f.length) { const i = f.pop(), x = i % W; n++; for (const j of [x && i - 1, x < W - 1 && i + 1, i - W, i + W]) if (j !== false && j >= 0 && j < g.length && !g[j]) { g[j] = v; f.push(j); } } return n; };
  const total = g.reduce((t, v) => t + v, 0), autour = new Set(); remplir(0, 2);
  for (let k = 0; k < g.length; k++) if (!g[k]) { const avant = g.slice(), n = remplir(k, 3); if (n < 6) continue; for (let i = 0; i < g.length; i++) if (g[i] === 3 && avant[i] === 0) for (const a of [-W - 1, -W, -W + 1, -1, 1, W - 1, W, W + 1]) if (g[i + a] === 1) autour.add(i + a); }
  if (autour.size <= total * (dite ? .3 : .5)) return false; if (dite || autour.size > total * .8) return true;
  // Une boucle au milieu d'un aller simple n'en fait pas une boucle : deux bouts libres, loin l'un de l'autre. Un seul bout libre, c'est la queue jusqu'au parking.
  const libres = []; lignes.forEach((l, i) => { for (const m of [l, [...l].reverse()]) { const c = cumul(m), reste = m.filter((_, k) => c[k] > 300); if (!(reste.length > 1 && distanceLigne(m[0], reste) < 60) && !lignes.some((o, j) => j !== i && distanceLigne(m[0], o) < 60)) libres.push(m[0]); } });
  return !libres.some(p => libres.some(q => distance(p, q) > 300));
}
export const diteBoucle = c => (!c.de || !c.vers || c.de === c.vers) && /(^|[^\p{L}])(boucle|loop|circular|anello|rundweg|rundwanderweg|rundtur)([^\p{L}]|$)|(?<!la )tour (du |de |des |d.)/iu.test(c.nom || '');
// Calculé une fois, et seulement pour les circuits montrés. Un grand tracé n'est lu qu'en partie : la réponse vient avec les fichiers du site.
const vues = new WeakMap();
export function enBoucle(c) { if (c.grand) return !!c.boucle; if (!vues.has(c)) vues.set(c, estBoucle(c.lignes, diteBoucle(c))); return vues.get(c); }
