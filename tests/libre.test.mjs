import test from 'node:test'; import assert from 'node:assert/strict';
import { avancer, continuer, creer, morceaux, pauser, terminer } from '../src/activite.js';
import { allure, aRecaler, avecRelief, bilanLibre, recaler } from '../src/libre.js';
import { collection, exploits } from '../src/collection.js'; import { fiche, rassembler, saine } from '../src/journal.js';
const T = Date.parse('2026-08-01T06:00:00Z'), x = km => 6 + km / 78.6266, pres = (v, w, e) => assert.ok(Math.abs(v - w) < e, `${v} au lieu de ${w}`);
const neuve = (type = 'rando') => creer({ sejour: null, i: -1, nom: 'Randonnée', j: 0, type, libre: true, quand: T }), va = (a, km, s, alt = null) => avancer(a, null, { p: [x(km), 45], precision: 8, alt, quand: T + s * 1000 });
const marche = (a, km, alt = () => null) => { for (let k = 0; k <= km + 1e-9; k += .02) va(a, k, k * 900, alt(k)); return a; };
test('sans itinéraire : distance, temps, montée et tracé', () => { const a = marche(neuve(), 4, k => 1000 + k * 100), r = terminer(a, T + 36e5); pres(r.km, 4, .03); pres(r.dplus, 400, 20); assert.equal(r.dmoins, 0); assert.equal(r.duree, 3600); pres(r.mouvement, 3600, 30); assert.ok(r.libre); assert.equal(r.type, 'rando'); assert.ok(r.pts.length > 150); });
test('sur le plat, une altitude qui tremble ne fait pas de montée', () => { let n = 1; const bruit = () => { n = n * 16807 % 2147483647; return 1000 + (n / 2147483647 - .5) * 16; }; const r = terminer(marche(neuve(), 5, bruit), T + 5e6); assert.ok(r.dplus <= 30, `${r.dplus} m`); });
test('pause et voiture ne comptent pas', () => { const a = marche(neuve(), 1); pauser(a, T + 1e6); assert.equal(va(a, 2, 1500), false); continuer(a, T + 2e6); va(a, 2, 2001); pres(a.km, 1, .02); va(a, 12, 2300); pres(a.km, 1, .02); assert.equal(terminer(a, T + 23e5).duree, 1300); assert.equal(morceaux(a).length, 1); });
test('téléphone en veille : le trou est en ligne droite, et dit estimé', () => { const a = neuve(); va(a, 0, 0); va(a, 1, 900); pres(a.km, 1, .01); pres(a.estime, 1, .01); });
test('sans altitude, la montée reste inconnue, puis vient du relief', async () => {
  const r = terminer(marche(neuve(), 2), T + 18e5); assert.equal(r.max, null); assert.ok(aRecaler(r)); const y = recaler(r, lon => 1000 + (lon - 6) * 78.6266 * 100); pres(y.dplus, 200, 12); pres(y.max, 1200, 3); assert.ok(!aRecaler(y)); assert.equal(y.km, r.km); assert.equal(recaler(r, () => NaN), null);
  const plat = await avecRelief(r, async () => new Float32Array(65536).fill(1234)); assert.equal(plat.dplus, 0); assert.equal(plat.max, 1234); assert.equal(await avecRelief(r, async () => { throw new Error('pas de réseau'); }), null);
});
test('sur une paroi, l’altitude du téléphone est gardée', () => { assert.ok(!aRecaler(terminer(marche(neuve('ferrata'), 1, k => 1000 + k * 100), T + 1e6))); assert.ok(aRecaler(terminer(marche(neuve('ferrata'), 1), T + 1e6))); });
test('l’allure : minutes par kilomètre en courant', () => { assert.equal(allure(10, 3000, 'trail'), '5:00 /km'); assert.equal(allure(1, 299.7, 'trail'), '5:00 /km'); assert.equal(allure(4, 3600, 'rando'), '4 km/h'); assert.equal(allure(0, 3600, 'trail'), null); });
test('elle rejoint « Mes activités » et la collection, une seule fois', () => {
  const a = fiche({ id: null }, 'Course à pied', terminer(marche(neuve('trail'), 5, k => 1000 + k * 100), T + 5e6)), b = bilanLibre(a); assert.ok(saine(a)); assert.equal(rassembler([], [a])[0].sejour, null); const r = collection(exploits([], [b], [b])); pres(r.total.km, 5, .05); assert.ok(r.total.activites.has('trail'));
  const g = collection(exploits([], [], [bilanLibre({ ...a, x: { ...a.x, guide: true } })])); assert.equal(g.total.km, 0); assert.equal(bilanLibre({ ...a, x: { ...a.x, km: .2 } }), null);
});
