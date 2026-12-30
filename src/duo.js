// Deux chemins, un seul refuge : chaque jour, une version tranquille et une sportive, du même départ à la même arrivée. Calculs purs, écran dans src/duo-vue.js.
// Le séjour garde une seule trace par jour, `t.etapes[i]` : c'est elle qu'on suit, qu'on exporte et qu'on enregistre. L'autre version attend dans `t.duo`,
// complète (plans B, détours, spots), pour que l'échange marche aussi sans réseau.
import { retrouver } from './autres.js';
import { cheminsBis } from './bis.js';
import { contourner } from './doutes.js';
import { AUTRE, cleDe, duoDuJour } from './duo-garde.js';
import { ficheBase } from './fiche.js';
import { distance, distanceLigne } from './geo.js';
import { bilan, controler, hauteur, lignesPossibles, margeHaute, metresDe, seuilVallee } from './planner.js';
import { plansB } from './planb.js';
import { decouper, niveauJour, traits } from './sections.js';
import { colsFranchis, refugesAutour, situerSpots, spotsSurTrace } from './spots.js';
import { distinguer, nomsSur } from './variantes.js';

export const ECART_MIN = .5, ECART_PART = .1; // heures, et part de la journée tranquille : en dessous, ce sont deux chemins équivalents
export const PLUS_LONG = 1.5; // la sportive ne dépasse jamais une fois et demie la tranquille : le groupe se retrouve le soir
const leger = ({ segments, chemin, ...e }) => ({ ...e, coords: e.coords.map(c => [Math.round(c[0] * 1e5) / 1e5, Math.round(c[1] * 1e5) / 1e5, Math.round(c[2])]) });
const REDITE_MAX = 4000; // mètres déjà parcourus un autre jour, en plus de ceux de la trace actuelle
// Le niveau « très difficile » réunit T4, T5 et T6 : ici on les départage, sinon « tranquille » pourrait cacher le plus engagé des deux.
const niveau = e => { const n = niveauJour(e)?.n ?? 1, d = e.terrain?.difficulte; return n < 3 || !d ? n : metresDe(d, 6) > 30 ? 5 : metresDe(d, 5) > 30 ? 4 : 3; }, 
  sansGrave = e => !e.alertes.some(a => a.grave);

// Rend [tranquille, sportive], ou null si l'une n'est pas nettement plus facile que l'autre. Un chemin plus court mais plus dur n'est jamais « tranquille ».
export function ranger(a, b) {
  const na = niveau(a), nb = niveau(b), essai = (x, y, nx, ny) => { const h = y.heures - x.heures; return nx <= ny && y.heures <= x.heures * PLUS_LONG + .01 && (h >= Math.max(ECART_MIN, x.heures * ECART_PART) || (nx < ny && h >= -.01)); };
  return essai(a, b, na, nb) ? [a, b] : essai(b, a, nb, na) ? [b, a] : null;
}
// La trace actuelle est toujours l'une des deux. On classe les autres lignes permises par les critères, de la meilleure paire à la moins bonne.
export function classerPaires(e, autres, redite = () => 0) {
  return autres.flatMap(x => {
    if (!sansGrave(x)) return []; const p = ranger(e, x), revu = redite(x); if (!p || revu > REDITE_MAX) return []; const [t, s] = p;
    return [{ autre: x, mien: t === e ? 't' : 's', note: Math.min(.45, s.heures / t.heures - 1) + .12 * (niveau(s) > niveau(t)) + (s.max > t.max + 80 ? .1 : 0) - .1 * t.alertes.length - .15 * revu / 1000 - .2 * (x.terrain.sol.route || 0) / 1000 / Math.max(1, x.km) }];
  }).sort((a, b) => b.note - a.note);
}

// ---- Préparer ----
// Où les deux groupes se séparent et se retrouvent, d'après les tronçons partagés au début et à la fin.
export function ensemble(r, a, b, zone) {
  let i = 0, j = 0; const n = Math.min(a.length, b.length); while (i < n && a[i] === b[i]) i++; while (j < n - i && a.at(-1 - j) === b.at(-1 - j)) j++;
  const debut = r.longueur(a.slice(0, i)), fin = r.longueur(a.slice(a.length - j)), nom = ch => { if (!ch.length) return null; const p = r.trace(ch).coords.at(-1); return [...zone.lieux, ...(zone.spots || [])].filter(l => l.nom && ['col', 'refuge', 'cabane', 'lac', 'sommet', 'village'].includes(l.type)).map(l => [distance(l.coord, p), l.nom]).filter(x => x[0] < 200).sort((x, y) => x[0] - y[0])[0]?.[1] || null; };
  return { debut: Math.round(debut), fin: Math.round(fin), ou: debut > 300 ? nom(a.slice(0, i)) : null, retour: fin > 300 ? nom(a.slice(0, a.length - j)) : null };
}
// `envies` : les lieux demandés, pour dire si l'autre chemin en oublie un.
function perdusSur(t, i, x, envies) {
  return (t.envies || []).filter(v => v.ok && v.jour === i + 1 && !v.nuit).filter(v => { if (v.type === 'altitude') return x.max < v.voulu - 60; const l = envies?.lieux?.find(y => y.nom === v.nom)?.points || []; return l.length > 0 && !l.some(q => distanceLigne(q.coord, x.coords) < 400); }).map(v => v.nom);
}
export async function preparerDuo(zone, c, t, { fr = false, envies = null, suivre = () => {}, souffler = async () => {} } = {}) {
  const r = zone.reseau, hiver = c.saison === 'hiver', jours = [], cols = zone.lieux.filter(l => l.type === 'col'), gardes = []; r.situerCols(cols);
  for (const [i, brut] of t.etapes.entries()) {
    const e = brut.sections ? brut : { ...brut, sections: decouper(brut, zone.lieux, zone.spots || [], hiver) }; // sans portions, pas de niveau à comparer
    suivre(`Jour ${i + 1} sur ${t.etapes.length}`); await souffler(); const deja = duoDuJour(t, i), cle = cleDe(e), rien = raison => jours.push({ cle, raison }); if (deja?.autre) { jours.push(t.duo.jours[i]); gardes.push([i, null]); continue; }
    const a = retrouver(zone, e.points[0]), b = retrouver(zone, e.points.at(-1)), de = a && r.noeudDe.get(a.id), fin = b && r.noeudDe.get(b.id); if (!a || !b || !e.chemin?.length) { rien('carte'); continue; } if (de === fin) { rien('boucle'); continue; }
    // Les autres jours, et les seconds chemins déjà choisis : on évite d'y repasser, comme dans la recherche.
    const ailleurs = new Set(), noeuds = new Set(), kx = 111320 * Math.cos(r.py[de] * Math.PI / 180); for (const l of [...t.etapes.filter((_, j) => j !== i).map(x => x.chemin || []), ...gardes.map(x => x[1] || [])]) { for (const s of l) ailleurs.add(Math.abs(s) - 1); r.passer(l, noeuds); }
    for (const v of [...noeuds]) if ([de, fin].some(q => Math.hypot((r.px[v] - r.px[q]) * kx, (r.py[v] - r.py[q]) * 110570) <= 400)) noeuds.delete(v);
    const vus = Object.assign(new Set(ailleurs), { noeuds }), gene = l => r.dejaVu(l, ailleurs) + 700 * r.croise(l, vus), base = gene(e.chemin), lignes = lignesPossibles(zone, c, a, b, { combien: 10, premiere: e.chemin }).slice(1); for (const x of lignes) x.sections = decouper(x, zone.lieux, zone.spots || [], hiver);
    let fait = null; for (const { autre } of classerPaires(e, lignes, x => Math.max(0, gene(x.chemin) - base)).slice(0, 3)) {
      await souffler(); const v = { ...autre, points: [e.points[0], e.points.at(-1)], titre: e.titre, par: distinguer(nomsSur(autre.coords, zone), [nomsSur(e.coords, zone)]) }, x = (await controler({ etapes: [v] }, zone, c, fr)).etapes[0];
      x.sections = decouper(x, zone.lieux, zone.spots || [], hiver); const p = sansGrave(x) && ranger(e, x); if (!p) continue; // le second contrôle a le dernier mot
      if (x.segments) x.traits = traits(x, hiver); await souffler(); cheminsBis({ etapes: [x] }, zone, c); contourner({ etapes: [x] }, zone, c); x.doutes ??= []; await souffler();
      const seul = t.etapes.map((y, j) => (j === i ? x : { ...y, chemin: [] })), nuits = new Set(t.etapes.flatMap(y => y.points.map(q => q.id))), jour = l => l.map(q => ({ ...q, jour: i + 1 }));
      const s = situerSpots({ etapes: [x], spots: jour(spotsSurTrace([x], zone.spots || [])), cols: jour(colsFranchis([x], zone.lieux)), autour: jour(refugesAutour({ etapes: [x] }, zone.lieux)).filter(q => !nuits.has(q.id)) }, zone.lieux);
      fait = { cle, mien: p[0] === e ? 't' : 's', parIci: distinguer(nomsSur(e.coords, zone), [nomsSur(x.coords, zone)]), ensemble: ensemble(r, e.chemin, x.chemin, zone), autre: { e: leger(x), planB: plansB({ ...t, etapes: seul }, zone, c)?.[i] || [], spots: s.spots, cols: s.cols, autour: s.autour, perdus: perdusSur(t, i, x, envies) } }; gardes.push([i, autre.chemin]); break;
    }
    if (fait) jours.push(fait); else rien('seul');
  }
  const traces = [...t.etapes.map(e => e.coords), ...jours.flatMap(x => (x.autre ? [x.autre.e.coords] : []))];
  return { v: 1, seuil: seuilVallee(zone), marge: margeHaute(zone), cols: cols.filter(l => traces.some(q => q.some(p => Math.abs(p[1] - l.coord[1]) < .002 && Math.abs(p[0] - l.coord[0]) < .003))).map(({ nom, coord, alt }) => ({ type: 'col', nom, coord, alt })), jours };
}

// ---- Échanger ----
// Rend le séjour avec l'autre version ce jour-là. Celle qu'on quitte prend sa place, avec sa météo, ses photos et ses risques : on peut revenir sans réseau.
export function basculer(t, i, c, { fiche = null } = {}) {
  const x = duoDuJour(t, i); if (!x?.autre) return null; const n = x.autre, e = n.e, avant = t.etapes[i], ici = l => (l || []).filter(q => q.jour === i + 1), poser = (l, neufs) => [...(l || []).filter(q => q.jour <= i), ...(neufs || []), ...(l || []).filter(q => q.jour > i + 1)];
  const rang = i - (t.meteo?.premier || 0), point = t.meteo?.points?.[rang];
  const quitte = { e: leger(avant), planB: t.planB?.[i] || [], spots: ici(t.spots), cols: ici(t.cols), autour: ici(t.autour), perdus: (t.envies || []).filter(v => v.duo === i).map(v => v.nom), ...(t.photos?.[i] ? { photos: t.photos[i] } : {}), ...(t.risques?.etapes?.[i] ? { risques: t.risques.etapes[i] } : {}), ...(point ? { meteo: { lu: t.meteo.lu, point } } : {}), ...(fiche?.etapes?.[i] ? { texte: fiche.etapes[i] } : {}) };
  // Un lieu demandé que ce chemin ne voit pas : c'est dit, et il revient avec l'autre.
  const etapes = t.etapes.map((y, j) => (j === i ? e : y)), p = { ...t, etapes, planB: t.planB?.map((y, j) => (j === i ? n.planB || [] : y)), spots: poser(t.spots, n.spots), cols: poser(t.cols, n.cols), autour: poser(t.autour, n.autour) };
  if (t.envies) p.envies = t.envies.map(v => (v.ok && v.jour === i + 1 && n.perdus?.includes(v.nom) ? { ...v, ok: false, duo: i } : v.duo === i ? (({ duo, ...y }) => ({ ...y, ok: true }))(v) : v));
  const b = bilan(etapes, c, { lieux: t.duo.cols || [] }), { seuil, marge } = t.duo; p.bilan = { ...b, seuil, ...hauteur(etapes, seuil, marge), caractere: t.bilan.caractere };
  // Les photos se redemandent si elles manquent. La météo du même jour, à la même heure, reste lisible : elle annonce son altitude, et se relit dès qu'il y a du réseau.
  if (t.photos) { if (n.photos) p.photos = t.photos.map((y, j) => (j === i ? n.photos : y)); else delete p.photos; }
  if (t.risques?.etapes) p.risques = { ...t.risques, etapes: t.risques.etapes.map((y, j) => (j === i ? n.risques || {} : y)) };
  if (point && n.meteo?.lu === t.meteo.lu) p.meteo = { ...t.meteo, points: t.meteo.points.map((y, j) => (j === rang ? n.meteo.point : y)) };
  delete p.atout; p.duo = { ...t.duo, jours: t.duo.jours.map((y, j) => (j === i ? { ...y, cle: cleDe(e), mien: AUTRE[x.mien], parIci: e.par, autre: { ...quitte, e: { ...quitte.e, par: x.parIci || avant.par } } } : y)) };
  const neuve = fiche && ficheBase(p, c); return { t: p, fiche: fiche ? { ...fiche, etapes: fiche.etapes.map((y, j) => (j === i ? n.texte || neuve.etapes[i] : y)), ...(fiche.parIA ? {} : { resume: neuve.resume }) } : null };
}
