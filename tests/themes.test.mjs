// Thèmes : les réglages d'avant basculent une fois, sans toucher au reste.
import test from 'node:test'; import assert from 'node:assert/strict';
const o = {}; globalThis.localStorage = { getItem: k => o[k] ?? null, setItem: (k, v) => { o[k] = String(v); }, removeItem: k => { delete o[k]; } };
globalThis.document = { documentElement: { dataset: {} }, dispatchEvent() {} };
const { changer, poser, reglage, THEMES, traduire } = await import('../src/themes.js'), vider = x => { for (const k of Object.keys(o)) delete o[k]; Object.assign(o, x); };
test('ancien réglage : chaque univers devient un thème proche, clair ou sombre respecté', () => {
  for (const [u, m, t] of [['classique', 'clair', 'clair'], ['classique', 'sombre', 'sombre'], ['classique', 'auto', 'auto'], [null, null, 'auto'], ['sorciers', 'sombre', 'crepuscule'], ['sorciers', 'clair', 'aurore'], ['quete', 'clair', 'ocre'], ['quete', 'sombre', 'sombre'], ['armure', 'clair', 'clair'], ['armure', 'sombre', 'lichen'], ['inconnu', 'n’importe quoi', 'auto']]) assert.equal(traduire(u, m), t, `${u} ${m}`);
});
test('la bascule se fait une fois, et les séjours restent', () => {
  vider({ 'pm-univers': 'sorciers', 'pm-mode': 'sombre', 'pm-criteres': '{"zone":"Ceillac"}', 'pm-carte-vraie': '1' }); poser();
  assert.deepEqual(o, { 'pm-theme': 'crepuscule', 'pm-criteres': '{"zone":"Ceillac"}', 'pm-carte-vraie': '1' }); assert.deepEqual(document.documentElement.dataset, { theme: 'crepuscule', mode: 'sombre', carte: 'vraie' });
  changer({ choix: 'ocre' }); assert.equal(reglage().choix, 'ocre'); assert.equal(document.documentElement.dataset.mode, 'clair');
});
test('premier lancement ou réglage abîmé : comme le téléphone, sans rien écrire', () => { vider({}); poser(); assert.deepEqual(o, {}); assert.ok(THEMES[document.documentElement.dataset.theme]); o['pm-theme'] = 'constructor'; assert.equal(reglage().choix, 'auto'); });
