// Traces Camptocamp : lecture, voisinage, licence, et suivi sur le réseau de l'app.
import test from 'node:test'; import assert from 'node:assert/strict';
import { enGeojson, lireTraceSerree, tracesAutour } from '../src/traces-camptocamp.js'; import { TRACES } from '../src/traces-camptocamp-donnees.js'; import { distance } from '../src/geo.js'; import { gpx, kml } from '../src/export.js';
const long = l => l.reduce((m, p, i) => m + (i ? distance(l[i - 1], p) : 0), 0) / 1000;
test('chaque trace se lit et garde sa longueur', () => { for (const t of TRACES) { const l = lireTraceSerree(t.trace); assert.ok(l.every(([x, y]) => x > -5 && x < 10 && y > 42 && y < 51), t.nom); assert.ok(Math.abs(long(l) - t.km) < t.km * .1, `${t.nom} ${long(l)}`); } });
test('autour d’un lieu : Pariou est là, refermé, et rien à Paris', () => { const [x, ...reste] = tracesAutour([2.9706, 45.7961]); assert.equal(reste.length, 0); assert.equal(x.camptocamp.id, 835609); assert.deepEqual(x.lignes[0][0], x.lignes[0].at(-1)); assert.deepEqual(tracesAutour([2.35, 48.85]), []); });
test('copie libre et fichiers : licence et crédit', () => {
  const g = enGeojson(); assert.equal(g.features.length, TRACES.length); assert.match(g.source, /Camptocamp\.org.*ODbL/); assert.ok(g.features.every(f => /routes\/history\/\d+/.test(f.properties.versions)));
  const p = { id: 'a', nom: 'A', coord: [6, 45], alt: 1000 }, t = { nom: 'Essai', etapes: [{ titre: 'E', km: 1, dplus: 1, dmoins: 1, alertes: [], coords: [[6, 45, 1000], [6.01, 45, 1000]], points: [p, p] }], bilan: { estBoucle: true }, cols: [] };
  assert.doesNotMatch(gpx(t), /Camptocamp/); for (const f of [gpx, kml]) assert.match(f({ ...t, camptocamp: { id: 1 } }), /Camptocamp\.org/); assert.match(gpx({ ...t, camptocamp: { id: 1 } }, 0), /Camptocamp/);
});
