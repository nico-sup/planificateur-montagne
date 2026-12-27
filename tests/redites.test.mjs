// Revenir sur ses pas : ce qui est compté, et ce qui est écarté.
import test from 'node:test'; import assert from 'node:assert/strict';
import { PART_MAX, propres, redites, revient, surSesPas } from '../src/redites.js';
const LAT = 1 / 110570, LON = 1 / (111320 * Math.cos(45 * Math.PI / 180)), pt = (x, y, z = 1000) => [7 + x * LON, 45 + y * LAT, z], pres = (a, b, e = 60) => assert.ok(Math.abs(a - b) < e, `${a} au lieu de ${b}`);
test('redites : un aller-retour compte tout le retour', () => { const r = redites([[pt(0, 0), pt(1000, 0), pt(0, 0)]]); pres(r.m, 1000); pres(r.long, 1000); });
test('redites : ressortir d’un refuge par le même chemin compte, même le lendemain', () => { const r = redites([[pt(0, 0), pt(2000, 0), pt(2000, 800)], [pt(2000, 800), pt(2000, 0), pt(4000, 0)]]); pres(r.m, 800, 80); assert.ok(r.parJour[1] > 700 && r.parJour[0] === 0); });
test('redites : un sentier jumeau à 15 m compte, un vrai autre chemin non', () => { pres(redites([[pt(0, 0), pt(1500, 0), pt(1500, 15), pt(0, 15)]]).m, 1500, 80); assert.equal(redites([[pt(0, 0), pt(1500, 0), pt(1500, 400), pt(0, 400), pt(0, 60)]]).m, 0); });
test('redites : des lacets et un croisement ne comptent presque pas', () => {
  const l = []; for (let i = 0; i < 8; i++) l.push(pt(i % 2 ? 400 : 0, i * 20, 1000 + i * 40)); assert.ok(redites([l]).m < 100, String(redites([l]).m));
  assert.ok(redites([[pt(0, 0), pt(1000, 0), pt(1000, 500), pt(500, 500), pt(500, -500)]]).m < 120);
});
const p = (nom, repeteKm, demiTourKm = 0, note = 0) => ({ nom, note, bilan: { km: 50, repeteKm, demiTourKm } });
test('propres : les séjours qui reviennent sur leurs pas sortent s’il y a assez d’autres choix', () => {
  const l = [p('a', 0), p('revient', 50 * PART_MAX + 1), p('b', .5), p('demi-tour', 2, 1.9), p('c', 1)]; assert.deepEqual(propres(l, undefined, 3).map(x => x.nom), ['a', 'b', 'c']); assert.equal(propres(l, undefined, 4).length, 4); assert.ok(revient(l[3].bilan)); assert.deepEqual(propres([p('seul', 9)], undefined, 0), []); assert.equal(propres([p('seul', 9)]).length, 1);
  assert.deepEqual(propres(l, x => +(x.nom === 'revient'), 3).map(x => x.nom), ['a', 'revient', 'b', 'c']);
});
test('note : rien pour un croisement, beaucoup pour un vrai retour', () => { assert.equal(surSesPas(p('a', .5).bilan), 0); assert.ok(surSesPas(p('a', 8, 7.9).bilan) > 70); assert.ok(surSesPas({ km: 10, repeteKm: 10, demiTourKm: 10 }) <= 80); assert.equal(surSesPas({}), 0); });
