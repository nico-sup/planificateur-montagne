// Chaque journée, passage par passage : montée, descente ou traversée, avec sa difficulté et ses points à surveiller.
import { cumul, denivele, distance, duree } from './geo.js';
import { cables, ferrata, SAC } from './reseau.js';
// Mêmes repères que les pistes de ski : couleur, forme et mot, jamais la couleur seule.
export const NIVEAUX = [
  { cle: 'facile', nom: 'Facile', signe: '●', couleur: '#1a7f45', aide: 'chemin large ou sentier sans difficulté (T1)' },
  { cle: 'moyen', nom: 'Moyen', signe: '■', couleur: '#1c63c4', aide: 'sentier de montagne, pied sûr (T2)' },
  { cle: 'difficile', nom: 'Difficile', signe: '▲', couleur: '#c92a2a', aide: 'raide, exposé ou peu tracé (T3)' },
  { cle: 'expert', nom: 'Très difficile', signe: '◆', couleur: '#17171f', aide: 'terrain alpin, câbles ou glacier (T4 et plus)' },
];
const ROUTE = /^(primary|secondary|tertiary|unclassified|residential|living_street|service|pedestrian|track|cycleway)$/;
// Difficulté d'un tronçon. Sans cotation sur la carte, elle est déduite du terrain, annoncée « estimée », et jamais « facile » sur un sentier.
export function juger(t, q, hiver = false) {
  const s = SAC[t.sac_scale] || 0, raisons = []; let n, estime = false; const monter = (v, texte) => { if (v >= n) { n = v; } raisons.push(texte); };
  if (s) n = Math.min(3, s - 1); else if (ROUTE.test(t.highway || '')) n = 0; else if (t.highway === 'footway' && q.pente < 20) n = 0; else { estime = true; n = q.pente >= 45 || q.raide > q.m * .35 ? 2 : 1; if (n === 2) raisons.push('versant raide'); }
  // La cotation dit la difficulté du chemin, pas ce qu'il y a dessous : une glissade ne pardonne pas dans un versant très raide.
  const sentier = !ROUTE.test(t.highway || ''), vide = sentier && !(t.tunnel && t.tunnel !== 'no') && s <= 2 && q.raide > 60 && q.raide > q.m * .5 && q.pente >= (s === 1 ? 40 : 45); if (vide) { if (n < 1) n = 1; if (!raisons.length) raisons.push('versant très raide sous le sentier'); }
  if (hiver && sentier && n < 1) n = 1; // les cotations valent pour l'été : sous la neige, aucun sentier n'est « facile »
  if (ferrata(t)) { estime = false; monter(3, 'via ferrata'); } else if (cables(t)) { estime = false; monter(t.ladder === 'yes' || t.rungs === 'yes' || s >= 4 ? 3 : Math.max(2, n), t.ladder === 'yes' || t.rungs === 'yes' ? 'échelles ou barreaux' : 'câbles ou main courante'); }
  if (q.glacier > 15) monter(3, 'glacier'); if (q.delicat) monter(Math.max(2, n), 'passage délicat signalé');
  if (t.trail_visibility === 'no') monter(Math.max(2, n), 'sans trace au sol'); else if (/bad|horrible/.test(t.trail_visibility || '')) monter(Math.max(1, n), 'trace peu visible');
  if (hiver && q.expose > q.m * .3) monter(Math.max(2, n), 'sous des pentes raides');
  if (s >= 3 && !raisons.length) raisons.push(s === 3 ? 'sentier raide ou exposé (T3)' : `terrain alpin (T${s})`);
  return { n, estime, raisons };
}
// Hauts et bas qui comptent : on ne coupe que si la pente s'inverse d'au moins `seuil` mètres.
function virages(alts, seuil) {
  const l = [0]; let sens = 0, ext = 0; for (let i = 1; i < alts.length; i++) {
    if (sens >= 0 && alts[i] > alts[ext]) { ext = i; if (!sens && alts[i] - alts[0] >= seuil) sens = 1; } else if (sens <= 0 && alts[i] < alts[ext]) { ext = i; if (!sens && alts[0] - alts[i] >= seuil) sens = -1; }
    else if (sens && Math.abs(alts[i] - alts[ext]) >= seuil) { l.push(ext); sens = -sens; ext = i; } else if (!sens && Math.abs(alts[i] - alts[ext]) >= seuil) { l.push(ext); sens = alts[i] > alts[ext] ? 1 : -1; ext = i; }
  } l.push(alts.length - 1); return [...new Set(l)];
}
const RANG = { col: 0, refuge: 1, cabane: 1, sommet: 2, lac: 2, gite: 3, village: 3, camping: 3, gare: 4 }, PRES = { col: 200, refuge: 150, cabane: 120, sommet: 130, lac: 220, gite: 150, village: 350, camping: 150, gare: 250 };
export function decouper(e, lieux = [], spots = [], hiver = false) {
  const c = e.coords; if (!c || c.length < 3) return []; const d = cumul(c), tot = d.at(-1), alts = c.map(q => q[2]), amp = Math.max(...alts) - Math.min(...alts);
  // Lieux nommés réellement sur la trace, à leur place exacte.
  const x0 = Math.min(...c.map(q => q[0])) - .005, x1 = Math.max(...c.map(q => q[0])) + .005, y0 = Math.min(...c.map(q => q[1])) - .004, y1 = Math.max(...c.map(q => q[1])) + .004, noms = [];
  for (const l of [...lieux, ...spots]) { if (!l.nom || RANG[l.type] == null || l.coord[0] < x0 || l.coord[0] > x1 || l.coord[1] < y0 || l.coord[1] > y1) continue; let m = Infinity, i = 0; c.forEach((q, j) => { const x = distance(q, l.coord); if (x < m) { m = x; i = j; } }); if (m <= PRES[l.type]) noms.push({ nom: l.nom, type: l.type, i, m, k: RANG[l.type] }); }
  const autour = (i, r) => noms.filter(x => Math.abs(d[x.i] - d[i]) <= r).sort((a, b) => a.k - b.k || Math.abs(d[a.i] - d[i]) - Math.abs(d[b.i] - d[i]))[0];
  let coupes = virages(alts, Math.max(70, Math.min(130, amp * .16)));
  // Le sommet d'une montée est au col nommé, pas à dix mètres à côté.
  coupes = coupes.map((i, k) => { if (!k || k === coupes.length - 1) return i; const x = autour(i, 300); return x && x.k < 2 && Math.abs(alts[x.i] - alts[i]) < 40 ? x.i : i; });
  // Une longue section se coupe au refuge ou au col qu'elle traverse.
  for (const x of [...noms].sort((a, b) => a.k - b.k || a.i - b.i)) if (x.k < 2 && coupes.every(i => Math.abs(d[i] - d[x.i]) > 1200)) coupes.push(x.i);
  // Ce qui reste trop long pour se repérer se coupe au lieu connu le plus central.
  for (let tour = 0, l = coupes.sort((a, b) => a - b); tour < 12; tour++) { let mieux = null; l.forEach((i, k) => { if (!k || d[i] - d[l[k - 1]] < 5000) return; const mi = (d[i] + d[l[k - 1]]) / 2; for (const x of noms) if (d[x.i] - d[l[k - 1]] > 1200 && d[i] - d[x.i] > 1200) { const c = Math.abs(d[x.i] - mi) + x.k * 500; if (!mieux || c < mieux.c) mieux = { c, i: x.i }; } }); if (!mieux) break; l.push(mieux.i); l.sort((a, b) => a - b); }
  coupes = [...new Set(coupes)].sort((a, b) => a - b).filter((i, k, l) => !k || k === l.length - 1 || (d[i] - d[l[k - 1]] > 250 && tot - d[i] > 250));
  // Difficulté mètre par mètre, puis regroupée : un court répit entre deux passages durs ne les sépare pas, un passage dur n'est jamais effacé.
  const bouts = (e.qualite || []).map((q, i) => ({ i0: q.i0, i1: q.i1, ...juger(e.segments?.[i]?.tags || {}, q, hiver) })), etat = new Int8Array(c.length).fill(-1), est = new Uint8Array(c.length), pour = new Array(c.length).fill(null);
  for (const b of bouts) for (let i = b.i0 + 1; i <= b.i1; i++) { etat[i] = b.n; est[i] = +b.estime; pour[i] = b.raisons; }
  const brut = coupes.slice(1).map((i1, k) => {
    const i0 = coupes[k], km = (d[i1] - d[i0]) / 1000, { plus, moins } = denivele(alts.slice(i0, i1 + 1), 6), dz = alts[i1] - alts[i0], fin = k === coupes.length - 2 ? e.points?.at(-1)?.nom : null, x = autour(i1, 250), type = Math.abs(dz) / Math.max(.2, km) < 40 ? 'traversee' : dz > 0 ? 'montee' : 'descente';
    const m = [0, 0, 0, 0], reperes = []; let sur = 0; if (etat[i1] >= 0) for (let i = i0 + 1; i <= i1; i++) { const p = d[i] - d[i - 1], n = Math.max(0, etat[i]); m[n] += p; if (!est[i]) sur += p; const r = reperes.at(-1); if (r && r.n === n && r.i1 === i - 1) { r.i1 = i; r.m += p; r.est += est[i] * p; for (const t of pour[i] || []) r.pour.add(t); } else reperes.push({ n, i0: i - 1, i1: i, m: p, est: est[i] * p, pour: new Set(pour[i] || []) }); }
    // Le niveau du passage : le plus dur qui dure, ou tout terrain très difficile même court.
    const niveau = etat[i1] < 0 ? null : m[3] > 0 ? 3 : m[2] >= 60 ? 2 : m[1] + m[2] >= 100 ? 1 : 0;
    return { type, i0, i1, km0: d[i0] / 1000, km, dplus: plus, dmoins: moins, z0: Math.round(alts[i0]), z1: Math.round(alts[i1]), haut: Math.round(Math.max(...alts.slice(i0, i1 + 1))), nom: fin || x?.nom || null, lieu: fin ? e.points.at(-1).type : x?.type || null, niveau, parts: m.map(v => Math.round(v)), sur: Math.round(sur), reperes };
  });
  const effort = brut.map(s => duree(s.km, s.dplus, 1)), som = effort.reduce((a, b) => a + b, 0) || 1; let h0 = 0;
  return brut.map((s, k) => {
    const heures = e.heures * effort[k] / som, debut = h0; h0 += heures;
    // À surveiller : ce qui est plus dur que le reste du passage, ou qui a une raison précise.
    const l = []; for (const r of s.reperes) { if (r.n < 2 && ![...r.pour].some(t => /peu visible|très raide/.test(t))) continue; const p = l.at(-1); if (p && p.n === r.n && d[r.i0] - d[p.i1] < 200) { p.i1 = r.i1; p.m += r.m; p.est += r.est; for (const t of r.pour) p.pour.add(t); } else l.push({ ...r, pour: new Set(r.pour) }); }
    const { reperes, ...reste } = s;
    return { ...reste, km0: +s.km0.toFixed(2), km: +s.km.toFixed(2), heures: +heures.toFixed(3), debut: +debut.toFixed(3), estime: s.niveau != null && s.sur < s.km * 500, points: l.filter(r => r.m >= 15).sort((a, b) => b.n - a.n || b.m - a.m).slice(0, 4).sort((a, b) => a.i0 - b.i0).map(r => ({ n: r.n, km0: +(d[r.i0] / 1000).toFixed(2), km1: +(d[r.i1] / 1000).toFixed(2), m: Math.round(r.m), i: Math.round((r.i0 + r.i1) / 2), estime: r.est > r.m / 2, pour: [...r.pour].slice(0, 3) })) };
  });
}
// Bouts de trace d'une même couleur, pour la carte.
export function morceauxNiveaux(e) {
  if (!e.traits?.length) return null; return e.traits.map(([i0, i1, n, estime]) => ({ k: n, estime: !!estime, coords: e.coords.slice(i0, i1 + 1) })).filter(m => m.coords.length > 1);
}
export function traits(e, hiver) {
  const l = []; (e.qualite || []).forEach((q, i) => { const { n, estime } = juger(e.segments?.[i]?.tags || {}, q, hiver), p = l.at(-1); if (p && p[2] === n && p[3] === +estime) p[1] = q.i1; else l.push([q.i0, q.i1, n, +estime]); }); return l;
}
export function partNiveaux(etapes) { const m = [0, 0, 0, 0]; for (const e of etapes) for (const s of e.sections || []) s.parts.forEach((v, i) => { m[i] += v; }); const t = m.reduce((a, b) => a + b, 0); return t ? m.map(v => v / t) : null; }
export const titreSection = s => ({ montee: 'Montée', descente: 'Descente', traversee: 'Traversée' }[s.type]);
export const destination = s => s.nom || `Point à ${s.z1.toLocaleString('fr-FR')}\u00a0m`;
// La journée se juge sur son passage le plus dur.
export const niveauJour = e => { const l = (e.sections || []).filter(s => s.niveau != null); return l.length ? { n: Math.max(...l.map(s => s.niveau)), estime: l.filter(s => s.niveau === Math.max(...l.map(x => x.niveau))).every(s => s.estime) } : null; };
