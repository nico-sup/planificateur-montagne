// Portions délicates : chemin peu décrit sur la carte, ou difficile. Pour chacune, par où passer si ça ne passe pas,
// depuis le carrefour où l'on se trouve : on redescend vers un sentier connu et on remonte rejoindre la trace au prochain lieu nommé.
import { mesurer, seuilVallee } from './planner.js';
import { cadreDe, cumul, denivele, distance, duree, presDe } from './geo.js';
import { serrer } from './bis.js';
import { fiabilite } from './reseau.js';
import { decouper, juger } from './sections.js';
const GRAVES = a => a.grave && !/long|raide|ecart/.test(a.code), COURT = 40, TROU = 150, PRES = { refuge: 200, cabane: 150, col: 200, gite: 200, village: 300, lac: 250 }, RANG = { refuge: 0, col: 1, cabane: 2, gite: 3, village: 4, lac: 5 };
// Fiabilité et difficulté d'un tronçon, sans reconstruire sa trace.
const juge = (r, i, hiver) => { const a = r.aretes[i], t = r.voies[a.v], q = { fiable: fiabilite(t, a.pmax), pente: Math.round(a.pmax), raide: a.raide, expose: a.expose, glacier: a.glacier, delicat: a.delicat, m: a.m }; return { t, q, j: juger(t, q, hiver) }; };
const risque = (q, j) => q.fiable === 0 || j.n >= 2;
// Poids de la recherche, où tout tronçon douteux ou difficile compte triple : le détour passe par des sentiers mieux connus que ce qu'il évite.
function doux(zone, c) {
  if (zone.doux?.c === c) return zone.doux; const r = zone.reseau, w = zone.poids?.c === c ? zone.poids.w : r.poids(c, seuilVallee(zone)), hiver = c.saison === 'hiver', dir = Float64Array.from(w.dir), inv = Float64Array.from(w.inv), niv = new Uint8Array(r.aretes.length);
  for (let i = 0; i < r.aretes.length; i++) if (dir[i] < Infinity || inv[i] < Infinity) { const x = juge(r, i, hiver); niv[i] = x.j.n; if (risque(x.q, x.j)) { dir[i] *= 3; inv[i] *= 3; } }
  return zone.doux = { c, w: { dir, inv }, niv };
}
// Découpe la journée en portions délicates. Coupées aux lieux nommés : le col atteint, la suite se juge à part.
export function portions(bouts, m, coupes = []) {
  const l = []; bouts.forEach((b, i) => { if (!risque(b.q, b.j)) return; const p = l.at(-1); if (p && m[i] - m[p.i1 + 1] < TROU && !coupes.some(x => x > m[p.i1 + 1] - 60 && x < m[i] + 60 && x > m[p.i0] + 60)) p.i1 = i; else l.push({ i0: i, i1: i }); });
  return l.flatMap(p => { const o = []; let a = p.i0; for (let i = p.i0 + 1; i <= p.i1; i++) if (coupes.some(x => Math.abs(x - m[i]) < 60) && m[i] - m[a] > 60 && m[p.i1 + 1] - m[i] > 60) { o.push({ i0: a, i1: i - 1 }); a = i; } o.push({ i0: a, i1: p.i1 }); return o; });
}
export function contourner(p, zone, c, memo = new Map()) {
  const r = zone.reseau; if (!r) return; const { w, niv } = doux(zone, c), hiver = c.saison === 'hiver', bout = s => { const a = r.aretes[Math.abs(s) - 1]; return s > 0 ? [a.de, a.a] : [a.a, a.de]; };
  for (const e of p.etapes) {
    const ch = e.chemin; if (!ch?.length || !e.sections?.length) continue; const noeuds = [bout(ch[0])[0], ...ch.map(s => bout(s)[1])], m = [0]; for (const s of ch) m.push(m.at(-1) + r.aretes[Math.abs(s) - 1].m);
    const D = cumul(e.coords), f = m.at(-1) / D.at(-1), km = v => +(v / f / 1000).toFixed(2), max = (e.km + e.dplus / 100) * 2.1 + 12, bouts = ch.map(s => juge(r, Math.abs(s) - 1, hiver)), noms = e.sections.map(s => ({ m: (s.km0 + s.km) * 1000 * f, nom: s.nom, type: s.lieu })).filter(x => x.nom);
    e.doutes = portions(bouts, m, noms.filter(x => ['col', 'refuge', 'cabane', 'sommet'].includes(x.type)).map(x => x.m)).map(({ i0, i1 }) => {
      const l = bouts.slice(i0, i1 + 1), long = Math.round(m[i1 + 1] - m[i0]), part = g => l.reduce((a, b) => a + (g(b) ? b.q.m : 0), 0), n = Math.max(...l.map(b => b.j.n)), pont = l.some(b => b.t.bridge && b.t.bridge !== 'no');
      const o = { km0: km(m[i0]), km1: km(m[i1 + 1]), m: long, flou: Math.round(part(b => b.q.fiable === 0)), dur: Math.round(part(b => b.j.n >= 2)), n, estime: l.filter(b => b.j.n === n).every(b => b.j.estime), pour: [...new Set([...(pont ? ['pont ou passerelle'] : []), ...l.flatMap(b => b.j.raisons)])].slice(0, 3) };
      if (long < COURT && !pont && n < 3) return { ...o, court: true };
      return { ...o, detour: chercher(i0, i1, Math.max(1, n)) };
    });
    // Le lieu nommé qui suit la portion, sinon la fin de la journée.
    function chercher(i0, i1, nMax) {
      const suite = noms.find(x => x.m > m[i1 + 1] - 90), pres = suite ? m.reduce((b, v, i) => (i > i1 && Math.abs(v - suite.m) < Math.abs(m[b] - suite.m) ? i : b), i1 + 1) : ch.length, essais = [pres, ch.length].filter((v, i, a) => a.indexOf(v) === i).map(but => { const d = detour(i0, i1, but); if (!d || d.n <= nMax) return d; const doux = detour(i0, i1, but, nMax); return doux || Object.assign(d, { plusDur: true }); }).filter(Boolean).sort((a, b) => !!a.plusDur - !!b.plusDur); if (!essais.length) return null;
      // Rejoindre la trace au plus tôt. Sauf si continuer par les sentiers connus est à la fois plus court et plus sûr : le reste délicat de la trace est évité aussi.
      const [a, b] = essais; return b && !b.plusDur === !a.plusDur && (b.heures < a.heures - .15 || (a.heures > 10 && b.heures < a.heures - 1)) ? b : a;
    }
    function detour(i0, i1, but, nMax = 9) {
      const cle = [nMax, but - i1, ...ch.slice(i0, but)].join(); let x = memo.get(cle);
      if (x === undefined) { const fermes = new Set(ch.slice(i0, i1 + 1).map(s => Math.abs(s) - 1)), clos = { has: i => fermes.has(i) || niv[i] > nMax || r.voies[r.aretes[i].v].trail_visibility === 'no' }; memo.set(cle, x = noeuds[i0] === noeuds[but] ? null : mesurerDetour(r.chemin(r.essai(noeuds[i0], w, max, clos, noeuds[but], Infinity), noeuds[but]), ch.slice(i1 + 1, but))); }
      if (!x) return null; const { via, reste, ...d } = x; const joint = but - reste, a0 = D.findIndex(v => v >= m[i0] / f - 1), b0 = D.findIndex(v => v >= m[joint] / f - 1), z = e.coords.slice(a0, (b0 < 0 ? D.length - 1 : b0) + 1).map(q => q[2]), ote = denivele(z.length ? z : [0]), kmOte = (m[joint] - m[i0]) / f / 1000, h = duree(kmOte, ote.plus, c.rythme);
      // Demi-tour : ce qu'on refait en arrière sur la trace avant de la quitter.
      let a = 0; while (a < via.length && a < i0 && via[a] === -ch[i0 - 1 - a]) a++; const arrivee = noms.find(y => Math.abs(y.m - m[joint]) < 150);
      return Object.defineProperty({ ...d, retour: a ? km(m[i0] - m[i0 - a]) : 0, km1: km(m[joint]), rejoint: arrivee?.nom || null, saute: noms.filter(y => ['col', 'refuge', 'cabane', 'sommet', 'lac'].includes(y.type) && y.m > m[i0] + 150 && y.m < m[joint] - 150 && !d.pas.some(q => q.nom === y.nom)).map(y => y.nom), dkm: +(d.km - kmOte).toFixed(1), ddplus: d.dplus - ote.plus, dh: +(d.duree - h).toFixed(2), heures: +(e.heures + d.duree - h).toFixed(2) }, 'fil', { value: { cle, i0, joint } });
    }
    // Le détour, mesuré une fois pour toutes : les propositions partagent souvent les mêmes journées.
    function mesurerDetour(l, apres) {
      if (!l?.length) return null; let b = 0; while (b < l.length && b < apres.length && l.at(-1 - b) === apres.at(-1 - b)) b++; const via = l.slice(0, l.length - b); if (!via.length) return null;
      const x = r.trace(via), v = mesurer([e.points[0], e.points.at(-1)], { coords: x.coords, segments: x.segments, qualite: x.qualite }, zone, c); if (v.alertes.some(GRAVES)) return null;
      const q = x.qualite.map((q, i) => ({ q, j: juger(x.segments[i].tags, q, hiver) })), n = Math.max(...q.map(y => y.j.n)), k = cadreDe(x.coords), pres = zone.lieux.filter(y => y.nom && PRES[y.type] && presDe(y.coord, x.coords, PRES[y.type], k)).map(y => { let i = 0, m = Infinity; x.coords.forEach((q, j) => { const v = distance(q, y.coord); if (v < m) { m = v; i = j; } }); return { nom: y.nom.split(/ [\/(]/)[0].trim(), type: y.type, i }; }), d = cumul(x.coords);
      // Chaque montée et chaque descente finit à un lieu connu, même s'il est un peu à l'écart : c'est lui qu'on cherche des yeux.
      const pas = decouper({ coords: x.coords, segments: x.segments, qualite: x.qualite, heures: v.heures, points: [] }, zone.lieux, zone.spots || [], hiver).map(s => { const l = s.nom ? null : pres.filter(y => Math.abs(d[y.i] - d[s.i1]) < 700).sort((a, b) => RANG[a.type] - RANG[b.type] || Math.abs(d[a.i] - d[s.i1]) - Math.abs(d[b.i] - d[s.i1]))[0]; return { type: s.type, nom: s.nom || l?.nom || null, ...(l ? { pres: true } : {}), km: s.km, dplus: s.dplus, dmoins: s.dmoins, z1: s.z1, n: s.niveau }; });
      return { via, reste: b, trace: serrer(x.coords), km: +v.km.toFixed(2), dplus: v.dplus, dmoins: v.dmoins, duree: +v.heures.toFixed(2), pas, n, estime: q.filter(y => y.j.n === n).every(y => y.j.estime), flou: Math.round(q.reduce((s, y) => s + (y.q.fiable === 0 ? y.q.m : 0), 0)), alertes: v.alertes.filter(y => !/long|raide|ecart|court/.test(y.code)).map(y => y.texte) };
    }
  }
}
// Le même calcul, pour prendre le détour dès maintenant : la journée entière en tronçons, sans le demi-tour devenu inutile.
export function ligneDetour(e, zone, c, km0) {
  const memo = new Map(), q = { ...e, doutes: undefined }; contourner({ etapes: [q] }, zone, c, memo); const x = q.doutes?.find(y => Math.abs(y.km0 - km0) < .06 && y.detour); if (!x?.detour) return null;
  const { cle, i0, joint } = x.detour.fil, l = []; for (const s of [...e.chemin.slice(0, i0), ...memo.get(cle).via, ...e.chemin.slice(joint)]) if (l.at(-1) === -s) l.pop(); else l.push(s);
  return l.length ? l : null;
}
// La portion sous le doigt, ou celle qui arrive.
export const portionA = (e, km, marge = .06) => (e.doutes || []).filter(x => km >= x.km0 - marge && km <= x.km1 + marge).sort((a, b) => ecartA(a, km) - ecartA(b, km) || b.m - a.m)[0] || null;
const ecartA = (x, km) => Math.max(0, x.km0 - km, km - x.km1);
// Les montées et descentes d'affilée ne font qu'une consigne : « descends au refuge, en passant par la bergerie ».
export function consignes(d) {
  const l = []; for (const p of d.pas) { const q = l.at(-1); if (q && q.type === p.type && p.type !== 'traversee') { if (q.nom) q.par.push(q.nom); Object.assign(q, { nom: p.nom, pres: p.pres, z1: p.z1, km: q.km + p.km, dplus: q.dplus + p.dplus, dmoins: q.dmoins + p.dmoins, n: Math.max(q.n ?? 0, p.n ?? 0) }); } else l.push({ ...p, par: [] }); }
  return l;
}
// Ce qui rend la portion délicate, en clair.
export function pourquoi(x) {
  const l = []; if (x.flou > x.m * .3) l.push('Chemin peu décrit sur la carte : tracé, balisage et état à confirmer'); if (x.dur) l.push(x.pour.filter(p => p !== 'pont ou passerelle').length ? x.pour.filter(p => p !== 'pont ou passerelle').join(', ') : 'terrain raide ou exposé'); if (x.pour.includes('pont ou passerelle')) l.push('un pont ou une passerelle, qui peut manquer après une crue');
  const t = l.join('. ').replace(/\. ./g, y => y.toUpperCase()); return t ? `${t[0].toUpperCase()}${t.slice(1)}.` : '';
}
