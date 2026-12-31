// Sorties classiques autour d'un lieu : lecture de la carte, noms, circuit suivi, choix.
import test from 'node:test'; import assert from 'node:assert/strict';
import { lireCircuits, requeteCircuits } from '../src/circuits.js'; import { choisir, classiques, du } from '../src/classiques.js'; import { compacter, Reseau } from '../src/reseau.js'; import { nettoyer } from '../src/planner.js';
import { CIRCUITS, SENTIERS, altitude } from './monde.mjs';
test('circuits : les locaux sont gardés, les GR ne font que baliser, les coupés sont écartés', () => {
  const l = lireCircuits(CIRCUITS); assert.deepEqual(l.circuits.map(x => [x.nom, x.gestion, x.voies.length]), [['Tour des Lacs', 'Commune-Essai', 3]]); assert.equal(l.balises.length, 4); assert.deepEqual(l.parkings.map(x => x.nom), ['Le Hameau']);
  const coupe = structuredClone(CIRCUITS); coupe.elements[0].members[1].geometry[3] = null; assert.equal(lireCircuits(coupe).circuits.length, 0); assert.deepEqual(lireCircuits({}).circuits, []);
  assert.deepEqual(lireCircuits({ elements: [{ type: 'node', lon: 2.97, lat: 45.79, tags: { natural: 'volcano', name: 'Puy Pariou', ele: '1209' } }] }).sommets, [{ type: 'sommet', nom: 'Puy Pariou', coord: [2.97, 45.79], alt: 1209 }]); assert.match(requeteCircuits([2.97, 45.79]), /volcano/);
});
test('noms : du, de la, d’', () => assert.deepEqual(['Puy Pariou', 'La Dôle', 'Les Houches', 'Aiguille Verte', 'Orcines', 'Salers', 'Le Môle'].map(du), ['du Puy Pariou', 'de la Dôle', 'des Houches', 'de l’Aiguille Verte', 'd’Orcines', 'de Salers', 'du Môle']));
test('réseau : le numéro de la voie est là, sans se mêler aux étiquettes', () => { const r = new Reseau(); r.ajouter(compacter(SENTIERS)); assert.ok(r.voies.every(t => t.id > 1000 && !Object.keys(t).includes('id'))); });
test('choisir : ni doublon, ni route, ni aller-retour déguisé', () => {
  const r = { aretes: Array.from({ length: 9 }, () => ({ m: 1000 })) }, x = (chemin, plus = {}) => ({ chemin, km: 5, effort: 7, repete: 0, route: 0, balise: 0, loin: 0, buts: [{ nom: 'A' }], depart: { rang: 0, coord: [6 + chemin[0] / 10, 45] }, ...plus });
  const a = x([1, 2, 3, 4, 5]), l = choisir([a, x([1, 2, 3, 4, 6]), x([7], { route: .8 }), x([8], { repete: .6 }), x([9], { km: 40 })], r, 8); assert.deepEqual(l, [a]); assert.ok(choisir([a, x([7], { retour: true, repete: 1, effort: 3 })], r, 8).length === 2);
});

test('carte : la liste du rayon va du plus proche au plus loin, sans réseau entier ni bout de liaison', async () => {
  const { choisirListe, requeteListe, requeteTraces } = await import('../src/circuits.js'), r = (id, lat, t) => ({ type: 'relation', id, bounds: { minlat: lat, maxlat: lat + t / 111, minlon: 6, maxlon: 6.01 } });
  assert.deepEqual(choisirListe({ elements: [r(1, 45.2, 5), r(2, 45.1, 5), r(3, 45.05, 60), r(5, 46, 5)] }, [6, 45], 30), [2, 1]); assert.deepEqual(choisirListe({}, [6, 45], 30), []);
  assert.match(requeteListe([6, 45], 30), /out tags bb/); assert.match(requeteTraces([1, 2]), /id:1,2/);
});
