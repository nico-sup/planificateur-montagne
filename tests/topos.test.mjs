import test from 'node:test'; import assert from 'node:assert/strict';
import { TOPOS } from '../src/topos-camptocamp.js';
import { LU, TEXTES } from '../src/topos-textes.js';
import { TOPOS_DANS_APP } from '../src/topos-reglage.js';
import { execFileSync } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { comparerCotes, LICENCE, liensTopo, toposEtape } from '../src/topos.js';
const ids = l => l.map(x => `${x.t.id} ${x.lien}`), bocchette = TOPOS.find(t => t.id === 183584);

test('chaque topo a ce que demande la licence : titre, auteurs, versions, date', () => {
  assert.ok(TOPOS.length); assert.match(LICENCE, /by-sa\/3\.0/);
  assert.match(LU, /^\d{4}-\d\d-\d\d$/); assert.deepEqual(Object.keys(TEXTES).map(Number).sort(), TOPOS.map(t => t.id).sort());
  for (const t of TOPOS.map(t => ({ ...t, ...TEXTES[t.id] }))) { assert.ok(t.titre && t.original && t.auteurs.length && t.resume.length && t.points.length, t.titre); assert.match(t.maj, /^\d{4}-\d\d-\d\d$/); assert.equal(new Set(t.auteurs).size, t.auteurs.length); const u = liensTopo(t); assert.equal(u.corriger, `https://www.camptocamp.org/routes/edit/${t.id}/fr`); assert.match(u.versions, /history/); }
  assert.equal(new Set(TOPOS.map(t => t.id)).size, TOPOS.length);
});
test('rien de ce que Camptocamp interdit dans une app payante : ni photo, ni sortie', () => assert.doesNotMatch(JSON.stringify([TOPOS, TEXTES]), /outings|\/images|\.jpe?g|NC-ND/i));
test('suivre la via ferrata, la croiser ou passer au loin ne se confondent pas', () => {
  assert.deepEqual(ids(toposEtape({ coords: bocchette.points })).slice(0, 1), ['183584 sur']);
  const [x, y] = bocchette.points[1]; assert.ok(ids(toposEtape({ coords: [[x - .004, y], [x + .004, y]] })).includes('183584 pres'));
  assert.deepEqual(toposEtape({ coords: [[7.1, 45.55], [7.12, 45.56]] }), []); assert.deepEqual(toposEtape({}), []);
});
test('une course d’alpinisme n’est jamais annoncée sur le chemin', () => { for (const t of TOPOS.filter(t => t.type === 'alpi')) assert.ok(toposEtape({ coords: [...t.points, ...t.points] }).every(x => x.t.id !== t.id || x.lien === 'pres')); });
test('deux cotations différentes : la plus haute, et on le dit', () => {
  assert.match(comparerCotes({ cote: 3, carte: 2 }).texte, /différentes.*3 sur 6 pour Camptocamp, 2 sur 6 pour la carte\. Prépare-toi pour 3/);
  assert.match(comparerCotes({ cote: 1, carte: 3 }).texte, /Prépare-toi pour 3/); assert.equal(comparerCotes({ cote: 2, carte: 2 }).accord, true); assert.match(comparerCotes({ cote: 2 }).texte, /à confirmer/); assert.equal(comparerCotes({}), null);
});
test('les textes sont retirés des apps tant que le réglage est à false', { skip: TOPOS_DANS_APP }, () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'topos-')), p = path.join(d, 'ios/App/App/public'), lancer = () => execFileSync(process.execPath, [new URL('../scripts/retirer-topos.mjs', import.meta.url).pathname, d], { stdio: 'pipe' }); fs.mkdirSync(p, { recursive: true });
  const texte = JSON.stringify(TEXTES); fs.writeFileSync(path.join(p, 'topos-textes-ABC.js'), texte); fs.writeFileSync(path.join(p, 'app.js'), 'rien'); lancer(); assert.deepEqual(fs.readdirSync(p), ['app.js']);
  fs.writeFileSync(path.join(p, 'app.js'), texte); assert.throws(lancer, /encore dans l'app/); fs.rmSync(d, { recursive: true });
});
