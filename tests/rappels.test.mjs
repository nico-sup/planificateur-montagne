import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { idee, prevoir, rythme } from '../src/rappels.js';
const J = 864e5, lundi = new Date(2027, 0, 4, 9).getTime(), act = (jours, type = 'rando', x = {}) => ({ x: { debut: lundi - jours * J, duree: 1800, km: 3, type, ...x } }), jour = x => (new Date(x.quand).getDay() + 6) % 7;
const faire = (plus = {}) => prevoir({ rappels: { idee: true, defi: false, heure: '18:30' }, defi: null, sport: 'souvent', gouts: { activites: ['trail', 'yoga'], gouts: ['foret'] }, activites: [], maintenant: lundi, ...plus }), DEFI = { idee: false, defi: true, heure: '18:30' };
test('une idée selon le rythme, à l’heure choisie, et plus rare si l’app reste fermée', () => {
  const l = faire(); assert.deepEqual(l.map(x => [x.i, jour(x)]), [[2, 2], [5, 5], [12, 5]]); assert.equal(new Date(l[0].quand).getHours(), 18); assert.equal(new Date(l[0].quand).getMinutes(), 30);
  assert.deepEqual(faire({ sport: 'intense' }).map(x => x.i), [1, 3, 5, 12]); assert.deepEqual(faire({ sport: 'hebdo' }).map(x => x.i), [5, 12]); assert.equal(faire({ sport: 'rare' }).length, 1); assert.equal(rythme('rythme:2', 'intense'), 2); assert.equal(rythme('rythme:6'), 3); assert.equal(rythme('dehors', 'souvent'), 2);
});
test('la semaine bien remplie reste muette, comme un jour déjà gagné ou une activité en cours', () => {
  const mardi = lundi + J, mercredi = lundi + 2 * J; assert.deepEqual(faire({ maintenant: mercredi, activites: [act(0)] }).map(x => x.i), [3, 10]); assert.deepEqual(faire({ maintenant: mercredi, activites: [act(0), act(-1)] }).map(x => x.i), [10]);
  assert.ok(!faire({ maintenant: mercredi, enRoute: true }).some(x => x.i === 0)); assert.ok(!faire({ maintenant: mercredi, activites: [act(-2)] }).some(x => x.i === 0)); assert.ok(faire({ maintenant: mardi + 12 * 36e5 }).every(x => x.quand > mardi + 12 * 36e5));
  assert.ok(faire({ maintenant: mercredi, activites: [act(-2, 'rando', { duree: 60, km: .1 })] }).some(x => x.i === 0), 'une minute ne compte pas');
});
test('le défi quotidien : chaque soir sauf les jours gagnés, puis de moins en moins', () => {
  const defi = { depuis: '2027-01-01', choix: 'jour', v: 1, but: 365 }; assert.deepEqual(faire({ rappels: DEFI, defi }).map(x => x.i), [0, 1, 2, 3, 4, 5, 6, 9, 13]); assert.ok(!faire({ rappels: DEFI, defi, activites: [act(0)] }).some(x => x.i === 0));
  assert.deepEqual(faire({ rappels: DEFI, defi: { ...defi, depuis: null } }), []); assert.deepEqual(faire({ rappels: DEFI, defi: null }), []);
});
test('les autres défis : une fois par semaine au plus, rien une fois tenus', () => {
  const r = (choix, plus) => faire({ rappels: DEFI, defi: { depuis: 'x', choix, v: 1, but: 50 }, ...plus }).map(x => x.i); assert.deepEqual(r('rythme:3'), [4, 11]); assert.deepEqual(r('rythme:3', { activites: [act(0)] }), [5, 11]); assert.deepEqual(r('rythme:1', { activites: [act(0)] }), [13]); assert.deepEqual(r('dehors'), [5, 12]); assert.deepEqual(r('sport:yoga', { activites: [act(0)] }), [12]);
  assert.deepEqual(faire({ rappels: DEFI, defi: { depuis: 'x', choix: 'dehors', v: 50, but: 50 } }), []);
});
test('jamais deux rappels le même jour', () => { for (const choix of ['jour', 'dehors', 'rythme:2', 'rythme:5']) { const l = faire({ rappels: { idee: true, defi: true, heure: '07:00' }, defi: { depuis: 'x', choix, v: 0, but: 99 } }).map(x => x.i); assert.equal(new Set(l).size, l.length); } });
test('l’idée suit les goûts et les activités récentes, sans jamais pousser vers une paroi ou une pente de neige', () => {
  const n = Math.floor(lundi / J), g = { activites: ['trail', 'yoga'], gouts: [] }; for (let i = 0; i < 400; i++) { assert.ok(['trail', 'yoga'].includes(idee(n + i, g, []).type)); assert.ok(['rando', 'yoga'].includes(idee(n + i, { activites: ['ferrata', 'alpi', 'skirando', 'raquettes'] }, [act(0, 'ferrata')]).type)); const s = idee(n + i, { activites: ['skifond', 'rando'], gouts: ['lacs'] }, []), m = new Date((n + i) * J + J / 2).getUTCMonth() + 1; if (m > 3 && m < 12) assert.equal(s.type, 'rando'); if (/eau/.test(s.texte)) assert.ok(m >= 5 && m <= 10); }
  const x = idee(n + 1, g, [act(0, 'trail')]); assert.equal(x.type, 'yoga'); assert.equal(x.titre, 'Après ta course'); assert.equal(idee(n + 1, {}, [act(0, 'rando')]).type, 'rando'); assert.equal(idee(n, { activites: ['trail'], gouts: ['foret'] }, []).texte, 'Quelques foulées en forêt, à ton allure ?');
});
