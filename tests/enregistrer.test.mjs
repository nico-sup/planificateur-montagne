import test from 'node:test'; import assert from 'node:assert/strict';
import { confirmer, enregistrer, enregistres, estEnregistre, nouvelle } from '../src/enregistrer.js';
import { aPartager } from '../src/vote.js'; import { tracePrevue } from '../src/depart.js';
const neuf = (x = {}) => nouvelle({ id: 1, criteres: {}, props: [{ nom: 'A' }, { nom: 'B' }, { nom: 'C' }], ...x });
test('enregistrer : un seul itinéraire de la recherche, et on peut annuler', () => {
  const s = neuf(); assert.equal(estEnregistre(s, s.props[1]), false); const annuler = enregistrer(s, 1); assert.deepEqual(enregistres(s), [1]); assert.ok(estEnregistre(s, s.props[1])); assert.ok(!estEnregistre(s, s.props[0])); assert.equal(tracePrevue({ ...s, ouverte: 'A' }), 1);
  const encore = enregistrer(s, 2); assert.deepEqual(enregistres(s), [1, 2]); encore(); assert.ok(!s.provisoire); annuler(); assert.ok(s.provisoire); assert.deepEqual(enregistres(s), []);
});
test('enregistrer : un séjour d’avant le bouton reste entier', () => { const s = { id: 1, criteres: {}, props: [{ nom: 'A' }, { nom: 'B' }] }; assert.ok(s.props.every(t => estEnregistre(s, t))); enregistrer(s, 0)(); assert.equal(JSON.stringify(s), JSON.stringify({ id: 1, criteres: {}, props: [{ nom: 'A' }, { nom: 'B' }] })); });
test('enregistrer : ce qui est commencé s’enregistre seul, pas une simple lecture', () => {
  assert.ok(confirmer(neuf({ ouverte: 'A', coches: {}, marche: { A: {} }, fiches: { 0: {} } })).provisoire);
  for (const x of [{ marche: { B: { j: 1 } } }, { activites: { B: [{ id: 1 }] } }, { pret: { B: { ok: 1 } } }, { groupe: { id: 'g', i: 1 } }, { favori: true, ouverte: 'B' }, { coches: { 'B|Lampe': 1 }, ouverte: 'B' }]) { const s = confirmer(neuf(x)); assert.ok(!s.provisoire); assert.deepEqual(enregistres(s), [1]); }
  assert.deepEqual(enregistres(confirmer(neuf(), { id: 1, i: 2 })), [2]);
});
test('enregistrer : la marque ne part pas avec un séjour partagé', () => { const s = neuf(); assert.ok(!('provisoire' in aPartager(s, 0))); enregistrer(s, 0); assert.ok(!('garde' in aPartager(s, 0).props[0])); });
