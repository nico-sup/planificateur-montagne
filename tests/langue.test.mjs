// L'app en anglais : le dictionnaire est complet et cohérent, et le moteur rend des phrases entières.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { normer, traducteur } from '../src/traduire.js';
const mots = JSON.parse(readFileSync(new URL('../src/anglais.json', import.meta.url), 'utf8')), t = traducteur(mots), trous = s => new Set([...s.matchAll(/\{(\d+)/g)].map(m => m[1]));
test('dictionnaire : clés bien écrites, et aucune partie inventée dans la traduction', () => {
  for (const [fr, en] of Object.entries(mots)) { assert.equal(normer(fr), fr, fr); assert.ok(en.trim(), fr); const a = trous(fr); for (const n of trous(en)) assert.ok(a.has(n), `${fr} → ${en}`); }
});
test('aucun texte de l’app sans anglais', () => { const s = fileURLToPath(new URL('../scripts/textes-a-traduire.mjs', import.meta.url)); assert.match(execFileSync(process.execPath, [s], { encoding: 'utf8' }), /Tout est traduit/); });
test('phrases, nombres, dates et heures', () => {
  for (const [fr, en] of [['Réglages', 'Settings'], ['1 234,5 km', '1,234.5 km'], ['12,3 km', '12.3 km'], ['mercredi 30 décembre', 'Wednesday 30 December'], ['1er mai', '1 May'], ['J2', 'D2'], ['3 jours', '3 days'], ['04 50 53 16 89', '04 50 53 16 89'], ['+41 27 967 12 34', '+41 27 967 12 34'], [' Créer ', ' Create ']]) assert.equal(t(fr.replace(/ (?=\d{3})/g, '\u202f')).replaceAll('\u00a0', ' '), en);
  assert.equal(t('3 h 30, 8 km'), '3\u00a0h\u00a030, 8\u00a0km', 'un nombre reste collé à son unité');
});
test('les noms de lieux et les messages écrits par des gens restent tels quels', () => { for (const s of ['Refuge du Goûter', 'Col de la Croix du Bonhomme', 'Névache', 'Camille', 'On se retrouve chez moi pour le café demain']) assert.equal(t(s), s); });
test('un texte très long ne bloque jamais la page', () => { const d = Date.now(); t('le lac et le col, puis un refuge ; '.repeat(120)); assert.ok(Date.now() - d < 1500); });
const memoire = o => ({ getItem: k => o[k] ?? null, setItem: (k, v) => { o[k] = String(v); }, removeItem: k => { delete o[k]; } });
test('la langue se demande une seule fois, à la première ouverture ou après une mise à jour, jamais pendant un séjour', async () => {
  const o = {}; globalThis.localStorage = memoire(o); const l = await import('../src/langue.js');
  assert.equal(l.premiereFois(), true); assert.equal(l.langue(), 'fr'); l.noterLangue('en'); assert.equal(l.premiereFois(), false); assert.equal(l.langue(), 'en');
  delete o['pm-langue']; o['pm-profil'] = '{}'; assert.equal(l.premiereFois(), true); assert.equal(l.langue(), 'fr'); o['pm-sejour'] = '{}'; assert.equal(l.premiereFois(), false); o['pm-langue'] = 'xx'; assert.equal(l.langue(), 'fr');
});
test('description libre en anglais : comprise comme en français', async () => {
  const { enTournures, comprendre } = await import('../src/envies.js'); const e = comprendre(enTournures('Starting from La Grave, via Lac du Goléon, night 1 at Refuge du Goléon, avoid glaciers, stay below 3,000 m'));
  assert.equal(e.depart, 'La Grave'); assert.equal(e.altMax, 3000); assert.ok(e.nuits.some(n => n.n === 1 && /Goléon/.test(n.nom))); assert.ok(JSON.stringify(e.lieux).includes('Goléon'));
});
