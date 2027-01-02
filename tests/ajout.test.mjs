// Une activité ajoutée après coup : trace GPX, sans trace, séjour jour par jour.
import test from 'node:test'; import assert from 'node:assert/strict';
import { assembler, lireTrace } from '../src/ajout.js'; import { annee } from '../src/defi.js'; import { aRecaler, recaler } from '../src/libre.js'; import { morceaux } from '../src/activite.js'; import { saine } from '../src/journal.js';
const J = 864e5, debut = new Date('2027-01-01T08:00:00').getTime(), points = (t0, n = 200, heures = true) => Array.from({ length: n }, (_, i) => ({ c: [6 + i * .0002, 45], z: 1000 + i, t: heures ? t0 + i * 15000 : NaN }));
test('une trace avec ses heures, et une sans', () => {
  const t = lireTrace(points(debut)); assert.ok(Math.abs(t.km - 3.13) < .05, t.km); assert.equal(t.debut, debut); assert.equal(t.duree, 199 * 15); assert.ok(t.dplus >= 190 && t.dplus <= 199); assert.equal(t.mouvement, t.duree); assert.equal(t.max, 1199);
  const s = lireTrace(points(0, 200, false)); assert.equal(s.debut, null); const x = assembler('rando', [{ trace: s, debut, duree: 3600 }]); assert.ok(saine({ id: x.id, nom: 'a', x })); assert.equal(x.pts.at(-1)[3], 3600); assert.equal(x.duree, 3600); assert.equal(aRecaler(x), false, 'garde les altitudes du fichier');
});
test('une seconde par point : la trace est allégée, un saut n’est pas marché', () => {
  const l = Array.from({ length: 60000 }, (_, i) => ({ c: [6 + i * .00003, 45], z: null, t: debut + i * 1000 })); assert.ok(lireTrace(l).pts.length <= 6000);
  const saut = lireTrace([...points(debut, 50), ...points(debut + 36e5, 50).map(p => ({ ...p, c: [p.c[0] + 1, 45] }))]); assert.ok(saut.km < 2); assert.equal(saut.pts.filter(p => p[4] === 1).length, 2);
});
test('un séjour : un seul circuit, et chaque jour compte pour le défi', () => {
  const jours = [1, 0, 2].map(i => { const t = lireTrace(points(debut + i * J)); return { trace: t, debut: t.debut, duree: t.duree }; }), x = assembler('rando', jours); assert.equal(x.etapes.length, 3); assert.equal(x.debut, debut); assert.equal(morceaux(x).length, 3); assert.ok(Math.abs(x.km - 9.4) < .1); assert.equal(x.pts[x.etapes[2].de][3], 2 * 86400);
  const r = annee([{ x }], 2027, '2027-01-04'); assert.equal(r.n, 3); assert.equal(r.total, 3); assert.equal(r.types.rando, 3); const y = recaler(x, () => 1500); assert.deepEqual(y.etapes.map(e => e.dplus), [0, 0, 0]); assert.equal(y.etapes.length, 3);
});
test('sans trace, et en salle', () => { const x = assembler('trail', [{ debut, duree: 1800, km: 5, dplus: 50 }]); assert.deepEqual([x.km, x.dplus, x.pts.length, x.dit, x.salle], [5, 50, 0, true, undefined]); assert.equal(assembler('yoga', [{ debut, duree: 1800 }]).salle, true); });
