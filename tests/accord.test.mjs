import test from 'node:test'; import assert from 'node:assert/strict';
import { contenu, empreinte, enPret, etatAccords, manque } from '../src/accord.js';
const A = 'a'.repeat(20), c = { genre: 'remise', preteur: A, objets: ['tente', 'corde'], etat: 'bon', defauts: ' aucun ', du: '2027-07-01', au: '2027-07-05', valeur: '120', surprise: 1 }, m = (moi, le, piece) => ({ moi, le, piece });
test('accord : seulement les champs prévus, sans matériel de sécurité, défauts obligatoires', () => { const x = contenu(c); assert.deepEqual(x.objets, ['tente']); assert.equal(x.defauts, 'aucun'); assert.equal(x.surprise, undefined); assert.equal(contenu({ ...c, defauts: ' ' }), null); assert.match(manque({ ...c, defauts: '' }), /défauts/); assert.match(manque({ ...c, au: '2027-06-01' }), /avant/); assert.equal(manque(c), ''); });
test('accord : signé par l’autre seulement, sur le même contenu, puis figé jusqu’au retour', async () => {
  const k = contenu(c), e = await empreinte('1', k), p = m(true, 1, { type: 'accord', id: '1', c, nom: 'Tom' }), s = (moi, x = {}) => m(moi, 2, { type: 'signe', id: '1', empreinte: e, nom: 'Léa', ...x });
  assert.equal((await etatAccords([p, s(true)])).remise.signe, false, 'pas à la place de l’autre'); assert.equal((await etatAccords([p, s(false, { empreinte: 'x' })])).remise.signe, false, 'contenu changé');
  const r = await etatAccords([p, s(false)]); assert.equal(r.remise.signe, true); assert.deepEqual(r.remise.noms, { moi: 'Tom', autre: 'Léa' }); assert.ok(enPret(r, Date.parse('2027-07-20'))); assert.ok(!enPret(r, Date.parse('2027-09-01')));
  // Corriger annule la proposition ; une fois signé, plus rien ne change. Le retour vise l'accord signé.
  const p2 = m(false, 3, { type: 'accord', id: '2', c: { ...c, etat: 'use' }, nom: 'Léa' }); assert.equal((await etatAccords([p, p2, s(false)])).remise.id, '2'); assert.equal((await etatAccords([p, p2, s(false)])).remise.signe, false); assert.equal((await etatAccords([p, s(false), p2])).remise.id, '1');
  const q = { genre: 'retour', de: '1', etat: 'identique' }, t = m(false, 4, { type: 'accord', id: '3', c: q, nom: 'Léa' }), f = m(true, 5, { type: 'signe', id: '3', empreinte: await empreinte('3', contenu(q)), nom: 'Tom' }); assert.equal((await etatAccords([t])).retour, null);
  const z = await etatAccords([p, s(false), t, f]); assert.ok(z.retour.signe); assert.ok(!enPret(z, 0)); assert.ok((await etatAccords([t, f], r)).retour.signe, 'depuis ma copie'); assert.equal((await etatAccords([p, s(false), t, f, p2])).remise.id, '2', 'nouveau prêt après le retour'); assert.notEqual(await empreinte('1', k), await empreinte('1', { ...k, valeur: null }));
});
test('secteur : plusieurs recherches ne disent jamais mieux que le carreau', async () => {
  const { carreau, eloignement } = await import('../src/pret.js'); // deux maisons d'un même carreau donnent la même distance, d'où que l'on cherche
  const x = carreau([5.701, 45.101]), y = carreau([5.849, 45.199]); assert.equal(x, y); for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { const z = carreau([5.77 + j * .15, 45.15 + i * .1]); assert.equal(eloignement(z, x), eloignement(z, y)); }
});
