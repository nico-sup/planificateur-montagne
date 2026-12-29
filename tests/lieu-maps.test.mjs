import test from 'node:test'; import assert from 'node:assert/strict';
globalThis.document ??= { documentElement: { dataset: {} } };
const { aFiche, ficheMaps, pointMaps, vueGoogle } = await import('../src/lieu-maps.js');
const q = u => new URL(u).searchParams.get('query'), col = { type: 'col', nom: 'Col du Bonhomme', coord: [6.7066048, 45.735009, 2329] };
test('la fiche porte le nom et la commune', () => { assert.equal(q(ficheMaps(col, 'Les Contamines-Montjoie')), 'Col du Bonhomme, Les Contamines-Montjoie'); assert.equal(q(ficheMaps({ ...col, nom: 'Col du Breuil / Colle dal Breuil' }, 'La Thuile')), 'Col du Breuil, La Thuile'); assert.equal(q(ficheMaps({ ...col, type: 'village', nom: 'Beaufort' }, 'beaufort')), 'Beaufort'); });
test('sans commune, un col garde son point exact plutôt qu’un homonyme', () => { assert.equal(ficheMaps(col), pointMaps(col.coord)); assert.equal(q(ficheMaps({ ...col, type: 'refuge', nom: 'Refuge des Mottets' })), 'Refuge des Mottets 45.735009,6.706605'); });
test('un lieu sans vrai nom n’a pas de fiche', () => { assert.ok(aFiche(col)); for (const p of [{ type: 'point de vue', nom: 'Belvédère' }, { type: 'cascade', nom: 'Cascade (Les Chapieux)' }, { type: 'parking', nom: 'Parking' }, { type: 'col', nom: '' }]) assert.ok(!aFiche(p)); });
test('la vue Google vise le passage', () => assert.equal(new URL(vueGoogle(col.coord)).searchParams.get('viewpoint'), '45.735009,6.706605'));
