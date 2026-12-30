import assert from 'node:assert/strict';
import test from 'node:test';
import { enEnvoi, enSejour, lireResume, sansFiche } from '../src/envoi.js';
const seance = () => ({ id: 7, nom: 'Écrins', favori: true, envies: 'dormir au calme', groupe: { id: 'g', cle: 'secret' }, equipe: ['Lea'], fiches: { 0: 'Partir de Lyon' }, criteres: { jours: 1, saison: 'ete', activite: 'rando', depart: { nom: 'Lyon' }, date: '2027-07-01', budget: 300, notes: 'code du portail' }, props: [{ nom: 'Tour', etapes: [{ km: 10, dplus: 500, max: 2000, trace: [] }], bilan: { km: 10 } }] });
test('ce qui part ne dit ni d’où, ni quand, ni avec qui', () => {
  const x = sansFiche(enEnvoi(seance(), 0)), t = JSON.stringify(x);
  assert.doesNotMatch(t, /Lyon|2027|300|portail|calme|secret|Lea/); assert.equal(x.props.length, 1); assert.equal(x.criteres.jours, 1);
});
test('un envoi bancal est refusé', () => {
  for (const x of [null, 1, 'a', [], {}, { nom: 'x', criteres: [], props: [] }, { nom: 'x', criteres: {}, props: [{}] }]) assert.equal(enSejour(x), null);
  for (const r of [null, {}, { nom: 3, jours: 1, km: 1, dplus: 1 }, { nom: 'x', jours: NaN, km: 1, dplus: 1 }]) assert.equal(lireResume(r), null);
});
