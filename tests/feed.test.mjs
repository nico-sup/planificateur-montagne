import test from 'node:test'; import assert from 'node:assert/strict';
import { ciel, cordee, enPost, lirePost, moment, reliefDe, souciCommentaire } from '../src/feed.js';
import { distance } from '../src/geo.js';
const trace = Array.from({ length: 200 }, (_, i) => [6.9 + i * .0005, 45.9 + Math.sin(i / 20) * .003, 1000 + i * 5]), x = { nom: 'Crête', type: 'rando', km: 12.34, dplus: 987, duree: 7261, debut: new Date(2027, 0, 1, 7).getTime(), lignes: [trace] };
test('ce qui part : ni heure, ni vitesse, ni bouts cachés', () => {
  const { post: p } = enPost(x, { nom: 'Crête', texte: 'Belle neige', tags: ['calme', 'inconnu'], distance: 500, photos: [] }, [], () => .5); assert.equal(p.ciel, 'matin'); assert.equal(p.duree, 7260); assert.equal(p.dplus, 990); assert.deepEqual(p.tags, ['calme']); assert.ok(!('debut' in p) && !('v' in p));
  const lu = lirePost('u', 'i', { ...p, le: 5, nbB: 1, nbC: 0 }); assert.ok(distance(lu.lignes[0][0], trace[0]) >= 300); assert.equal(lu.relief.length, 48); assert.ok(lu.relief[0] > 1000, 'l’altitude du départ reste cachée');
  const tout = enPost(x, { nom: 'C', distance: 0 }, []).post; assert.ok(distance(lirePost('u', 'i', { ...tout, le: 5 }).lignes[0][0], trace[0]) < 20); assert.equal(lirePost('u', 'i', { ...tout, le: 5 }).relief[0], 1000);
});
test('séance sans tracé, mots refusés, publications bancales', () => {
  assert.equal(enPost({ ...x, type: 'yoga', lignes: [] }, { nom: 'Yoga' }, []).post.trace, ''); assert.ok(enPost(x, { nom: 'Crête', texte: 'appelle le 06 12 34 56 78' }, []).souci); assert.ok(souciCommentaire('')); assert.ok(souciCommentaire('va sur www.pub.com')); assert.ok(!souciCommentaire('Bravo !'));
  for (const d of [null, {}, { nom: 'x', le: 1, km: -1, dplus: 1, duree: 1 }, { nom: 'x', le: 1, km: 1, dplus: 'a', duree: 1 }]) assert.equal(lirePost('u', 'i', d), null); assert.equal(reliefDe([[[1, 1], [1, 2]]], [], 0), '');
});
test('moments et montée commune', () => {
  const ici = new Date(2027, 0, 2, 20).getTime(); assert.equal(moment(new Date(2027, 0, 2, 9), ici), 'Ce matin'); assert.equal(moment(new Date(2027, 0, 1, 23), ici), 'Hier'); assert.equal(ciel(new Date(2027, 0, 1, 23)), 'nuit');
  const c = cordee([{ uid: 'a', dplus: 800, le: ici }, { uid: 'b', dplus: 700, le: ici }, { uid: 'b', dplus: 9000, le: ici - 9 * 864e5 }], ici); assert.equal(c.m, 1500); assert.equal(c.gens, 2); assert.equal(c.passe[1], 1465);
});
