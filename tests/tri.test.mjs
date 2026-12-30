import test from 'node:test'; import assert from 'node:assert/strict';
import { auSoleil, decalage, ensoleiller, partSoleil, positionSoleil, soleilEtape } from '../src/ensoleillement.js';
import { beauxSpots, bornes, classer, filtreActif, passe, technicite, TRIS } from '../src/tri.js';
const plat = { alt: () => 1000 }, LIEU = [6.5, 45], c = { saison: 'ete', date: '2027-07-15' };
const etape = (o = {}) => ({ coords: Array.from({ length: 41 }, (_, i) => [6.5, 45 + i * .002, 1000]), km: 8.9, dplus: 0, heures: 3, sections: [], ...o });
test('position du soleil : midi solaire au sud, matin à l’est, soir à l’ouest', () => {
  const p = h => positionSoleil(Date.parse('2027-06-21T00:00:00Z') + h * 36e5, LIEU);
  const [h, a] = p(11.6); assert.ok(Math.abs(h - 68.4) < .3, h); assert.ok(Math.abs(a - 180) < 3, a);
  assert.ok(p(5)[1] > 55 && p(5)[1] < 90); assert.ok(p(18)[1] > 270 && p(18)[1] < 305); assert.ok(p(23.5)[0] < 0);
  const hiver = positionSoleil(Date.parse('2027-12-21T11:32:00Z'), LIEU); assert.ok(Math.abs(hiver[0] - 21.6) < .3);
  const sud = positionSoleil(Date.parse('2027-01-15T00:49:00Z'), [170, -44]); assert.ok(sud[1] < 15 || sud[1] > 345, 'au sud, le soleil de midi est au nord');
});
test('une montagne à l’est cache le soleil du matin, pas celui du soir', () => {
  const mur = { alt: lon => (lon > 6.51 && lon < 6.53 ? 2500 : 1000) };
  assert.equal(auSoleil(mur, LIEU, 30, 90), false); assert.equal(auSoleil(mur, LIEU, 30, 270), true); assert.equal(auSoleil(mur, LIEU, 75, 90), true); assert.equal(auSoleil(plat, LIEU, -1, 90), false);
  assert.equal(auSoleil({ alt: () => NaN }, LIEU, 30, 90), null, 'sans relief, on ne sait pas');
});
test('l’heure : celle du téléphone près de chez soi, celle du méridien au loin', () => { assert.equal(decalage('2027-07-15', 6.5, 2), 2); assert.equal(decalage('2027-07-15', 86, 2), 6); });
test('part au soleil d’une étape : tout au plat, moins derrière un mur', () => {
  assert.equal(soleilEtape(etape(), plat, '2027-07-15', 2), 1); const mur = { alt: lon => (lon > 6.51 && lon < 6.53 ? 1400 : 1000) }, x = soleilEtape(etape(), mur, '2027-07-15', 2); assert.ok(x > 0 && x < .9, x);
});
test('le calcul se garde, se refait si la date change vraiment, et n’invente rien', async () => {
  let n = 0; const t = { etapes: [etape(), etape()] }, charger = async () => { n++; return plat; }; assert.equal(partSoleil(t, c), null);
  assert.equal(await ensoleiller([t], c, null, charger), true); assert.equal(partSoleil(t, c), 1); assert.equal(await ensoleiller([t], c, null, charger), false); assert.equal(n, 1);
  assert.equal(partSoleil(t, { ...c, date: '2027-07-20' }), 1); assert.equal(partSoleil(t, { ...c, date: '2027-10-20' }), null);
  await ensoleiller([t], { ...c, date: '2027-10-20' }, { alt: () => NaN }); assert.equal(partSoleil(t, { ...c, date: '2027-10-20' }), null);
});
const p = (km, dplus, h, plus = {}) => ({ bilan: { km, dplus, heures: h, max: 2000 + km, difficulte: {} }, etapes: [etape(), etape()], spots: [], ...plus });
test('classer : le meilleur d’abord, sans mesure à la fin, à égalité l’ordre proposé', () => {
  const l = [p(30, 2000, 12, { beaute: 40 }), p(20, 2500, 10, { beaute: 80 }), p(25, 1500, 14)], ordre = k => classer(l, k, c).map(x => x[1]);
  assert.deepEqual(ordre('toi'), [0, 1, 2]); assert.deepEqual(ordre('beaute'), [1, 0, 2]); assert.deepEqual(ordre('court'), [1, 2, 0]); assert.deepEqual(ordre('doux'), [2, 0, 1]); assert.deepEqual(ordre('duree'), [1, 0, 2]); assert.deepEqual(ordre('soleil'), [0, 1, 2]); assert.deepEqual(ordre('inconnu'), [0, 1, 2]);
  const sens = (k, s) => classer(l, k, c, s).map(x => x[1]); assert.deepEqual(sens('court', 'decroissant'), [0, 2, 1]); assert.deepEqual(sens('court', 'croissant'), ordre('court')); assert.deepEqual(sens('beaute', 'croissant'), [0, 1, 2], 'sans mesure à la fin, dans les deux sens'); assert.deepEqual(sens('toi', 'croissant'), [0, 1, 2]);
});
test('ce qui est écrit sur les séjours', () => {
  const x = p(20, 1000, 11, { spots: ['lac', 'lac', 'cascade', 'eau'].map(type => ({ type })) }); assert.equal(beauxSpots(x).total, 3); assert.equal(TRIS.spots.dit(x), '2 lacs, 1 cascade'); assert.equal(TRIS.duree.dit(x), '5 h 30 de marche par jour'); assert.equal(TRIS.technique.dit(x), 'Aucun passage difficile');
  x.etapes[0].sections = [{ parts: [0, 0, 1200, 300] }]; assert.equal(TRIS.technique.dit(x), '300 m très difficiles, 1,2 km difficiles'); assert.equal(technicite(x).note, 2100);
  const ancien = p(20, 1000, 11); ancien.bilan.difficulte = { T3: 100, 'T4 et plus': 200 }; assert.equal(technicite(ancien).tres, 200);
  for (const [k, t] of Object.entries(TRIS)) if (k !== 'toi') { assert.ok(t.note(c).length > 10); assert.doesNotMatch(String(t.dit(p(20, 1000, 11), c)), /undefined|NaN/); }
});
test('filtrer : bornes tirées des séjours, un bout libre ne filtre pas', () => {
  const l = [p(20.4, 1000, 10), p(31.2, 2050, 14)]; assert.deepEqual(bornes('km', l, c), [20, 32]); assert.deepEqual(bornes('dplus', l, c), [1000, 2100]); assert.equal(bornes('soleil', l, c), null); assert.equal(bornes('km', [l[0], l[0]], c), null);
  assert.ok(passe(l[0], { km: [null, 25] }, c)); assert.ok(!passe(l[1], { km: [null, 25] }, c)); assert.ok(!passe(l[0], { km: [null, 25], dplus: [1500, null] }, c)); assert.ok(passe(l[0], { soleil: [50, null] }, c), 'mesure inconnue : le séjour reste');
  assert.ok(!filtreActif({})); assert.ok(!filtreActif({ km: null })); assert.ok(filtreActif({ km: [null, 25] }));
});
