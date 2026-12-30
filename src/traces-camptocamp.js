// Les traces d'itinéraires de Camptocamp autour d'un lieu, au même format que les circuits balisés (src/circuits.js). Calcul pur : l'app n'interroge jamais leurs serveurs.
import { distance, distanceLigne } from './geo.js';
import { LUES, TRACES } from './traces-camptocamp-donnees.js';
import { liensTopo } from './topos.js';
export const ODBL = 'https://opendatacommons.org/licenses/odbl/1-0/', FICHIER = 'traces-camptocamp.geojson', AUTOUR = 4000;
// Coordonnées serrées dans une chaîne : au cent-millième de degré, chacune notée par rapport à la précédente.
export function lireTraceSerree(s) {
  const l = []; let i = 0, x = 0, y = 0; const lire = () => { let r = 0, k = 0, b; do { b = s.charCodeAt(i++) - 63; r |= (b & 31) << k; k += 5; } while (b >= 32); return r & 1 ? ~(r >> 1) : r >> 1; };
  while (i < s.length) { y += lire(); x += lire(); l.push([x / 1e5, y / 1e5]); } return l;
}
// Une boucle dont le départ et l'arrivée ne se touchent pas tout à fait est refermée.
const fermer = l => (distance(l[0], l.at(-1)) > 0 ? [...l, l[0]] : l);
export const tracesAutour = (coord, traces = TRACES) => traces.map(t => ({ t, l: fermer(lireTraceSerree(t.trace)) })).filter(({ l }) => distanceLigne(coord, l) < AUTOUR)
  .map(({ t, l }) => ({ id: t.id, nom: t.nom, ref: null, km: t.km, gestion: null, camptocamp: { id: t.id, original: t.original }, voies: [], lignes: [l] }));
export const liensTrace = liensTopo;
// La copie libre demandée par l'ODbL (4.6 et 4.7) : le même contenu, sans protection, posé sur le site par build.mjs.
export const enGeojson = (traces = TRACES) => ({ type: 'FeatureCollection', licence: 'ODbL 1.0', url_licence: ODBL, source: 'Contient des informations de Camptocamp.org, disponibles ici sous l’Open Database License (ODbL).', modifications: 'Traces simplifiées à 15 m près, titres réécrits.', lues: LUES, features: traces.map(t => ({ type: 'Feature', properties: { nom: t.nom, titre_original: t.original, fiche: liensTrace(t).fiche, versions: liensTrace(t).versions }, geometry: { type: 'LineString', coordinates: lireTraceSerree(t.trace) } })) });
