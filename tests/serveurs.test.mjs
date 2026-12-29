import test from 'node:test'; import assert from 'node:assert/strict'; import { overpass } from '../src/services.js';
test('serveurs de cartes : celui qui vient de répondre passe en tête, et on revient à l’autre s’il lâche', async () => {
  const vrai = globalThis.fetch, appels = []; let panne = /overpass-api\.de/; globalThis.fetch = async u => { const h = new URL(u).host; appels.push(h); if (panne.test(h)) throw new Error('panne'); return new Response(JSON.stringify({ elements: [{ id: appels.length }] })); };
  try {
    await overpass('a'); assert.deepEqual(appels, ['overpass-api.de', 'overpass.private.coffee']); appels.length = 0; // le premier refuse : le second prend le relais tout de suite
    await overpass('b'); await overpass('c'); assert.deepEqual(appels, ['overpass.private.coffee', 'overpass.private.coffee'], 'le serveur en panne n’est plus attendu'); appels.length = 0;
    panne = /private\.coffee/; await overpass('d'); await overpass('e'); assert.deepEqual(appels, ['overpass.private.coffee', 'overpass-api.de', 'overpass-api.de']);
  } finally { globalThis.fetch = vrai; }
});
test('une réponse incomplète ne met pas un serveur en tête', async () => {
  const vrai = globalThis.fetch, appels = []; globalThis.fetch = async u => { const h = new URL(u).host; appels.push(h); return new Response(JSON.stringify(/api\.de/.test(h) ? { remark: 'runtime error: Query timed out', elements: [] } : { elements: [] })); };
  try { await overpass('f'); appels.length = 0; await overpass('g'); assert.deepEqual(appels, ['overpass.private.coffee']); } finally { globalThis.fetch = vrai; }
});
test('une coupure d’un instant ne fait pas échouer la recherche du lieu', async () => {
  const { chercherLieu } = await import('../src/services.js'), vrai = globalThis.fetch; let n = 0; globalThis.fetch = async () => { if (++n < 3) throw new TypeError('coupé'); return new Response(JSON.stringify([{ display_name: 'Ceillac', lon: '6.77', lat: '44.66', address: { country_code: 'fr' } }])); };
  try { assert.equal((await chercherLieu('Ceillac')).pays, 'fr'); assert.equal(n, 3); n = -9; await assert.rejects(chercherLieu('Ceillac'), /injoignable/); } finally { globalThis.fetch = vrai; }
});
