import test from 'node:test'; import assert from 'node:assert/strict';
import * as g from '../src/geo.js';
import { lireOverpass, lireRefugesInfo, fusionner, lireBrouter, urlBrouter } from '../src/services.js';
import { nettoyer, mesurer, bilan, enchainements, terrain } from '../src/planner.js';
test('distance : un degré de latitude', () => assert.ok(Math.abs(g.distance([7, 45], [7, 46]) - 111195) < 50));
test('dénivelé : le bruit sous le seuil est ignoré', () => { assert.deepEqual(g.denivele([100, 104, 99, 103, 100]), { plus: 0, moins: 0 }); assert.deepEqual(g.denivele([100, 200, 150]), { plus: 100, moins: 50 }); });
test('heures', () => { assert.equal(g.heures(3.74), '3 h 45'); assert.equal(g.heures(2.99), '3 h'); });
test('anneaux : morceaux dans le désordre et à l’envers', () => { const [a] = g.joindreAnneaux([[[0, 0], [1, 0]], [[0, 1], [0, 0]], [[1, 0], [1, 1], [0, 1]].reverse()]); assert.ok(g.dansAnneau([.5, .5], a)); assert.ok(!g.dansAnneau([2, 2], a)); });
test('contour ouvert : ignoré', () => assert.equal(g.joindreAnneaux([[[0, 0], [1, 0], [1, 1], [2, 2]]]).length, 0));
const osm = { elements: [
  { type: 'node', id: 1, lon: 7, lat: 45, tags: { tourism: 'alpine_hut', name: 'Refuge A', ele: '2500', website: 'javascript:alert(1)' } },
  { type: 'way', id: 2, center: { lon: 7.1, lat: 45 }, tags: { amenity: 'parking', name: 'P' } },
  { type: 'way', id: 3, geometry: [{ lon: 7.05, lat: 45 }, { lon: 7.06, lat: 45 }], tags: { highway: 'via_ferrata', name: 'VF' } },
  { type: 'way', id: 4, geometry: [[7.02, 44.99], [7.04, 44.99], [7.04, 45.01], [7.02, 45.01], [7.02, 44.99]].map(([lon, lat]) => ({ lon, lat })), tags: { natural: 'glacier' } },
  { type: 'relation', id: 5, tags: { boundary: 'national_park', name: 'Parc X' } }] };
test('Overpass : lecture, et lien dangereux refusé', () => { const z = lireOverpass(osm); assert.equal(z.lieux.length, 2); assert.equal(z.lieux[0].site, null); assert.equal(z.equipes[0].type, 'via ferrata'); assert.equal(z.glaciers.length, 1); assert.deepEqual(z.parcs, ['Parc X']); });
test('refuges.info fusionne avec OSM à moins de 200 m', () => { const ri = lireRefugesInfo({ features: [{ geometry: { coordinates: [7.0005, 45] }, properties: { nom: 'Refuge A', type: { id: 10, valeur: 'refuge gardé' }, places: { valeur: 40 }, etat: { valeur: '' }, coord: { alt: 2501 }, lien: 'https://www.refuges.info/point/1' } }, { geometry: { coordinates: [7, 45] }, properties: { nom: 'Source', type: { id: 23 } } }] }); const l = fusionner(lireOverpass(osm).lieux, ri, [7, 45]); assert.equal(l.length, 2); assert.equal(l[0].places, 40); assert.equal(l[0].id, 'R1'); });
const trace = lireBrouter({ properties: { messages: [['Longitude', 'Distance', 'WayTags'], ['7', '7000', 'highway=path sac_scale=alpine_hiking'], ['7', '800', 'highway=track']] }, geometry: { coordinates: [[7, 45, 2500], [7.05, 45], [7.1, 45, 1500]] } });
test('BRouter : altitude manquante reprise du point précédent', () => assert.equal(trace.coords[1][2], 2500));
test('BRouter : limites de difficulté et de via ferrata envoyées', () => { const u = new URL(urlBrouter([[7, 45], [7.1, 45]], { sac: 3, cables: true })); assert.equal(u.searchParams.get('profile:SAC_scale_limit'), '3'); assert.equal(u.searchParams.get('profile:via_ferrata_scale_limit'), '-1'); });
test('contrôles : câbles, glacier et T4 signalés', () => { const z = lireOverpass(osm), m = mesurer(z.lieux, trace, z, nettoyer({})); const c = m.alertes.filter(a => a.grave).map(a => a.code); for (const k of ['cables', 'glacier', 'difficulte']) assert.ok(c.includes(k), k); assert.equal(m.dmoins, 1000); });
test('via ferrata seulement croisée ou voisine : pas d’alerte', () => { const z = { equipes: [{ nom: 'VF', type: 'via ferrata', ligne: [[7.05, 45], [7.05, 45.01]] }, { nom: 'Accès VF', type: 'via ferrata', ligne: [[7.02, 45], [7.03, 45]] }], glaciers: [] }; assert.ok(!mesurer([], trace, z, nettoyer({})).alertes.some(a => a.code === 'cables')); });
test('critères : bornes et valeurs inconnues', () => { const c = nettoyer({ jours: 99, mode: 'hôtel', budget: 'abc', sac: '4' }); assert.equal(c.jours, 10); assert.equal(c.mode, 'refuge'); assert.equal(c.budget, 400); assert.equal(c.sac, 4); });
test('bilan : un aller-retour est compté comme répété', () => { const e = { coords: [[7, 45, 0], [7.01, 45, 0], [7, 45, 0]], km: 1.6, dplus: 0, dmoins: 0, heures: 0, max: 0, min: 0, alertes: [], terrain: terrain([]) }; const b = bilan([e], {}); assert.ok(b.repeteKm > .7 && b.repeteKm < .85); assert.ok(b.estBoucle); });
test('sans IA : une boucle de 3 jours revient au départ', () => { const L = (id, type, x, y) => ({ id, type, nom: id, coord: [x, y] }); const z = { lieux: [L('A1', 'parking', 7, 45), L('R1', 'refuge', 7.1, 45), L('R2', 'refuge', 7.05, 45.08), L('R3', 'refuge', 7.9, 45.9)] }; const [t] = enchainements(z, nettoyer({ jours: 3, forme: 'boucle' })); assert.equal(t.length, 3); assert.equal(t[0][0], 'A1'); assert.equal(t[2][1], 'A1'); });
import { chercherSansIA } from '../src/planner.js';
test('sans IA : une étape réelle trop longue fait changer de refuge', async () => {
  const L = (id, type, x, y) => ({ id, type, nom: id, coord: [x, y], places: 20 }), z = { lieux: [L('A1', 'parking', 7, 45), L('R1', 'refuge', 7.1, 45), L('R2', 'refuge', 7, 45.08)], equipes: [], glaciers: [] };
  const vrai = globalThis.fetch;
  globalThis.fetch = async u => { const [a, b] = new URL(u).searchParams.get('lonlats').split('|').map(s => s.split(',').map(Number)), detour = [a, b].some(p => p[0] > 7.05) ? .4 : .03; return new Response(JSON.stringify({ features: [{ properties: { messages: [] }, geometry: { coordinates: [[...a, 2000], [(a[0] + b[0]) / 2 + detour, (a[1] + b[1]) / 2, 2500], [...b, 2000]] } }] })); };
  try { const r = await chercherSansIA(z, nettoyer({ jours: 2, forme: 'boucle' }), () => {}); assert.equal(r.length, 1); assert.equal(r[0].etapes[0].points[1].id, 'R2'); } finally { globalThis.fetch = vrai; }
});
