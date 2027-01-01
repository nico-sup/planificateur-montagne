// Un circuit connu arrive parfois en morceaux : une boucle avec sa queue jusqu'au parking, un bout fait deux fois, un trou. On cherche une marche qui passe partout, sinon on dit ce qui manque. Calculs purs.
import { cumul, distance, distanceSegment } from './geo.js';
import { enchainer } from './parcours.js';
const COLLE = 15, MORDS = 12, long = l => cumul(l).at(-1), total = l => l.reduce((s, x) => s + long(x), 0);
// Le réseau : un nœud par bout, et par endroit où un bout touche le milieu d'un autre morceau.
function reseau(lignes) {
  const noeuds = [], de = p => { let k = noeuds.findIndex(q => distance(p, q) < COLLE); if (k < 0) k = noeuds.push(p) - 1; return k; }, arcs = []; for (const l of lignes) { de(l[0]); de(l.at(-1)); }
  for (const l of lignes) {
    let bout = [l[0]], a = de(l[0]); const finir = (k, p) => { bout.push(p); if (k !== a || long(bout) > 3 * COLLE) arcs.push({ a, b: k, l: bout, m: long(bout) }); bout = [p]; a = k; };
    for (let i = 1; i < l.length; i++) {
      const [p, q] = [l[i - 1], l[i]], m = distance(p, q), ici = i < l.length - 1 ? noeuds.findIndex(n => distance(n, q) < MORDS) : -1;
      noeuds.map((n, k) => ({ k, n, d: distance(p, n) })).filter(x => x.d > COLLE && x.d < m && distance(x.n, q) > COLLE && distanceSegment(x.n, p, q) < MORDS).sort((x, y) => x.d - y.d).forEach(x => { if (x.k !== a) finir(x.k, x.n); });
      if (i === l.length - 1) finir(de(q), q); else if (ici >= 0 && ici !== a) finir(ici, q); else bout.push(q);
    }
  }
  return { noeuds, arcs };
}
const voisins = arcs => { const v = new Map(); arcs.forEach((x, i) => { for (const [s, t] of [[x.a, x.b], [x.b, x.a]]) { if (!v.has(s)) v.set(s, []); v.get(s).push([t, i]); } }); return v; };
function groupes(arcs) {
  const v = voisins(arcs), vus = new Set(), out = []; for (const s of v.keys()) { if (vus.has(s)) continue; const f = [s], l = new Set(); vus.add(s); while (f.length) for (const [t, i] of v.get(f.pop())) { l.add(i); if (!vus.has(t)) { vus.add(t); f.push(t); } } out.push([...l].map(i => arcs[i])); }
  return out.sort((x, y) => y.reduce((s, a) => s + a.m, 0) - x.reduce((s, a) => s + a.m, 0));
}
function plusCourt(arcs, v, s) {
  const d = new Map([[s, 0]]), par = new Map(), faits = new Set(); for (;;) { let u = null; for (const [k, m] of d) if (!faits.has(k) && (u === null || m < d.get(u))) u = k; if (u === null) return { d, chemin: t => { const l = []; while (t !== s) { const [p, i] = par.get(t); l.push(i); t = p; } return l; } }; faits.add(u); for (const [t, i] of v.get(u)) { const m = d.get(u) + arcs[i].m; if (!(d.get(t) <= m)) { d.set(t, m); par.set(t, [u, i]); } } }
}
// Passer partout en refaisant le moins possible : on double les plus courts chemins entre les carrefours impairs. Revenir au départ si ça coûte peu, sinon finir ailleurs.
function tourner(arcs) {
  const v = voisins(arcs), m = arcs.reduce((s, a) => s + a.m, 0), impairs = [...v].filter(([, l]) => l.length % 2).map(([k]) => k), n = impairs.length; if (n > 10) return null;
  const pc = impairs.map(k => plusCourt(arcs, v, k)), memo = new Map();
  const mieux = (reste, libre) => { if (!reste) return { m: 0, l: [] }; const cle = reste * 2 + (libre ? 1 : 0); if (memo.has(cle)) return memo.get(cle); let i = 0; while (!(reste >> i & 1)) i++; let out = null; for (let j = i + 1; j < n; j++) if (reste >> j & 1) { const r = reste & ~(1 << i) & ~(1 << j), x = mieux(r, libre), c = pc[i].d.get(impairs[j]); if (x && !(out?.m <= x.m + c)) out = { m: x.m + c, l: [...x.l, [i, j]], bouts: x.bouts }; if (libre) { const y = mieux(r, false); if (!(out?.m <= y.m)) out = { m: y.m, l: y.l, bouts: [impairs[i], impairs[j]] }; } } memo.set(cle, out); return out; };
  const ferme = mieux((1 << n) - 1, false), ouvert = n ? mieux((1 << n) - 1, true) : ferme, x = ferme.m <= .15 * m ? ferme : ouvert; if (x.m > .3 * m) return null;
  const tous = [...arcs, ...x.l.flatMap(([i, j]) => pc[i].chemin(impairs[j]).map(k => arcs[k]))], w = voisins(tous), pris = new Set(), seul = [...v].find(([, l]) => l.length === 1)?.[0], debut = x.bouts ? x.bouts.find(k => v.get(k).length === 1) ?? x.bouts[0] : seul ?? arcs[0].a;
  const pile = [[debut, null]], ordre = []; while (pile.length) { const [s, par] = pile.at(-1), l = w.get(s); while (l.length && pris.has(l.at(-1)[1])) l.pop(); if (l.length) { const [t, i] = l.pop(); pris.add(i); pile.push([t, [i, s]]); } else { pile.pop(); if (par) ordre.push(par); } }
  ordre.reverse(); const ligne = []; for (const [i, s] of ordre) { const y = tous[i], l = y.a === s && (y.a !== y.b || !ligne.length || distance(ligne.at(-1), y.l[0]) <= distance(ligne.at(-1), y.l.at(-1))) ? y.l : [...y.l].reverse(); ligne.push(...(ligne.length && distance(ligne.at(-1), l[0]) < 1 ? l.slice(1) : l)); }
  return { ligne, vu: m, refait: x.m };
}
// Rend la marche, en plusieurs bouts s'il reste des trous ; `manque` : ce qu'elle ne couvre pas ; `refait` : ce qu'elle fait deux fois. En mètres.
export function raccorder(lignes) {
  const l = lignes.filter(x => x.length > 1), tout = total(l); if (!l.length) return { lignes: [], manque: 0, refait: 0 }; if (l.length === 1) return { lignes: l, manque: 0, refait: 0 };
  const g = l.length > 600 ? [] : groupes(reseau(l).arcs), t = g.length ? tourner(g[0]) : null; if (t && t.vu > .97 * tout) return { lignes: [t.ligne], manque: 0, refait: t.refait };
  const s = enchainer(l), bords = new Set(l.flatMap(x => [String(x[0]), String(x.at(-1))])), bouts = [[s[0]]]; for (let i = 1; i < s.length; i++) { if (distance(s[i - 1], s[i]) > 30 && bords.has(String(s[i - 1])) && bords.has(String(s[i])) && !l.some(x => x.length === 2 && x.map(String).includes(String(s[i])) && x.map(String).includes(String(s[i - 1])))) bouts.push([]); bouts.at(-1).push(s[i]); }
  const suite = bouts.filter(x => x.length > 1), vu = total(suite); return t && t.vu >= vu ? { lignes: [t.ligne], manque: tout - t.vu, refait: t.refait } : { lignes: suite, manque: Math.max(0, tout - vu), refait: 0 };
}
