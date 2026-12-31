import test from 'node:test'; import assert from 'node:assert/strict'; import { lisible } from '../src/lisible.js';
test('guillemets, ponctuation et unités restent avec leur mot', () => {
  const v = s => lisible(s).replaceAll('\u00a0', '_');
  assert.equal(v('Touche « Enregistrer » : le séjour va dans « Séjours ».'), 'Touche «_Enregistrer_»_: le séjour va dans «_Séjours_».');
  assert.equal(v('Refuge complet ? 12 km, 3 h 30 et 2 jours'), 'Refuge complet_? 12_km, 3_h_30 et 2_jours'); assert.equal(v('10 mètres de 4 maisons'), '10 mètres de 4 maisons'); assert.equal(lisible(lisible('« a »')), lisible('« a »'));
});
