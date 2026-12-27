// Plans B, jour par jour : éviter le point haut, s'arrêter dans un autre refuge, redescendre vers une route.
// Mêmes interdits que la trace principale : un plan B n'est jamais un raccourci moins sûr.
import { accesPossibles, mesurer, nuitsPossibles, seuilVallee } from './planner.js';
import { jourDe } from './calendrier.js';
import { abrite, couchage, fermeLe, places } from './toit.js';
const POSSIBLES = [['bas', 'Éviter le point haut'], ['refuge', 'S’arrêter plus tôt'], ['sortie', 'Quitter la montagne']];
const dateDuJour = (date, t, j) => (date ? new Date(Date.parse(`${date}T12:00:00Z`) + jourDe(t, j) * 864e5).toISOString().slice(0, 10) : '');
// Les dates peuvent changer après la recherche : chaque refuge de repli est revérifié pour son jour.
export function daterPlansB(t, date) { (t.planB || []).forEach((l, j) => l.forEach(b => { if (b.type !== 'refuge') return; if (fermeLe(b.point, dateDuJour(date, t, j))) b.ferme = true; else delete b.ferme; })); }
export function plansB(p, zone, c) {
  const r = zone.reseau; if (!r) return null;
  const w = zone.poids?.c === c ? zone.poids.w : r.poids(c, seuilVallee(zone)), fuite = r.poids(c, 0), noms = new Map(); for (const l of zone.lieux) if (r.noeudDe.has(l.id)) { const n = r.noeudDe.get(l.id); if (!noms.has(n)) noms.set(n, []); noms.get(n).push(l); }
  const toits = new Set([...nuitsPossibles(zone, c.mode === 'tente' ? 'mixte' : c.mode, 9, c.saison === 'hiver', 1, '', true), ...zone.lieux.filter(l => l.type === 'cabane' && abrite(l))].map(l => l.id)), routes = new Set(accesPossibles(zone, c, true).filter(l => !l.sansRoute).map(l => l.id)); // en hiver, ni parking ni route d'altitude : ils sont souvent sous la neige
  return p.etapes.map((e, j) => {
    const ch = e.chemin || [], jour = dateDuJour(c.date, p, j), out = [], dire = (type, l, points, km0, texte) => { const t = r.trace(l), m = mesurer(points, { coords: t.coords, segments: t.segments, qualite: t.qualite }, zone, c); if (m.alertes.some(a => a.grave && !/long|raide|ecart/.test(a.code))) return false; out.push({ type, jour: j + 1, nom: texte(m), coords: t.coords, km: m.km, dplus: m.dplus, dmoins: m.dmoins, heures: m.heures, max: m.max, km0, vers: points.at(-1).nom, alertes: m.alertes.filter(a => !/long|raide|ecart|court/.test(a.code)) }); return true; };
    if (!ch.length) return out;
    const sens = s => { const a = r.aretes[Math.abs(s) - 1]; return s > 0 ? [a.de, a.a] : [a.a, a.de]; }, noeuds = [sens(ch[0])[0], ...ch.map(s => sens(s)[1])], de = noeuds[0], fin = noeuds.at(-1), A = e.points[0], B = e.points.at(-1), haut = s => r.aretes[Math.abs(s) - 1].zmax, sansTrace = i => r.voies[r.aretes[i].v].trail_visibility === 'no', sommet = Math.max(...ch.map(haut)), bouts = Math.max(r.aretes[Math.abs(ch[0]) - 1].point(0)[2], A.alt || 0, B.alt || 0);
    // 1. Même arrivée sans le point haut : on ferme tout ce qui monte à moins de 120 m du sommet du jour.
    if (de !== fin && sommet - bouts > 150) for (const marge of [250, 120]) {
      const plafond = Math.max(bouts + 20, sommet - marge), ferme = { has: i => sansTrace(i) || r.aretes[i].zmax > plafond };
      const l = r.chemin(r.essai(de, w, (e.km + e.dplus / 100) * 1.9, ferme, fin, Infinity), fin);
      if (l?.length && dire('bas', l, [A, B], 0, m => `Sans dépasser ${m.max.toLocaleString('fr-FR')} m, au lieu de ${Math.round(e.max).toLocaleString('fr-FR')} m`)) break;
    }
    // Ligne haute choisie, ou passage sans trace au sol : le chemin du bas reste toujours proposé.
    if (de !== fin && !out.length && (e.ligne?.prise || e.alertes.some(a => a.code === 'sanstrace'))) { const l = r.chemin(r.essai(de, w, (e.km + e.dplus / 100) * 2.2, { has: sansTrace }, fin, Infinity), fin); if (l?.length && l.join() !== ch.join()) dire('bas', l, [A, B], 0, m => `Par le chemin du bas, ${m.max.toLocaleString('fr-FR')} m au plus haut`); }
    // 2 et 3. Depuis plusieurs points du chemin, l'abri et la route les plus proches.
    const cumul = [0]; for (const s of ch) cumul.push(cumul.at(-1) + r.aretes[Math.abs(s) - 1].m); const total = cumul.at(-1), a = f => { let k = 0; while (k < cumul.length - 1 && cumul[k] < total * f) k++; return k; };
    const cherche = (type, ids, texte) => { let mieux = null; for (const k of [...new Set([.3, .5, .7].map(a))]) { const n = noeuds[k], reste = (total - cumul[k]) / 1000 + 4, t = r.essai(n, fuite, Math.min(14, reste * 1.6)); let gagnant = null; for (const [x, ls] of noms) if (t.cout[x] < Infinity && x !== de && x !== fin) for (const l of ls) if (ids.has(l.id) && l.id !== A.id && l.id !== B.id && !(type === 'refuge' && fermeLe(l, jour))) { const cout = t.cout[x] + Math.abs(k / cumul.length - .5) + (l.type === 'cabane' ? 2 : 0) + (type === 'refuge' && (l.doute || !couchage(l, c.personnes)) ? 3 : 0); if (!mieux || cout < mieux.cout) mieux = gagnant = { cout, l, k, x }; } if (gagnant) gagnant.ch = r.chemin(t, gagnant.x); }
      if (!mieux) return; const l = mieux.ch, nom = mieux.l.nom, km0 = cumul[mieux.k] / 1000; if (!l) return;
      if (!l.length) out.push({ type, jour: j + 1, nom: texte(nom), coords: [], km: 0, dplus: 0, dmoins: 0, heures: 0, max: mieux.l.alt, km0, vers: nom, point: mieux.l, garde: mieux.l.type !== 'cabane', alertes: [] }); else if (!dire(type, l, [{ ...mieux.l, nom: 'sur le chemin', coord: r.trace(l).coords[0] }, mieux.l], km0, () => texte(nom))) return; else out.at(-1).point = mieux.l; if (type === 'refuge') { out.at(-1).garde = mieux.l.type !== 'cabane'; if (!couchage(mieux.l, c.personnes)) out.at(-1).petit = places(mieux.l, c.personnes); if (mieux.l.doute) out.at(-1).doute = true; } };
    cherche('refuge', toits, n => n); cherche('sortie', routes, n => n);
    return out;
  });
}
// Texte court d'un plan B de refuge ou de route.
export const TITRES = Object.fromEntries(POSSIBLES);
