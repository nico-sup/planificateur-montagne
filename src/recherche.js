// Du formulaire au secteur : lieu de départ, envies de la description, et zone assez grande pour tout contenir.
import { comprendre } from './envies.js';
import { chercherLieu, secteurPour, situer } from './services.js';
import { distance } from './geo.js';
import { rayon } from './planner.js';
import { enEnvies, lirePassages, PASSAGE_LOIN } from './passages.js';
// Lieu choisi dans les suggestions : ses coordonnées exactes, tant que le texte n'a pas changé.
export function lirePoint(c, champ = 'zone', point = 'point') { try { const p = JSON.parse(c[point] || 'null'); return p && p.nom === c[champ] && Number.isFinite(p.coord?.[0] + p.coord?.[1]) ? { coord: p.coord, nom: p.nom, pays: p.pays || null } : null; } catch { return null; } }
export async function preparer(c, suivre = () => {}) {
  const envies = comprendre(c.notes || ''), precis = lirePoint(c), passages = lirePassages(c.passages), zone = c.zone || envies.depart; if (!zone) throw new Error('Choisis d’abord un secteur : un nom, ou un point sur la carte.');
  let lieu = precis?.pays ? precis : { ...await chercherLieu(precis ? `${precis.coord[1].toFixed(4)}, ${precis.coord[0].toFixed(4)}` : zone), ...(precis ? { coord: precis.coord, nom: precis.nom } : {}) }, depart = lieu;
  // « Départ de… » dans la description l'emporte sur le secteur.
  if (envies.depart && c.zone) { suivre('Recherche du départ'); const l = await situer(envies.depart, lieu.coord, lieu.pays).catch(() => []); if (l.length) depart = { coord: l[0].coord, nom: l[0].nom, pays: lieu.pays }; else envies.ignores.push(`départ de ${envies.depart}`); }
  // Un lieu que les services ne connaissent pas peut quand même être sur la carte des sentiers : on le cherchera aussi dans le secteur chargé.
  const loin = passages.find(p => distance(p.coord, depart.coord) > PASSAGE_LOIN * 1000); if (loin) throw new Error(`« ${loin.nom} » est à ${Math.round(distance(loin.coord, depart.coord) / 1000)} km du départ à vol d’oiseau. Une recherche va jusqu’à ${PASSAGE_LOIN} km : retire ce point, ou pars de plus près.`);
  for (const x of [...envies.lieux, ...envies.refus]) { suivre(`Recherche de « ${x.nom} »`); x.points = await situer(x.nom, depart.coord, lieu.pays).catch(() => []); }
  envies.lieux.unshift(...enEnvies(passages));
  const arrivee = await trouverArrivee(c, envies, depart, lieu.pays, suivre);
  const s = secteurPour(depart.coord, [...envies.lieux.flatMap(x => x.points.slice(0, 1).map(p => p.coord)), ...(arrivee ? [arrivee.coord] : [])], rayon(c)), voulu = !!(envies.lieux.length || envies.alt || envies.depart);
  return { lieu, envies, voulu: voulu || !!envies.refus.length || !!envies.altMax || envies.calme || envies.genres.length > 0, secteur: s, depart: { coord: depart.coord, nom: depart.nom?.split(',')[0] || zone, strict: voulu || !!arrivee }, arrivee };
}
// Arrivée choisie dans son champ, ou écrite dans la description. Elle change la forme du séjour : traversée si elle est ailleurs, boucle si c'est le départ.
async function trouverArrivee(c, envies, depart, pays, suivre) {
  const nom = c.arrivee || envies.arrivee; if (!nom) return null; const precis = c.arrivee ? lirePoint(c, 'arrivee', 'pointArrivee') : null, m = nom.match(/^\s*(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)\s*$/);
  let a = precis || (m ? { coord: [+m[2], +m[1]], nom: 'ton point d’arrivée' } : null);
  if (!a) { suivre('Recherche de l’arrivée'); a = (await situer(nom, depart.coord, pays).catch(() => []))[0]; if (!a) { try { a = await chercherLieu(nom); } catch { throw new Error(`Arrivée introuvable : « ${nom} ». Écris le nom en entier, ou choisis-la sur la carte.`); } } }
  const d = distance(depart.coord, a.coord) / 1000, court = a.nom.split(',')[0];
  if (d < .8) { c.forme = 'boucle'; return null; }
  if (d > 56) throw new Error(`${court[0].toUpperCase()}${court.slice(1)} est à ${Math.round(d)} km du départ à vol d’oiseau. Une recherche couvre 56 km au plus : choisis une arrivée plus proche, ou découpe le voyage en deux.`);
  c.forme = 'traversee'; return { coord: a.coord, nom: court };
}
