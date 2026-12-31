// La position en direct : une course simulée, avec le bruit du GPS et le délai du réseau, vue depuis l'autre téléphone.
import test from 'node:test'; import assert from 'node:assert/strict';
import { distance } from '../src/geo.js'; import { avance, doitPartir, pointVu, vitesse } from '../src/direct.js'; import { doitEnvoyer, positionSaine } from '../src/groupe.js';
// 40 minutes à 3 m/s environ sur un sentier qui tourne, avec 2 minutes d'arrêt. Une mesure tous les 10 m, comme sur l'iPhone. `regle(d, x, t)` décide des envois.
export function simuler(regle, { graine = 1, duree = 2400, allure = 3, dessin = pointVu } = {}) {
  let r = graine; const hasard = () => (r = (r * 16807) % 2147483647) / 2147483647, T0 = 1.8e12; let p = [6.9, 45.5], cap = 0, bx = 0, by = 0, mesure = null, recents = [], d = null, recu = null; const route = [], erreurs = []; let envois = 0;
  for (let s = 0; s < duree; s++) {
    const t = T0 + s * 1000, arret = s > 1200 && s < 1320, u = arret ? 0 : allure * (.85 + .3 * hasard()); if (s % 25 === 0) cap += (hasard() - .5) * 2.4; cap += (hasard() - .5) * .15; p = avance(p, [Math.cos(cap) * u, Math.sin(cap) * u], 1);
    bx = bx * .95 + (hasard() - .5) * 2; by = by * .95 + (hasard() - .5) * 2; const vue = avance(p, [bx, by], 1);
    if (!mesure || distance(mesure.p, vue) >= 10) { mesure = { p: vue, quand: t }; recents = [...recents.filter(y => t - y.quand <= 2e4), mesure]; }
    // Écran verrouillé, l'app ne se réveille qu'à une nouvelle mesure.
    if (mesure.quand === t) { const x = { ...mesure, v: vitesse(recents, t) }; if (regle(d, x, t)) { d = { t, quand: x.quand, p: x.p, v: x.v }; envois++; route.push({ a: t + 1500, x: { ...x, etat: 'marche' } }); } }
    while (route.length && route[0].a <= t) recu = route.shift().x; if (recu && s > 60) erreurs.push(distance(dessin(recu, t), p));
  }
  erreurs.sort((a, b) => a - b); return { heure: Math.round(envois * 3600 / duree), moyenne: erreurs.reduce((a, b) => a + b, 0) / erreurs.length, pire: erreurs[Math.floor(erreurs.length * .95)] };
}
const brut = x => x.p;
test('quelqu’un regarde : bien plus juste qu’avant, avec moins d’envois qu’un point toutes les 5 secondes', () => {
  for (const allure of [1.2, 3]) for (const graine of [1, 7, 42]) {
    const avant = simuler((d, x, t) => doitEnvoyer(d, x.p, t), { graine, allure, dessin: brut }), fixe = simuler((d, x, t) => !d || t - d.t >= 5e3, { graine, allure, dessin: brut }), neuf = simuler((d, x, t) => doitPartir(d, x, t, { vu: true, course: true }), { graine, allure }), seul = simuler((d, x, t) => doitPartir(d, x, t, { course: true }), { graine, allure });
    if (process.env.VOIR) console.log(allure, graine, JSON.stringify({ avant, fixe, neuf, seul }));
    assert.ok(neuf.moyenne < 15 && neuf.moyenne < avant.moyenne / 3, `erreur ${neuf.moyenne}`); assert.ok(neuf.pire < 40, `pire ${neuf.pire}`); assert.ok(neuf.heure < fixe.heure * .75, `${neuf.heure} envois`); assert.ok(seul.heure <= 120);
  }
});
test('à l’arrêt et sans nouvelle, on ne devine pas', () => { const t = 1.8e12, x = { p: [6.9, 45.5], quand: t, v: [3, 0], etat: 'marche' }; assert.ok(Math.abs(distance(pointVu(x, t + 1e4), x.p) - 30) < 1); assert.deepEqual(pointVu(x, t + 26e3), x.p); assert.deepEqual(pointVu({ ...x, etat: 'arrive' }, t + 1e4), x.p); assert.deepEqual(vitesse([{ p: avance(x.p, [3, 0], -10), quand: t - 1e4 }, x], t + 12e3), [0, 0]); assert.deepEqual(vitesse([{ p: avance(x.p, [3, 0], -10), quand: t - 1e4 }, x], t), [3, 0]); assert.equal(vitesse([x], t), null); });
test('ouvrir la carte le dit aux autres tout de suite, puis de temps en temps', () => { const t = 1.8e12, d = { t: t - 6e3, quand: t - 6e3, p: [6.9, 45.5], v: null, regarde: 0 }, x = { p: d.p, quand: t, v: [0, 0] }; assert.ok(doitPartir(d, x, t, { yeux: true })); assert.ok(!doitPartir({ ...d, regarde: t + 84e3 }, x, t, { yeux: true })); assert.ok(!doitPartir(d, x, t, {})); assert.ok(!doitPartir({ ...d, t: t - 1e3 }, x, t, { yeux: true })); });
test('une vitesse absurde est refusée, son absence acceptée', () => { const x = { prenom: 'Léa', lat: 45.5, lon: 7.1, alt: 2400, precision: 8, quand: Date.now(), jour: null, km: 2, fil: '', etat: 'marche' }; assert.ok(positionSaine(x)); assert.ok(positionSaine({ ...x, v: [3, -1.2], regarde: Date.now() })); for (const v of ['3', [3], [99, 0], [NaN, 0]]) assert.ok(!positionSaine({ ...x, v })); });
