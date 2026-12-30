import test from 'node:test'; import assert from 'node:assert/strict'; import { readdirSync, readFileSync } from 'node:fs';
// Le nom à l'essai ne sort jamais en public : ni son mot, ni son dessin dans ce que sert le site.
test('le site publié s’appelle Altisente, sans trace du nom à l’essai', async () => {
  const { MOT } = await import('../src/logos.js'), trace = MOT.match(/ d="([^"]{60})/)[1], docs = new URL('../docs/', import.meta.url);
  for (const f of readdirSync(docs)) { const s = readFileSync(new URL(f, docs), 'latin1'); assert.doesNotMatch(s, /upside(?!down)|upwild/i, f); assert.ok(!s.includes(trace), f); }
  assert.match(readFileSync(new URL('index.html', docs), 'utf8'), /<title>[^<]*Altisente/); assert.equal(JSON.parse(readFileSync(new URL('app.webmanifest', docs))).name, 'Altisente');
});
