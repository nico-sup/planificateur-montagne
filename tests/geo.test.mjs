import test from 'node:test'; import assert from 'node:assert/strict';
import * as g from '../src/geo.js';
import { lireOverpass, lireRefugesInfo, fusionner, lireBrouter, urlBrouter } from '../src/services.js';
import { nettoyer, mesurer, bilan, ecarterInterdits, enchainements, terrain } from '../src/planner.js';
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
test('BRouter : limites de difficulté et de via ferrata envoyées', () => { const u = new URL(urlBrouter([[7, 45], [7.1, 45]], { sac: 3, ferrata: false })); assert.equal(u.searchParams.get('profile:SAC_scale_limit'), '3'); assert.equal(u.searchParams.get('profile:via_ferrata_scale_limit'), '-1'); });
test('contrôles : câbles, glacier et T4 signalés', () => { const z = lireOverpass(osm), m = mesurer(z.lieux, trace, z, nettoyer({})); const c = m.alertes.filter(a => a.grave).map(a => a.code); for (const k of ['ferrata', 'glacier', 'difficulte']) assert.ok(c.includes(k), k); assert.equal(m.dmoins, 1000); });
test('via ferrata seulement croisée ou voisine : pas d’alerte', () => { const z = { equipes: [{ nom: 'VF', type: 'via ferrata', ligne: [[7.05, 45], [7.05, 45.01]] }, { nom: 'Accès VF', type: 'via ferrata', ligne: [[7.02, 45], [7.03, 45]] }], glaciers: [] }; assert.ok(!mesurer([], trace, z, nettoyer({})).alertes.some(a => a.code === 'cables')); });
test('critères : bornes et valeurs inconnues', () => { const c = nettoyer({ jours: 99, mode: 'hôtel', budget: 'abc', sac: '4' }); assert.equal(c.jours, 21); assert.equal(c.mode, 'refuge'); assert.equal(c.budget, 400); assert.equal(c.sac, 4); });
test('bilan : un aller-retour est compté comme répété', () => { const e = { coords: [[7, 45, 0], [7.01, 45, 0], [7, 45, 0]], km: 1.6, dplus: 0, dmoins: 0, heures: 0, max: 0, min: 0, alertes: [], terrain: terrain([]) }; const b = bilan([e], {}); assert.ok(b.repeteKm > .7 && b.repeteKm < .85); assert.ok(b.estBoucle); });
test('sans IA : une boucle de 3 jours revient au départ', () => { const L = (id, type, x, y) => ({ id, type, nom: id, coord: [x, y] }); const z = { lieux: [L('A1', 'parking', 7, 45), L('R1', 'refuge', 7.1, 45), L('R2', 'refuge', 7.05, 45.08), L('R3', 'refuge', 7.9, 45.9)] }; const [t] = enchainements(z, nettoyer({ jours: 3, forme: 'boucle' })); assert.equal(t.length, 3); assert.equal(t[0][0], 'A1'); assert.equal(t[2][1], 'A1'); });
import { chercherSansIA } from '../src/planner.js';
test('sans IA : une étape réelle trop longue fait changer de refuge', async () => {
  const L = (id, type, x, y) => ({ id, type, nom: id, coord: [x, y], places: 20 }), z = { lieux: [L('A1', 'parking', 7, 45), L('R1', 'refuge', 7.1, 45), L('R2', 'refuge', 7, 45.08)], equipes: [], glaciers: [] };
  const vrai = globalThis.fetch;
  globalThis.fetch = async u => { const [a, b] = new URL(u).searchParams.get('lonlats').split('|').map(s => s.split(',').map(Number)), detour = [a, b].some(p => p[0] > 7.05) ? .4 : .03; return new Response(JSON.stringify({ features: [{ properties: { messages: [] }, geometry: { coordinates: [[...a, 2000], [(a[0] + b[0]) / 2 + detour, (a[1] + b[1]) / 2, 2500], [...b, 2000]] } }] })); };
  try { const r = await chercherSansIA(z, nettoyer({ jours: 2, forme: 'boucle' }), () => {}); assert.equal(r.length, 1); assert.equal(r[0].etapes[0].points[1].id, 'R2'); } finally { globalThis.fetch = vrai; }
});
import { hauteur, seuilVallee } from '../src/planner.js';
const ligne = (...z) => [{ coords: z.map((a, i) => [7 + i * .02, 45, a]) }];
test('hauteur : la montée et la descente finales ne sont pas des redescentes', () => { assert.equal(hauteur(ligne(1500, 2300, 2600, 2300, 1400), 2000).descentes, 0); assert.equal(hauteur(ligne(1500, 2300, 1700, 2300, 1600, 2500, 1400), 2000).descentes, 2); });
test('hauteur : frôler le seuil ne compte pas, tout en bas donne zéro', () => { assert.equal(hauteur([{ coords: [[7, 45, 2100], [7.005, 45, 1980], [7.01, 45, 2100]] }], 2000).descentes, 0); assert.deepEqual(hauteur(ligne(900, 1000, 900), 2000), { partHaute: 0, descentes: 0, basKm: 0 }); });
test('seuil de vallée : adapté au massif', () => { const z = a => ({ lieux: a.map(alt => ({ type: 'refuge', alt })) }); assert.equal(seuilVallee(z([2200, 2300, 2700])), 2000); assert.equal(seuilVallee(z([1100, 1200, 1300])), 900); });
test('grands itinéraires balisés mesurés', () => assert.equal(terrain([{ m: 500, tags: { highway: 'path', route_hiking_nwn: 'yes' } }, { m: 700, tags: { highway: 'path', route_hiking_lwn: 'yes' } }]).balise, 500));
import { aContourner } from '../src/planner.js'; import { altitudesIGN, lirePassages, requeteOverpass } from '../src/services.js';
const equip = { equipes: [{ nom: 'Chaîne', type: 'passage équipé', ligne: [[7.05, 45], [7.051, 45], [7.052, 45]] }, { nom: 'VF', type: 'via ferrata', ligne: [[7.02, 45], [7.03, 45]] }], glaciers: [] };
test('câbles et via ferrata : deux réglages indépendants', () => {
  const g = c => mesurer([], trace, equip, nettoyer(c)).alertes.filter(a => a.grave && /cables|ferrata/.test(a.code)).map(a => a.code).sort();
  assert.deepEqual(g({}), ['cables', 'ferrata']); assert.deepEqual(g({ eviterCables: false }), ['ferrata']); assert.deepEqual(g({ eviterFerrata: false }), ['cables']);
  assert.equal(new URL(urlBrouter([[7, 45], [7.1, 45]], { sac: 3, ferrata: true })).searchParams.get('profile:via_ferrata_scale_limit'), '2');
});
test('câbles : passage contourné, sauf s’il touche une extrémité', () => { assert.deepEqual(aContourner(equip, [[7, 45], [7.1, 45]]), [[7.051, 45]]); assert.equal(aContourner(equip, [[7.051, 45], [7.1, 45]]).length, 0); });
test('départs : seulement près d’une route ouverte', () => { const q = requeteOverpass({ sud: 45, ouest: 7, nord: 46, est: 8 }); assert.match(q, /node\(around\.routes:150\)\["place"/); });
test('altitudes IGN : ignorées hors de France', async () => { const v = globalThis.fetch; try { globalThis.fetch = async () => new Response('{"elevations":[2000.5,-99999]}'); assert.equal(await altitudesIGN([[7, 45], [7.1, 45]]), null); globalThis.fetch = async () => new Response('{"elevations":[2000.5,2100]}'); assert.deepEqual(await altitudesIGN([[7, 45, 1], [7.1, 45, 2]]), [[7, 45, 2000.5], [7.1, 45, 2100]]); } finally { globalThis.fetch = v; } });
test('lieu : coordonnées choisies sur la carte', async () => { const { chercherLieu } = await import('../src/services.js'), f = globalThis.fetch; try { globalThis.fetch = async () => new Response(JSON.stringify({ address: { country_code: 'it' } })); const l = await chercherLieu('45.5689, 7.1182'); assert.deepEqual(l.coord, [7.1182, 45.5689]); assert.equal(l.pays, 'it'); } finally { globalThis.fetch = f; } });

import { nomLisible, chercherLieu as lieuDe } from '../src/services.js'; import { rayon, nuitsPossibles } from '../src/planner.js'; import { enEurope, urgences } from '../src/pays.js'; import { ficheBase as fb } from '../src/fiche.js';
test('monde : noms lisibles, avec le nom des panneaux', () => { assert.equal(nomLisible({ name: '涸沢小屋', 'name:en': 'Karasawagoya' }), 'Karasawagoya (涸沢小屋)'); assert.equal(nomLisible({ name: 'Rifugio Bezzi', 'name:fr': 'Refuge Bezzi' }), 'Rifugio Bezzi'); assert.equal(nomLisible({ name: '白骨温泉郷' }), '白骨温泉郷'); assert.equal(nomLisible({ name: 'El Chaltén' }), 'El Chaltén'); });
test('monde : numéro de secours sûr ou à vérifier', () => { assert.match(urgences('it'), /112/); assert.match(urgences('jp'), /119/); assert.match(urgences('np'), /à vérifier/); assert.match(urgences(null), /à vérifier/); assert.equal(enEurope('np'), false); assert.equal(enEurope('ch'), true); assert.equal(enEurope(null), null); });
test('monde : le pays accompagne le lieu', async () => { const v = globalThis.fetch; try { globalThis.fetch = async () => new Response(JSON.stringify([{ display_name: 'Namche', lon: '86.71', lat: '27.80', address: { country_code: 'np' } }])); assert.equal((await lieuDe('Namche')).pays, 'np'); globalThis.fetch = async () => { throw new Error('x'); }; assert.equal((await lieuDe('27.8, 86.7')).pays, null); } finally { globalThis.fetch = v; } });
test('monde : le seuil suit les très hautes montagnes', () => { const z = a => ({ lieux: a.map(alt => ({ type: 'refuge', alt })) }); assert.equal(seuilVallee(z([3800, 4200, 4400])), 3000); assert.equal(seuilVallee(z([2400, 2500, 2600])), 2000); });
test('lodges : seulement si les refuges manquent', () => { const l = (type, n) => Array.from({ length: n }, () => ({ type })); assert.equal(nuitsPossibles({ lieux: [...l('refuge', 8), ...l('gite', 5)] }, 'refuge', 4).length, 8); assert.equal(nuitsPossibles({ lieux: [...l('refuge', 1), ...l('gite', 5)] }, 'refuge', 4).length, 6); assert.equal(nuitsPossibles({ lieux: l('gite', 5) }, 'tente', 4).length, 0); });
test('rayon : automatique selon les jours, sinon le choix', () => { assert.equal(rayon(nettoyer({ jours: 4 })), 14); assert.equal(rayon(nettoyer({ jours: 14 })), 32); assert.equal(rayon(nettoyer({ jours: 14, rayonKm: 20 })), 20); });
test('acclimatation : nuit trop haute trop vite signalée', () => { const e = z => ({ coords: [[7, 45, z], [7.01, 45, z]], km: 5, dplus: 0, dmoins: 0, heures: 1, max: z, min: z, alertes: [], terrain: { sol: { sentier: 5000 }, difficulte: {}, balise: 0 }, points: [{ nom: 'a' }, { nom: 'b' }] }); const g2 = z => bilan(z.map(e), nettoyer({}), null).graves.map(a => a.code); assert.deepEqual(g2([2600, 3900, 2000]), ['altitude']); assert.deepEqual(g2([2900, 3400, 3900, 3000]), []); });
test('21 jours : une boucle complète, vite calculée', () => { const lieux = [{ id: 'A1', type: 'village', nom: 'A1', coord: [7, 45], alt: 1700 }]; for (let i = 0; i < 12; i++) for (let j = 0; j < 10; j++) lieux.push({ id: `R${i}_${j}`, type: 'refuge', nom: `R${i}_${j}`, coord: [6.5 + i * .09, 44.6 + j * .07], alt: 2300, places: 30 }); const t0 = Date.now(), [b] = enchainements({ lieux }, nettoyer({ jours: 21 }), 1); assert.equal(b.length, 21); assert.equal(b[0][0], b.at(-1).at(-1)); assert.equal(new Set(b.map(x => x[0])).size, 21); assert.ok(Date.now() - t0 < 1500, `${Date.now() - t0} ms`); });
test('trop peu de nuits : message clair', () => assert.throws(() => enchainements({ lieux: [{ id: 'A1', type: 'village', nom: 'A', coord: [7, 45] }, { id: 'R1', type: 'refuge', nom: 'R', coord: [7.05, 45] }] }, nettoyer({ jours: 5 }), 1), /ne connaît que 1 hébergement ici pour 4 nuits/));
test('lodges : un seul par village', () => { const g = (nom, x) => ({ type: 'gite', nom, coord: [x, 27.8], alt: null }); assert.deepEqual(fusionner([g('a', 86.71), g('b', 86.711), g('c', 86.75)], [], [86.71, 27.8]).map(l => l.nom), ['a', 'c']); });
test('serveur saturé : on patiente puis on reprend', async () => {
  const L = (id, type, x, y) => ({ id, type, nom: id, coord: [x, y], places: 20 }), z = { lieux: [L('A1', 'parking', 8, 45), L('R1', 'refuge', 8.08, 45)], equipes: [], glaciers: [] };
  const f = globalThis.fetch, st = globalThis.setTimeout; let n = 0; const dits = [];
  globalThis.setTimeout = (g, ms) => st(g, ms > 60000 ? ms : 0);
  globalThis.fetch = async u => { if (!/brouter/.test(u)) throw new Error('hors ligne'); if (++n <= 5) return new Response('busy', { status: 503 }); const [a, b] = new URL(u).searchParams.get('lonlats').split('|').map(s => s.split(',').map(Number)); return new Response(JSON.stringify({ features: [{ properties: { messages: [] }, geometry: { coordinates: [[...a, 2000], [(a[0] + b[0]) / 2, 45.03, 2500], [...b, 2000]] } }] })); };
  try { const r = await chercherSansIA(z, nettoyer({ jours: 2, forme: 'boucle' }), t => dits.push(t), 24, 0); assert.equal(r.length, 1); assert.ok(dits.some(t => /patiente/.test(t))); } finally { globalThis.fetch = f; globalThis.setTimeout = st; }
});
test('échelle courte : signalée si on la prend, pas si elle part sur le côté', () => {
  const m = v => v / 78700, n = v => v / 111200, trace = { coords: Array.from({ length: 60 }, (_, i) => [7 + m(i * 10), 45, 2000]), segments: [] }, juger = ligne => mesurer([], trace, { lieux: [], equipes: [{ nom: '', type: 'passage équipé', ligne }], glaciers: [] }, nettoyer({ eviterCables: true })).alertes.some(a => a.code === 'cables');
  assert.equal(juger([[7 + m(200), 45], [7 + m(215), 45]]), true); assert.equal(juger([[7 + m(200), 45], [7 + m(206), 45]]), true); assert.equal(juger([[7 + m(203), 45], [7 + m(343), 45]]), true);
  assert.equal(juger([[7 + m(200), 45], [7 + m(204), 45 + n(14)]]), false); assert.equal(juger([[7 + m(200), 45], [7 + m(212), 45 + n(9.5)]]), false);
});
test('un séjour par un passage à éviter est retiré s’il en reste assez, sinon mis en dernier', () => {
  const p = (nom, ...codes) => ({ nom, bilan: { graves: codes.map(code => ({ code })) } }), noms = l => l.map(x => x.nom).join('');
  assert.equal(noms(ecarterInterdits([p('a', 'cables'), p('b'), p('c', 'long'), p('d', 'glacier')])), 'bc'); assert.equal(noms(ecarterInterdits([p('a', 'ferrata'), p('b')])), 'ba'); assert.equal(noms(ecarterInterdits([])), '');
});
test('refuge et bivouac voisins : on n’y dort pas deux fois si un autre lieu existe', () => {
  const L = (id, x, y, type = 'refuge') => ({ id, type, nom: id, coord: [x, y], alt: 2300, places: 30 }), a = { id: 'A', type: 'village', nom: 'A', coord: [7, 45], alt: 1700 }, c = nettoyer({ jours: 4, forme: 'boucle' });
  const doubles = s => s.map(x => x[0]).filter(x => /^J/.test(x)).length, base = [a, L('J1', 7.09, 45), L('J2', 7.0905, 45.0003), L('R2', 7.09, 45.07)];
  for (const s of enchainements({ lieux: [...base, L('R3', 7, 45.08)] }, c, 1)) assert.equal(doubles(s), 1);
  assert.equal(enchainements({ lieux: base }, c, 1).length, 1);
});
