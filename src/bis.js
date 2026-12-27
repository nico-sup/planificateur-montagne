// Chemins bis : pour chaque passage de la journée, par où passer s'il est fermé.
// Mêmes interdits que la trace principale. Sans contournement sûr, on le dit : demi-tour.
import { mesurer, seuilVallee } from './planner.js';
import { juger } from './sections.js';
import { cumul, denivele, distance, heures as enHeures } from './geo.js';
const GRAVES = a => a.grave && !/long|raide|ecart/.test(a.code), RANG = { col: 0, refuge: 1, cabane: 2, lac: 3, sommet: 4 };
// Tracé compact : écarts successifs en base 32. Dix fois plus léger qu'une liste de points, pour garder les bis sans réseau.
export function serrer(coords) { let s = '', p = [0, 0, 0]; for (const c of coords) { const q = [Math.round(c[0] * 1e5), Math.round(c[1] * 1e5), Math.round(c[2] || 0)]; for (let i = 0; i < 3; i++) { let v = q[i] - p[i]; v = v < 0 ? ~(v << 1) : v << 1; while (v >= 32) { s += String.fromCharCode((32 | (v & 31)) + 63); v >>>= 5; } s += String.fromCharCode(v + 63); } p = q; } return s; }
export function ouvrir(s) { const l = [], p = [0, 0, 0]; for (let i = 0; i < s.length;) { for (let k = 0; k < 3; k++) { let v = 0, d = 0, b; do { b = s.charCodeAt(i++) - 63; v |= (b & 31) << d; d += 5; } while (b >= 32); p[k] += v & 1 ? ~(v >>> 1) : v >>> 1; } l.push([p[0] / 1e5, p[1] / 1e5, p[2]]); } return l; }
export function cheminsBis(p, zone, c, memo = new Map()) {
  const r = zone.reseau; if (!r) return; const w = zone.poids?.c === c ? zone.poids.w : r.poids(c, seuilVallee(zone)), hiver = c.saison === 'hiver', bouts = s => { const a = r.aretes[Math.abs(s) - 1]; return s > 0 ? [a.de, a.a] : [a.a, a.de]; };
  for (const e of p.etapes) {
    const ch = e.chemin; if (!ch?.length || !e.sections?.length) continue;
    // Une même journée revient souvent d'une proposition à l'autre : ses chemins bis aussi.
    const cleJour = `${e.sections.length}|${ch.join()}`, deja = memo.get(cleJour); if (deja) { e.sections.forEach((s, i) => { delete s.demi; Object.assign(s, deja[i]); }); continue; }
    const noeuds = [bouts(ch[0])[0], ...ch.map(s => bouts(s)[1])], fin = noeuds.at(-1), m = [0]; for (const s of ch) m.push(m.at(-1) + r.aretes[Math.abs(s) - 1].m); const tot = m.at(-1), f = tot / cumul(e.coords).at(-1), base = (e.km + e.dplus / 100) * 2.1 + 3, voies = new Map(), mesures = new Map(), sur = v => +(v / f / 1000).toFixed(2);
    // Le bout de chemin qui remplace le passage : tracé, niveau, lieux traversés. Partagé quand plusieurs passages ont le même bis.
    const voie = part => { const cle = part.join(); if (voies.has(cle)) return voies.get(cle); const x = r.trace(part), niv = x.qualite.map((q, i) => juger(x.segments[i].tags, q, hiver)), n = Math.max(...niv.map(q => q.n)), b = x.coords.reduce((s, q) => [Math.min(s[0], q[0]), Math.min(s[1], q[1]), Math.max(s[2], q[0]), Math.max(s[3], q[1])], [180, 90, -180, -90]), vus = new Set();
      const via = zone.lieux.filter(q => RANG[q.type] != null && q.nom && q.coord[0] > b[0] - .003 && q.coord[0] < b[2] + .003 && q.coord[1] > b[1] - .002 && q.coord[1] < b[3] + .002 && Math.min(...e.coords.map(y => distance(y, q.coord))) > 150 && Math.min(...x.coords.map(y => distance(y, q.coord))) < 130).sort((q, y) => RANG[q.type] - RANG[y.type]).filter(q => !vus.has(q.nom) && vus.add(q.nom)).slice(0, 2).map(q => q.nom.split(/ [\/(]/)[0].trim());
      const o = { trace: serrer(x.coords), n, estime: niv.filter(q => q.n === n).every(q => q.estime), via }; voies.set(cle, o); return o; };
    const mesure = l => { const cle = l.join(); if (!mesures.has(cle)) { const t = r.trace(l); mesures.set(cle, mesurer([e.points[0], e.points.at(-1)], { coords: t.coords, segments: t.segments, qualite: t.qualite }, zone, c)); } return mesures.get(cle); };
    // `k` : le carrefour d'où l'on repart. 0 : on le sait dès le matin. Plus loin : on le découvre devant la barrière, et on revient d'abord sur ses pas.
    const D = cumul(e.coords), essayer = (fermes, k, tout, barriere = 0, ke = 0, tient = false) => {
      if (!fermes.size || noeuds[k] === fin) return null; const clos = { has: i => fermes.has(i) || r.voies[r.aretes[i].v].trail_visibility === 'no' }; let l = r.chemin(r.essai(noeuds[k], w, base, clos, fin, Infinity), fin); if (!l?.length) return null;
      // Un autre accès au même col ou au même refuge vaut mieux qu'un raccourci qui saute la suite de la journée, s'il reste raisonnable et sans aller-retour.
      const but = noeuds[ke]; if (tient && ke > k && but !== fin && !l.some(s => bouts(s)[1] === but)) { const x = r.chemin(r.essai(noeuds[k], w, base, clos, but, Infinity), but), y = x?.length ? [...x, ...ch.slice(ke)] : null; if (y && !y.slice(x.length).some(s => clos.has(Math.abs(s) - 1)) && r.repete(y) < 300) { const v = mesure([...ch.slice(0, k), ...y]); if (!v.alertes.some(GRAVES) && v.km + v.dplus / 100 <= (e.km + e.dplus / 100) * 1.35 + 2) l = y; } }
      const v = mesure([...ch.slice(0, k), ...l]); if (v.alertes.some(GRAVES)) return null; let a = 0, depart = k; if (k) while (a < l.length && a < k && l[a] === -ch[k - 1 - a]) a++; else while (a < l.length && l[a] === ch[a]) a++; depart = k ? k - a : a;
      let b = 0; while (b < Math.min(l.length - a, ch.length - depart) && l.at(-1 - b) === ch.at(-1 - b)) b++; const part = l.slice(a, l.length - b); if (!part.length) return null;
      // La barrière est au début du passage, souvent bien après le dernier carrefour : ce bout se fait à l'aller et au retour.
      let km = v.km, plus = v.dplus, h = v.heures; const trop = k ? barriere - m[k] / f : 0; if (trop > 20) { const z = e.coords.filter((_, i) => D[i] >= m[k] / f && D[i] <= barriere).map(q => q[2]), x = z.length > 1 ? denivele(z, 6) : { plus: 0, moins: 0 }; km += 2 * trop / 1000; plus += x.plus + x.moins; h += (2 * trop / 1000 + (x.plus + x.moins) / 100) * e.heures / Math.max(1, e.km + e.dplus / 100); }
      return { voie: voie(part), km0: sur(m[depart]), km1: sur(m[ch.length - b]), retour: k ? +Math.max(0, barriere / 1000 - sur(m[depart])).toFixed(2) : 0, dkm: +(km - e.km).toFixed(1), dplus: plus - e.dplus, dh: +(h - e.heures).toFixed(2), heures: +h.toFixed(2), alertes: v.alertes.filter(q => !/long|raide|ecart|court/.test(q.code)).map(q => q.texte), tout };
    };
    for (const s of e.sections) {
      const dedans = (a, b) => { const o = new Set(); ch.forEach((x, i) => { const mi = (m[i] + m[i + 1]) / 2; if (mi >= a * f && mi <= b * f) o.add(Math.abs(x) - 1); }); return o; }, a = s.km0 * 1000, b = a + s.km * 1000, entier = dedans(a, b), dur = new Set();
      // D'abord tout le passage fermé : le bis marche où que soit la barrière. Sinon, seulement sa partie délicate.
      for (const q of s.points) for (const i of dedans(q.km0 * 1000 - 30, q.km1 * 1000 + 30)) dur.add(i); if (!dur.size) for (const i of dedans(a + (b - a) * .3, b - (b - a) * .3)) dur.add(i);
      let k = 0; while (k < ch.length - 1 && m[k + 1] <= a * f + 60) k++; let ke = k + 1; while (ke < ch.length && m[ke] < b * f - 60) ke++; const tient = ['col', 'refuge', 'cabane', 'sommet', 'lac'].includes(s.lieu) || !!s.nom, deux = (fermes, tout) => { const x = essayer(fermes, 0, tout, 0, ke, tient); if (!x) return false; s.bis = x; const y = s.km0 - x.km0 > .3 && k ? essayer(fermes, k, tout, a, ke, tient) : null; if (y) s.demi = y; return true; };
      delete s.demi; s.bis = null; if (!deux(entier, true)) deux(dur, false);
    }
    memo.set(cleJour, e.sections.map(({ bis, demi }) => (demi ? { bis, demi } : { bis })));
  }
}
// La journée entière par le chemin bis, demi-tour compris, pour l'envoyer sur une montre.
export function traceBis(e, b) { const d = cumul(e.coords), i = v => { let k = 0; while (k < d.length - 1 && d[k] < v * 1000 - 5) k++; return k; }, i0 = i(b.km0), i1 = i(b.km1), ir = i(b.km0 + b.retour); return [...e.coords.slice(0, ir + 1), ...(b.retour ? e.coords.slice(i0, ir).reverse() : []), ...ouvrir(b.voie.trace), ...e.coords.slice(i1)]; }
const k1 = v => v.toFixed(1).replace('.', ','), signe = (v, texte) => (v > 0 ? `+${texte}` : v < 0 ? `−${texte}` : `±${texte}`), duree = h => { const m = Math.round(Math.abs(h) * 12) * 5; return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}` : `${m} min`; };
export function direBis(b, s) {
  return { ou: b.voie.via.length ? `Par ${b.voie.via.join(' et ')}` : 'Par un autre sentier', ecart: `${signe(b.dkm, `${k1(Math.abs(b.dkm))} km`)}, ${signe(b.dplus, `${Math.abs(b.dplus).toLocaleString('fr-FR')} m de montée`)}, ${signe(b.dh, duree(b.dh))}, soit ${enHeures(b.heures)} de marche`, quand: b.retour > .1 ? `Demi-tour de ${k1(b.retour)} km, jusqu’au km ${k1(b.km0)}` : b.km0 < .15 ? 'Chemin différent dès le départ' : `À quitter au km ${k1(b.km0)}`, limite: [b.heures > 10 && 'Trop long pour une seule journée : reviens dormir au point de départ du jour ou au plan B', !b.tout && 'Évite la partie la plus délicate, pas tout le passage'].filter(Boolean) };
}
