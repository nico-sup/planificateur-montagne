import test from 'node:test'; import assert from 'node:assert/strict';
import { abrite, avisNuit, couchage, enRuine, etatOsm, etatRi, places } from '../src/toit.js'; import { fusionner, lireOverpass, lireRefugesInfo } from '../src/services.js'; import { enchainements, nettoyer, nuitsPossibles } from '../src/planner.js'; import { refugesAutour } from '../src/spots.js';
const ri = (nom, o = {}, type = 7) => ({ geometry: { coordinates: o.coord || [9.05, 42.3] }, properties: { id: 1, nom, type: { id: type, valeur: 'x' }, coord: { alt: 1600 }, places: { valeur: o.places ?? '' }, etat: { valeur: o.etat ?? '', id: o.id || 'ouverture' }, info_comp: { manque_un_mur: { valeur: o.mur || 'Non' } }, date: { derniere_modif: '2019-05-01' }, lien: 'https://www.refuges.info/point/1/' } });
const lire = (...a) => lireRefugesInfo({ features: [ri(...a)] })[0], L = (type, nom, o = {}) => ({ id: nom, type, nom, coord: [7, 45], alt: 2000, ...o });
test('ruine : reconnue par son nom, sans confondre avec un lieu-dit', () => {
  for (const n of ['Bergerie ruinée de Ceppu', 'Ruines du refuge', 'Baita diroccata', 'Refuge détruit', 'Cabane effondrée', 'Rudere Alpe Nera']) assert.ok(enRuine({ nom: n }), n);
  for (const n of ['Refuge du Requin', 'Cabane de la Ruinette', 'Refuge Bruino', 'Cabane de Rubren', 'Bergerie de Lenze']) assert.ok(!enRuine({ nom: n }), n);
});
test('refuges.info : zéro place, mur manquant, clé, fermé et détruit sont lus', () => {
  assert.equal(couchage(lire('Abri', { places: 0 })), false); assert.equal(abrite(lire('Abri', { places: 0 })), true); assert.equal(abrite(lire('Abri', { places: 6, mur: 'Oui' })), false);
  assert.equal(lire('Cabane', { places: 6, id: 'cle_a_recuperer', etat: 'Clés à récupérer' }).cle, true); assert.equal(couchage(lire('Cabane', { places: 6, etat: null, id: 'fermeture' })), false); assert.equal(couchage(lire('Cabane', { places: 6, etat: 'Détruite', id: 'detruit' })), false);
  assert.equal(lire('Refuge gardé', { places: 0 }, 10).places, null); assert.equal(couchage(lire('Refuge gardé', {}, 10), 6), true);
});
test('OpenStreetMap : ruine, privé et appentis ouvert sont écartés', () => {
  const [a, b, c, d] = lireOverpass({ elements: [{ building: 'ruins' }, { access: 'private' }, { shelter_type: 'lean_to', tourism: undefined }, {}].map((x, i) => ({ type: 'node', id: i, lon: 7, lat: 45, tags: { tourism: 'wilderness_hut', name: `C${i}`, ...x } })) }).lieux;
  assert.deepEqual([a, b, c, d].map(x => abrite(x)), [false, false, false, true]); assert.deepEqual(etatOsm({ access: 'yes' }), {});
});
test('deux sources en désaccord : la capacité la plus basse et l’état connu gagnent', () => {
  const [m] = fusionner([L('cabane', 'Chalances', { places: 8, confort: {} })], [{ ...lire('Chalances', { places: 6, mur: 'Oui', coord: [7, 45] }), coord: [7, 45] }], [7, 45]); assert.equal(m.places, 6); assert.equal(m.mur, true);
  const [r] = fusionner([L('refuge', 'Gardé', { places: 60, confort: {} })], [{ ...lire('Gardé', { places: 40 }, 10), coord: [7, 45] }], [7, 45]); assert.equal(r.places, 60);
});
test('un groupe de six ne dort pas dans une cabane de deux places', () => {
  const z = { lieux: [L('cabane', 'Rubren', { places: 2 }), L('cabane', 'Razis', { places: 10 }), L('cabane', 'Inconnue'), L('refuge', 'Petit', { places: 4 }), L('refuge', 'Grand', { places: 40 }), L('cabane', 'Bergerie ruinée', { places: 10 })] };
  assert.deepEqual(nuitsPossibles(z, 'mixte', 4, false, 6).map(l => l.nom), ['Razis', 'Inconnue', 'Grand']); assert.deepEqual(nuitsPossibles(z, 'mixte', 4, false, 2).map(l => l.nom), ['Rubren', 'Razis', 'Inconnue', 'Petit', 'Grand']); assert.deepEqual(nuitsPossibles(z, 'refuge', 4, true, 6).map(l => l.nom), ['Grand']);
  assert.throws(() => enchainements({ lieux: [{ id: 'A1', type: 'parking', nom: 'P', coord: [7.02, 45], alt: 1500 }, ...z.lieux] }, nettoyer({ jours: 5, mode: 'mixte', personnes: 6 })), /3 abris écartés : fermé, en ruine, ouvert au vent, ou trop petit pour 6 personnes/);
});
test('replis proches : jamais une ruine, un abri fermé ou sans mur', () => {
  const t = { etapes: [{ coords: [[7, 45, 2000], [7.01, 45, 2000]], points: [] }] }, l = [L('cabane', 'Ouverte'), L('cabane', 'Ruines du haut'), L('refuge', 'Fermé', { etat: 'Fermé' }), L('cabane', 'Trois murs', { mur: true })]; assert.deepEqual(refugesAutour(t, l).map(x => x.nom), ['Ouverte']);
});
test('avant de compter sur une cabane, la fiche dit ce qu’il faut savoir', () => {
  const a = avisNuit(L('cabane', 'X', { places: 8, cle: true, confort: { maj: 2019 } }), 6, 2026).join(' '); assert.match(a, /Clé à récupérer/); assert.match(a, /ses 8 places peuvent être prises\. Prends de quoi dormir dehors/); assert.match(a, /Dernières nouvelles en 2019/);
  assert.match(avisNuit(L('cabane', 'Y'), 6, 2026).join(' '), /capacité inconnue/); assert.deepEqual(avisNuit(L('refuge', 'Z', { places: 40 }), 6, 2026), []); assert.equal(places({ places: 2 }, 6), '2 places, vous êtes 6'); assert.equal(places({ places: 0 }, 6), 'aucune place prévue pour dormir');
});
test('un bivouac et la casemate voisine du même nom restent deux lieux', () => {
  const osm = [L('cabane', 'Bivacco Carmagnola', { places: null, confort: {}, coord: [6.94351, 44.54864] })], r = (nom, x, places) => ({ ...lire(nom, { places }), coord: [x, 44.5486] });
  for (const l of [[r('Casemate Carmagnola', 6.9436, 0), r('Bivouac Carmagnola', 6.9442, 10)], [r('Bivouac Carmagnola', 6.9442, 10), r('Casemate Carmagnola', 6.9436, 0)]]) { const f = fusionner(osm, l, [6.94, 44.54]), v = n => f.find(x => x.nom === n); assert.equal(f.length, 2); assert.equal(v('Bivacco Carmagnola').places, 10); assert.equal(v('Casemate Carmagnola').places, 0); }
  assert.equal(fusionner(osm, [r('Abri militaire', 6.9436, 4)], [6.94, 44.54]).length, 1);
});
