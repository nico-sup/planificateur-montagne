import test from 'node:test'; import assert from 'node:assert/strict';
import { appelSain, cercles, compterCercle, ranger } from '../src/amis.js'; import { collection, exploits, gagnees } from '../src/collection.js';
const l = (b, type, le = 0) => ({ b, de: b, uid: `u${b}`, type, le }), noms = x => x.map(y => y.b), vide = { amis: 0, abonnes: 0, suivis: 0, amisMax: 0, abonnesMax: 0, dates: {} };
test('ami : l’accord des deux, sinon une demande ou une attente', () => {
  const r = ranger([l('a', 'ami'), l('b', 'ami'), l('c', 'suit'), l('d', 'suit'), l('f', 'veut')], [l('a', 'ami'), l('c', 'ami'), l('d', 'suit', 1), l('e', 'suit', 2), l('g', 'veut')]);
  assert.deepEqual(noms(r.amis), ['a']); assert.deepEqual(noms(r.attente), ['b', 'f']); assert.deepEqual(noms(r.veulent), ['g']); assert.deepEqual(noms(r.demandes), ['c']); assert.deepEqual(noms(r.suivis), ['c', 'd']); assert.deepEqual(noms(r.abonnes), ['e', 'd']); assert.deepEqual(r.abonnes.map(x => x.retour), [false, true]); assert.equal(r.amis[0].uid, 'ua');
  // Un ami compte aussi comme abonné, dans les deux sens.
  const c = cercles(r); assert.deepEqual(noms(c.abonnes), ['a', 'e', 'd']); assert.deepEqual(noms(c.suivis), ['a', 'c', 'd']); const n = compterCercle(vide, ranger([l('a', 'ami')], [l('a', 'ami')]), '2026-12-31'); assert.deepEqual([n.amis, n.abonnes, n.suivis], [1, 1, 1]); assert.deepEqual(n.dates, { ami1: '2026-12-31', abonne1: '2026-12-31' });
});
test('un timbre atteint reste, avec son premier jour, même si un abonné part', () => {
  const un = compterCercle(vide, { amis: [1], abonnes: [], suivis: [] }, '2026-12-31'), x = compterCercle(un, { amis: [], abonnes: [], suivis: [] }, '2027-01-02'); assert.equal(x.abonnes, 0); assert.equal(x.abonnesMax, 1); assert.deepEqual(x.dates, { ami1: '2026-12-31', abonne1: '2026-12-31' });
  const ids = c => gagnees(collection(exploits([]), c)).map(y => y.id); assert.deepEqual(ids(x).sort(), ['abonne1', 'ami1']); assert.deepEqual(ids(vide), []); assert.deepEqual(ids({ ...vide, abonnesMax: 50 }).sort(), ['abonne1', 'abonne10', 'abonne50']);
});
test('une invitation bancale est ignorée', () => { const bon = { id: 'a'.repeat(22), code: 'b'.repeat(12), cle: 'c'.repeat(22), type: 'trail' }; assert.ok(appelSain(bon)); for (const x of [null, {}, { ...bon, type: 'x' }, { ...bon, id: '../x' }, { ...bon, cle: 3 }]) assert.ok(!appelSain(x)); });
