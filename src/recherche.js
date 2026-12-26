// Du formulaire au secteur : lieu de départ, envies de la description, et zone assez grande pour tout contenir.
import { comprendre } from './envies.js';
import { chercherLieu, secteurPour, situer } from './services.js';
import { rayon } from './planner.js';
// Lieu choisi dans les suggestions : ses coordonnées exactes, tant que le texte n'a pas changé.
export function lirePoint(c) { try { const p = JSON.parse(c.point || 'null'); return p && p.nom === c.zone && Number.isFinite(p.coord?.[0] + p.coord?.[1]) ? { coord: p.coord, nom: p.nom, pays: p.pays || null } : null; } catch { return null; } }
export async function preparer(c, suivre = () => {}) {
  const envies = comprendre(c.notes || ''), precis = lirePoint(c), zone = c.zone || envies.depart; if (!zone) throw new Error('Choisis d’abord un secteur : un nom, ou un point sur la carte.');
  let lieu = precis?.pays ? precis : { ...await chercherLieu(precis ? `${precis.coord[1].toFixed(4)}, ${precis.coord[0].toFixed(4)}` : zone), ...(precis ? { coord: precis.coord, nom: precis.nom } : {}) }, depart = lieu;
  // « Départ de… » dans la description l'emporte sur le secteur.
  if (envies.depart && c.zone) { suivre('Recherche du départ'); const l = await situer(envies.depart, lieu.coord, lieu.pays).catch(() => []); if (l.length) depart = { coord: l[0].coord, nom: l[0].nom, pays: lieu.pays }; else envies.ignores.push(`départ de ${envies.depart}`); }
  // Un lieu que les services ne connaissent pas peut quand même être sur la carte des sentiers : on le cherchera aussi dans le secteur chargé.
  for (const x of [...envies.lieux, ...envies.refus]) { suivre(`Recherche de « ${x.nom} »`); x.points = await situer(x.nom, depart.coord, lieu.pays).catch(() => []); }
  const s = secteurPour(depart.coord, envies.lieux.flatMap(x => x.points.slice(0, 1).map(p => p.coord)), rayon(c)), voulu = !!(envies.lieux.length || envies.alt || envies.depart);
  return { lieu, envies, voulu: voulu || !!envies.refus.length || !!envies.altMax || envies.calme || envies.genres.length > 0, secteur: s, depart: { coord: depart.coord, nom: depart.nom?.split(',')[0] || zone, strict: voulu } };
}
