import test from 'node:test'; import assert from 'node:assert/strict';
import { jourDuCalendrier, jourPropose, ordonner, tracePrevue } from '../src/depart.js';
const trace = (nom, n = 3) => ({ nom, etapes: Array.from({ length: n }, () => ({})) }), sejour = (id, x = {}) => ({ id, criteres: {}, props: [trace('A'), trace('B')], fiches: {}, ...x }), J = '2027-07-10';
test('l’itinéraire retenu : séjour en cours, puis groupe, puis le dernier ouvert', () => {
  assert.equal(tracePrevue(sejour(1)), -1); assert.equal(tracePrevue(sejour(1, { props: [trace('A')] })), 0); assert.equal(tracePrevue(sejour(1, { ouverte: 'B' })), 1);
  assert.equal(tracePrevue(sejour(1, { ouverte: 'B', groupe: { i: 0 } })), 0); assert.equal(tracePrevue(sejour(1, { ouverte: 'B', groupe: { i: null, vote: true } })), -1); assert.equal(tracePrevue(sejour(1, { ouverte: 'A' }), { id: 1, i: 1 }), 1);
  assert.equal(tracePrevue(sejour(1, { fiches: { 1: {} } })), 1); assert.equal(tracePrevue(sejour(1, { fiches: { 0: {}, 1: {} } })), -1); assert.equal(tracePrevue(sejour(1, { ouverte: 'effacée', activites: { B: [] } })), 1);
});
test('le jour vient du calendrier, sinon du premier jour pas encore marché', () => {
  const s = sejour(1, { criteres: { date: '2027-07-09' } }), t = s.props[0]; assert.equal(jourDuCalendrier(s, t, J), 1); assert.equal(jourDuCalendrier(s, t, '2027-07-01'), null); assert.equal(jourDuCalendrier(s, t, '2027-07-20'), null);
  assert.equal(jourDuCalendrier(s, t, J, { id: 1, jours: 3, debut: '2027-07-08' }), 2); const u = sejour(2, { activites: { A: [{ j: 0 }] } }); assert.equal(jourPropose(u, u.props[0], J), 1);
  const v = sejour(3, { activites: { A: [{ j: 0 }, { j: 1 }, { j: 2 }] } }); assert.equal(jourPropose(v, v.props[0], J), 0); assert.equal(jourPropose(sejour(4, { criteres: { date: '2027-08-01' } }), t, J), 0);
});
test('l’ordre : en cours, aujourd’hui, déjà commencé, bientôt, puis les plus récents', () => {
  const l = [sejour(1, { ouverte: 'A' }), sejour(2, { ouverte: 'A' }), sejour(3), sejour(4, { ouverte: 'A', criteres: { date: '2027-07-20' } }), sejour(5, { ouverte: 'A', activites: { A: [{ j: 0, debut: 9 }] } }), sejour(6, { criteres: { date: J } }), sejour(7)];
  assert.deepEqual(ordonner(l, J, { id: 7, i: 0 }).map(s => s.id), [7, 6, 5, 4, 2, 1, 3]);
});
