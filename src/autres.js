// Autres lignes d'une journée : même départ, même arrivée, un autre chemin. Calculé à la demande, sur les mêmes règles que la recherche.
import { cumul, distance, distanceLigne, echantillon } from './geo.js';
import { bilan, controler, etapeDe, lignesPossibles } from './planner.js';
import { distinguer, nomsSur } from './variantes.js';
// Le secteur a pu être rechargé depuis : le même endroit se retrouve par sa position, pas par son numéro.
export function retrouver(zone, p) {
  const r = zone.reseau, bon = l => r.noeudDe.has(l.id), l = zone.lieux.filter(l => bon(l) && distance(l.coord, p.coord) < 150).sort((a, b) => (b.nom === p.nom) - (a.nom === p.nom) || (b.type === p.type) - (a.type === p.type) || distance(a.coord, p.coord) - distance(b.coord, p.coord))[0]; if (l) return l;
  const q = { ...p, id: `N${p.coord.map(v => v.toFixed(5)).join('_')}` }; if (r.noeudDe.has(q.id)) return zone.lieux.find(x => x.id === q.id) || q; if (!r.brancher(q, zone)) return null; zone.lieux.push(q); return q;
}
// Mètres parcourus hors d'un autre tracé.
export function horsDe(a, b) { const l = b.map(q => q.slice(0, 2)), e = echantillon(a.map(q => q.slice(0, 2)), 60); return e.filter(q => distanceLigne(q, l) > 90).length / Math.max(1, e.length) * cumul(a).at(-1); }
export function autresPour(zone, c, t, i, combien = 5) {
  const e = t.etapes[i], a = retrouver(zone, e.points[0]), b = retrouver(zone, e.points.at(-1)); if (!a || !b) return [];
  const mini = Math.min(4000, e.km * 250), l = lignesPossibles(zone, c, a, b, { combien: combien + 2 }).filter(x => horsDe(x.coords, e.coords) >= mini && x.heures <= Math.max(e.heures * 1.5, e.heures + 1.5)).slice(0, combien), noms = l.map(x => nomsSur(x.coords, zone)), ici = nomsSur(e.coords, zone);
  return l.map((x, k) => ({ ...x, par: distinguer(noms[k], [ici, ...noms.filter((_, j) => j !== k)]) }));
}
// Remplace la ligne d'un jour. Seule cette journée est recontrôlée : les autres gardent leurs mesures, leurs plans B et leurs chemins bis.
export async function changerLigne(t, i, etape, zone, c, fr, envies = null) {
  const v = t.etapes[i], neuve = { ...etapeDe(etape.chemin, [v.points[0], v.points.at(-1)], zone, c), titre: v.titre, par: etape.par, choisie: true }, un = await controler({ etapes: [neuve] }, zone, c, fr), etapes = t.etapes.map((e, j) => (j === i ? un.etapes[0] : e));
  const p = { ...t, etapes, bilan: bilan(etapes, c, zone) }; if (!t.envies) return p;
  // Ce que tu avais demandé ce jour-là est revérifié sur la nouvelle ligne : un point de passage perdu se voit tout de suite.
  p.envies = t.envies.map(x => { if (!x.ok || x.jour !== i + 1 || x.nuit) return x; if (x.type === 'altitude') { const k = etapes.findIndex(e => e.max >= x.voulu - 60), haut = k < 0 ? null : Math.round(etapes[k].max); return k < 0 ? { ...x, ok: false } : { ...x, jour: k + 1, alt: haut, juste: haut < x.voulu }; }
    const l = envies?.lieux?.find(y => y.nom === x.nom)?.points || []; if (!l.length) return x; const k = etapes.findIndex(e => l.some(q => distanceLigne(q.coord, e.coords) < 400)); return k < 0 ? { ...x, ok: false } : { ...x, jour: k + 1 }; });
  return p;
}
// Les numéros de tronçons d'un séjour enregistré ne valent que si la carte a été relue dans le même ordre.
export const valide = (zone, t) => t.etapes.every(e => e.chemin?.length && e.chemin.every(s => Math.abs(s) <= zone.reseau.aretes.length) && Math.abs(zone.reseau.longueur(e.chemin) / 1000 - e.km) < .05 + e.km * .03 && distance(zone.reseau.trace(e.chemin.slice(0, 1)).coords[0], e.coords[0]) < 60);
