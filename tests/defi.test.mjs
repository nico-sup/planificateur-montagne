// Le défi « une activité par jour » : jours, série avec repos, types, timbres, ce qui voyage.
import test from 'node:test'; import assert from 'node:assert/strict';
import { annee, bilan, compte, ecrireTypes, exploitsDefi, lirePublic, semaine, series } from '../src/defi.js';
import { seance, terminer } from '../src/activite.js';
import { unirReglages } from '../src/sauvegarde.js';
const a = (jour, type, min, km = 0) => ({ x: { ...seance(type, +new Date(`${jour}T10:00:00`), min * 60), km, salle: !km } });
test('dix minutes ou un kilomètre suffisent', () => { assert.ok(compte({ duree: 600, km: 0 })); assert.ok(compte({ duree: 300, km: 1 })); assert.ok(!compte({ duree: 599, km: .9 })); });
test('un repos par semaine ne casse pas la série, deux de suite si', () => {
  assert.deepEqual(series('1110111', 6), { serie: 6, record: 6 }); assert.deepEqual(series('1110011', 6), { serie: 2, record: 3 }); assert.deepEqual(series('1101011', 6), { serie: 2, record: 3 });
  assert.equal(series('1110', 3).serie, 3, 'aujourd’hui pas encore fait n’est pas un jour manqué'); assert.deepEqual(series('0000', 3), { serie: 0, record: 0 });
});
test('l’année : un jour compte une fois, chaque activité compte pour son type', () => {
  const l = [a('2027-01-01', 'escalade', 90), a('2027-01-01', 'renfo', 15), a('2027-01-02', 'trail', 30, 5), a('2027-01-03', 'yoga', 5), a('2026-12-31', 'rando', 60, 4)], r = annee(l, 2027, '2027-01-03');
  assert.equal(r.n, 2); assert.equal(r.total, 3); assert.equal(r.serie, 2); assert.equal(r.fait, false); assert.equal(r.jours.length, 365); assert.deepEqual(r.types, { escalade: 1, renfo: 1, trail: 1 }); assert.equal(annee([], 2028, '2028-03-01').jours.length, 366); assert.equal(semaine(r).filter(x => x.fait).length, 2);
  const p = lirePublic({ an: r.an, jours: r.jours, types: ecrireTypes(r.types), total: r.total }); assert.deepEqual(bilan(p, '2027-01-03'), r);
});
test('ce qui arrive bancal est ignoré', () => { assert.equal(lirePublic({ an: 2027, jours: '101', types: '', total: 1 }), null); assert.equal(lirePublic(null), null); assert.deepEqual(lirePublic({ an: 2027, jours: '0'.repeat(365), types: '<b>:3,yoga:2', total: 2 }).types, { yoga: 2 }); });
test('les timbres de distance : une seule sortie, à pied, jamais la somme', () => {
  const fin = l => exploitsDefi(l).at(-1); assert.equal(fin([a('2027-01-01', 'trail', 30, 4), a('2027-01-02', 'rando', 30, 4)]).uneFois, 4); assert.equal(fin([a('2027-01-01', 'trail', 30, 4.96)]).uneFois, 5); assert.equal(fin([a('2027-01-01', 'skifond', 60, 12)]).uneFois, 0);
  assert.equal(fin([a('2026-12-31', 'yoga', 20), a('2027-01-01', 'yoga', 20)]).parAn, 1, 'les jours se comptent par année');
});
test('une séance sans GPS garde son temps, et la durée corrigée', () => { const d = Date.now() - 36e5, s = { ...seance('muscu', d, 0) }; assert.equal(terminer(s, Date.now(), 1500).duree, 1500); assert.equal(terminer(s, Date.now(), 1500).km, 0); });
test('la sauvegarde réunit les timbres du défi', () => { const r = unirReglages({ defi: JSON.stringify({ montre: false, dates: { an7: '2027-01-07' } }) }, { defi: JSON.stringify({ montre: true, dates: { d5: '2026-05-01' } }) }, false); assert.deepEqual(JSON.parse(r.defi), { montre: false, dates: { an7: '2027-01-07', d5: '2026-05-01' } }); });
