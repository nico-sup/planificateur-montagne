// Plusieurs vraies lignes entre deux endroits, et pas seulement la moins fatigante.
// Un tronçon « porteur » est le meilleur choix à la fois en venant du départ et en allant vers l'arrivée. Une suite de tronçons porteurs
// donne une ligne qui se tient toute seule : un autre col, un autre vallon, jamais un détour gratuit.
import { cumul, distance, distanceLigne } from './geo.js';
export function autresLignes(r, de, a, w, { combien = 6, ecart = 1.45, max = 240 } = {}) {
  const opt = r.essai(de, w, max, null, a).cout[a]; if (de === a || !(opt < Infinity)) return [];
  const limite = opt * ecart + 1, A = r.depuis(de, w, limite), B = r.depuis(a, { dir: w.inv, inv: w.dir }, limite), suite = new Map(), prix = s => (s > 0 ? w.dir : w.inv)[Math.abs(s) - 1], fin = s => { const e = r.aretes[Math.abs(s) - 1]; return s > 0 ? e.a : e.de; };
  r.aretes.forEach((e, i) => { for (const s of [i + 1, -i - 1]) { const u = s > 0 ? e.de : e.a, v = s > 0 ? e.a : e.de; if (A.par[v] === s && B.par[u] === -s && A.cout[u] + prix(s) + B.cout[v] < limite) suite.set(u, s); } });
  const milieux = new Set([...suite.values()].map(fin)), l = [];
  for (const u of suite.keys()) if (!milieux.has(u)) { let v = u, m = 0; while (suite.has(v)) { const s = suite.get(v); m += prix(s); v = fin(s); } l.push({ v, m, k: A.cout[u] + m + B.cout[v] }); }
  l.sort((x, y) => y.m - (y.k - opt) * .6 - (x.m - (x.k - opt) * .6));
  const gardes = []; for (const p of l) {
    if (gardes.length >= combien) break; if (gardes.length && p.m < 1.5) continue;
    const un = r.chemin(A, p.v), deux = r.chemin(B, p.v); if (!un || !deux) continue; const ch = [...un, ...deux.reverse().map(s => -s)]; if (ch.length && r.repete(ch) <= 200 && differe(r, ch, gardes)) gardes.push(ch);
  }
  return gardes;
}
// Une autre ligne, c'est au moins 4 km ailleurs, ou un quart d'une étape courte.
export function differe(r, ch, autres) {
  const m = r.longueur(ch), mini = Math.min(4000, m * .25);
  return autres.every(q => { const la = new Set(q.map(Math.abs)); let ici = 0; for (const s of ch) if (!la.has(Math.abs(s))) ici += r.aretes[Math.abs(s) - 1].m; return ici >= mini; });
}
// Cols, sommets et lacs traversés, dans l'ordre de la marche.
const RANG = { col: 0, sommet: 1, lac: 2 }, PRES = { col: 130, sommet: 130, lac: 260 };
export function nomsSur(coords, zone) {
  const lon = coords.map(q => q[0]), lat = coords.map(q => q[1]), cadre = [Math.min(...lon) - .004, Math.min(...lat) - .003, Math.max(...lon) + .004, Math.max(...lat) + .003], d = cumul(coords), l = [];
  for (const x of [...zone.lieux, ...(zone.spots || [])]) {
    if (!x.nom || !(x.type in RANG)) continue; const [a, b] = x.coord; if (a < cadre[0] || a > cadre[2] || b < cadre[1] || b > cadre[3] || distanceLigne(x.coord, coords) > PRES[x.type]) continue;
    let m = Infinity, ou = 0; coords.forEach((q, i) => { const e = distance(q, x.coord); if (e < m) { m = e; ou = d[i]; } }); if (!l.some(y => y.nom === x.nom)) l.push({ nom: x.nom, type: x.type, alt: x.alt || 0, ou });
  }
  return l;
}
// Ce qui distingue une ligne des autres : deux ou trois noms qu'elle est seule à avoir, sinon ses plus hauts points.
export function distinguer(ligne, autres, combien = 3) {
  const la = new Set(autres.flatMap(l => l.map(x => x.nom))), seuls = ligne.filter(x => !la.has(x.nom)), tri = l => [...l].sort((a, b) => RANG[a.type] - RANG[b.type] || b.alt - a.alt), pris = tri(seuls).slice(0, combien); if (!pris.length) pris.push(...tri(ligne).slice(0, 2));
  return pris.sort((a, b) => a.ou - b.ou).map(x => x.nom);
}
