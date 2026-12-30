import test from 'node:test'; import assert from 'node:assert/strict'; import { readdirSync, readFileSync } from 'node:fs';
const lire = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
test('le même nom partout, et l’identifiant d’origine', async () => {
  const { NOM } = await import('../src/nom.js'), cap = JSON.parse(lire('capacitor.config.json'));
  assert.equal(cap.appName, NOM); assert.equal(cap.appId, 'io.github.nicosup.altisente');
  assert.ok(lire('ios/App/App/Info.plist').includes(`<string>${NOM}</string>`)); assert.ok(lire('android/app/src/main/res/values/strings.xml').includes(`"app_name">${NOM}<`));
  assert.ok(lire('docs/index.html').match(/<title>([^<]*)/)[1].includes(NOM)); assert.equal(JSON.parse(lire('docs/app.webmanifest')).name, NOM);
  for (const f of readdirSync(new URL('../docs/', import.meta.url))) if (/\.(js|html|webmanifest)$/.test(f)) assert.doesNotMatch(lire(`docs/${f}`), /Altisente|[Uu]pside(?![Dd]own)|[Uu]pwild/, f);
});
