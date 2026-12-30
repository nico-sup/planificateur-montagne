// À qui sont les données : deux comptes sur le même téléphone ne se voient jamais.
import test from 'node:test'; import assert from 'node:assert/strict';
const stockage = () => { const o = {}; return new Proxy(o, { get: (_, k) => (k === 'getItem' ? n => o[n] ?? null : k === 'setItem' ? (n, v) => { o[n] = String(v); } : k === 'removeItem' ? n => { delete o[n]; } : o[k]), ownKeys: () => Object.keys(o), getOwnPropertyDescriptor: (_, k) => (k in o ? { value: o[k], enumerable: true, configurable: true } : undefined) }); };
globalThis.localStorage = stockage(); globalThis.sessionStorage = stockage();
const { corpsGarde, noterCorps, estInvite, jeter, noterInvite, noterProfil, profilGarde, ranger, reprendre, uidGarde } = await import('../src/mien.js'), { adopter, garder, lire, lister, rendre, sansCompte } = await import('../src/stock.js');
const L = globalThis.localStorage, s = id => ({ id, nom: `S${id}`, criteres: {}, props: [{ etapes: [] }] });
test('ce qui existait avant la connexion revient au premier compte, et à lui seul', async () => {
  L.setItem('pm-criteres', '{"zone":"Ceillac"}'); await garder(s(1)); assert.equal(await sansCompte(), 1);
  assert.equal(reprendre('lea'), true); await adopter('lea'); noterProfil({ prenom: 'Léa' }); assert.equal(await sansCompte(), 0); assert.equal(L.getItem('pm-criteres'), '{"zone":"Ceillac"}'); assert.equal((await lister()).length, 1); assert.equal(reprendre('lea'), false);
});
test('en partant : rien ne reste visible, ni clé payante, ni position', async () => {
  L.setItem('pm-cle', 'sk-secret'); L.setItem('pm-fix', '{}'); L.setItem('pm-univers', 'quete'); L.setItem('pm-cles', '{"g":"K"}'); sessionStorage.setItem('pm-cle', 'sk-secret'); ranger();
  assert.equal(uidGarde(), null); assert.equal(profilGarde(), null); assert.deepEqual(Object.keys(L).sort(), ['pm-range', 'pm-univers']); assert.equal(Object.keys(sessionStorage).length, 0); assert.ok(!/sk-secret/.test(L.getItem('pm-range'))); assert.equal((await lister()).length, 0); assert.equal(await lire(1), null);
});
test('la personne suivante a les siens, puis chacun retrouve les siens', async () => {
  reprendre('tom'); await adopter('tom'); assert.equal((await lister()).length, 0); assert.equal(L.getItem('pm-criteres'), null); assert.equal(L.getItem('pm-cles'), null); L.setItem('pm-criteres', '{"zone":"Névache"}'); await garder(s(2)); assert.deepEqual((await lister()).map(x => x.id), [2]); ranger();
  reprendre('lea'); assert.deepEqual((await lister()).map(x => x.id), [1]); assert.equal(L.getItem('pm-criteres'), '{"zone":"Ceillac"}'); assert.equal(L.getItem('pm-cles'), '{"g":"K"}'); assert.equal(await lire(2), null);
});
test('compte effacé : ses réglages ne sont pas rangés, ceux des autres restent', () => { jeter(); assert.deepEqual(Object.keys(JSON.parse(L.getItem('pm-range'))), ['tom']); assert.equal(uidGarde(), null); });
test('invité qui part : ses séjours restent, sans groupe, et le compte suivant les reprend', async () => {
  reprendre('invite-1'); noterInvite(true); assert.equal(estInvite(), true); await garder({ ...s(9), groupe: { id: 'g', i: 0 } }); await rendre(uidGarde()); jeter(); assert.equal(estInvite(), false); assert.equal(uidGarde(), null); assert.equal(await sansCompte(), 1);
  reprendre('eva'); await adopter('eva'); assert.deepEqual((await lister()).map(x => [x.id, x.groupe]), [[9, undefined]]); jeter();
});
test('taille, sexe et sport : sur ce téléphone seulement, rangés avec la personne, effacés avec elle', async () => {
  const { avecCorps } = await import('../src/profil.js'), ancien = { prenom: 'Zoé', taille: 170, genre: 'femme', sport: 'rare', groupes: [] };
  reprendre('zoe'); assert.equal(corpsGarde(), null); assert.equal(avecCorps(ancien, corpsGarde()).taille, 170); noterCorps({ taille: null, genre: '', sport: 'souvent' });
  assert.deepEqual(avecCorps(ancien, corpsGarde()), { ...ancien, taille: null, genre: '', sport: 'souvent' }); ranger(); assert.equal(corpsGarde(), null);
  reprendre('zoe'); assert.equal(corpsGarde().sport, 'souvent'); jeter(); assert.equal(corpsGarde(), null); assert.ok(!/zoe/.test(L.getItem('pm-range') || ''));
});
