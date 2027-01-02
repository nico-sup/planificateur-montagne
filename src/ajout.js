// Une activité ajoutée après coup : une trace GPX (montre, Strava…), ou seulement ce que la personne en dit. Calculs purs.
import { REPRISE, seance } from './activite.js';
import { distance } from './geo.js';
import { sansGps } from './libre.js';
const PAS = 8, SAUT = 2000, MAX_PTS = 6000, rond = (v, k) => Math.round(v * k) / k;
// `l` : les points lus dans le fichier, { c, z, t }. Un saut de plus de 2 km (montre éteinte, deux sorties dans un fichier) n'est pas marché.
// Rend la trace allégée, `cumul` en mètres pour chaque point, et `debut`, `duree` si le fichier a des heures qui se suivent.
export function lireTrace(l) {
  const heures = l.every((p, i) => Number.isFinite(p.t) && (!i || p.t >= l[i - 1].t)) && l.at(-1).t - l[0].t >= 60000, hauts = l.filter(p => Number.isFinite(p.z)).length > l.length / 2;
  let pas = PAS, pts, cumul, m, plus, moins, max, mouvement;
  do {
    pts = []; cumul = []; m = plus = moins = mouvement = 0; max = null; let ref = null, d = null, z = null;
    l.forEach((p, i) => {
      if (Number.isFinite(p.z)) z = p.z; const e = d ? distance(d.c, p.c) : 0, saut = !d || e > SAUT; if (!saut && e < pas && !(i === l.length - 1 && e > 0)) return;
      if (!saut) { m += e; const dt = heures ? (p.t - d.t) / 1000 : 0; if (dt > 0 && dt < 600 && e / dt > .15) mouvement += dt; }
      if (hauts && z != null) { max = Math.max(max ?? -Infinity, Math.round(z)); if (saut || ref == null) ref = z; else if (Math.abs(z - ref) >= 10) { if (z > ref) plus += z - ref; else moins += ref - z; ref = z; } }
      pts.push([rond(p.c[0], 1e6), rond(p.c[1], 1e6), hauts && z != null ? Math.round(z) : null, heures ? Math.round((p.t - l[0].t) / 1000) : 0, saut ? REPRISE : 0]); cumul.push(m); d = p;
    }); pas *= 1.5;
  } while (pts.length > MAX_PTS);
  return { pts, cumul, km: rond(m / 1000, 100), dplus: Math.round(plus), dmoins: Math.round(moins), max, debut: heures ? l[0].t : null, duree: heures ? Math.round((l.at(-1).t - l[0].t) / 1000) : null, mouvement: heures ? Math.round(mouvement) : null };
}
// Sans heures dans le fichier : une durée de départ plausible, que la personne corrige.
export const dureeProbable = (km, dplus, type) => Math.max(600, Math.round((km / (type === 'trail' ? 9 : 4) + dplus / (type === 'trail' ? 900 : 400)) * 12) * 300);
// `jours` : [{ trace, debut, duree }], un par jour, ou un seul sans trace avec { km, dplus }. Rend l'activité à garder.
export function assembler(type, jours) {
  const l = [...jours].sort((a, b) => a.debut - b.debut), debut = l[0].debut; if (sansGps(type)) return { ...seance(type, debut, l[0].duree), dit: true };
  const pts = [], etapes = l.map(({ trace: t, debut: d, duree, km = 0, dplus = 0 }) => {
    const de = pts.length, decale = Math.round((d - debut) / 1000), total = t?.cumul.at(-1) || 1; if (t) t.pts.forEach(([x, y, z, s, sorte], i) => pts.push([x, y, z, decale + (t.debut ? s : Math.round(duree * t.cumul[i] / total)), i ? sorte : REPRISE]));
    return { de, debut: d, duree, km: t ? t.km : km, dplus: t ? t.dplus : dplus, dmoins: t?.dmoins || 0, mouvement: t?.mouvement ?? duree };
  }), s = k => etapes.reduce((n, e) => n + e[k], 0), hauts = l.map(x => x.trace?.max).filter(Number.isFinite), fin = l.at(-1);
  return { id: debut, j: 0, debut, fin: fin.debut + fin.duree * 1000, duree: s('duree'), mouvement: s('mouvement'), km: rond(s('km'), 100), dplus: s('dplus'), dmoins: s('dmoins'), max: hauts.length ? Math.max(...hauts) : null, estime: 0, libre: true, type, dit: true, ...(l.length > 1 ? { etapes } : {}), pts };
}
