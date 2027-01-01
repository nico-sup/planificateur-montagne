import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { idees, lirePseudo, MAX, nommer, propre, RESERVES, souciPseudo } from '../src/pseudo.js'; import { carre, denuder, jpegNu, GOUTS, LOISIRS, MOTIFS, PRATIQUES, pratiquesPropres } from '../src/public.js';
const lu = t => { const x = lirePseudo(t); return x.souci ? null : x.pseudo; };
test('pseudo : majuscules, accents et espaces donnent le même', () => { for (const t of ['Nicolas_B', ' nicolas b ', '@NICOLAS_B', 'Nicolás B', 'nicolas-b']) assert.equal(lu(t), 'nicolas_b'); assert.equal(propre('Ильяс'), ''); });
test('pseudo : ce qui est refusé', () => { for (const t of ['', 'ab', 'a'.repeat(MAX + 1), '.nico', 'nico.', 'ni..co', '___', 'Upfar', 'secours', 'moi@exemple.fr', 'https://facebook.com/nico', 'www.nico.fr']) assert.equal(lu(t), null, t); });
test('Instagram : le nom du profil, quel que soit le lien', () => {
  for (const t of ['https://www.instagram.com/Nico.Sup/', 'instagram.com/nico.sup', 'https://instagram.com/nico.sup?igsh=MTIz&utm_source=qr', 'http://m.instagram.com/nico.sup#x', 'https://instagram.com/_u/nico.sup', 'https://instagr.am/nico.sup', 'Mon profil : https://www.instagram.com/nico.sup?igsh=1 à bientôt', 'https://www.instagram.com/stories/nico.sup/123/', 'https://www.instagram.com/nico.sup/reel/abc/']) assert.equal(lu(t), 'nico.sup', t);
  for (const t of ['https://www.instagram.com/', 'https://www.instagram.com/p/Cabc/', 'https://www.instagram.com/reel/abc', 'https://www.instagram.com/share/xyz', 'https://notinstagram.com/nico.sup', 'https://instagram.com.pirate.fr/nico', 'https://www.instagram.com/%3Cimg%3E']) assert.equal(lu(t), null, t);
  assert.equal(lirePseudo('https://www.instagram.com/nico').insta, true); assert.equal(lirePseudo('nico').insta, false);
});
test('idées : proches, valables et différentes', () => { for (const p of ['nico', 'n'.repeat(30), 'a.b']) { const l = idees(p); assert.ok(l.length >= 3 && new Set(l).size === l.length && !l.includes(p)); for (const x of l) assert.equal(souciPseudo(x), null, x); } });
test('groupe : le pseudo s’ajoute seulement aux prénoms en double', () => {
  const P = { a: 'nico', b: 'nicolas_38', c: 'lea' }, e = nommer({ enLigne: true, membres: [{ uid: 'a', prenom: 'Nicolas' }, { uid: 'b', prenom: 'nicolas ' }, { uid: 'c', prenom: 'Léa' }, { uid: 'd', prenom: 'Nicolas' }], positions: [{ uid: 'b', prenom: 'nicolas' }] }, u => P[u]);
  assert.deepEqual(e.membres.map(m => m.prenom), ['Nicolas @nico', 'nicolas  @nicolas_38', 'Léa', 'Nicolas']); assert.equal(e.positions[0].prenom, 'nicolas @nicolas_38'); assert.deepEqual(e.membres.map(m => m.pseudo), ['nico', 'nicolas_38', 'lea', null]); assert.equal(e.enLigne, true);
});
test('règles du serveur : mêmes listes que dans l’app', () => { const r = fs.readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8'), liste = l => `[${l.map(x => `'${x}'`).join(', ')}]`; for (const l of [RESERVES, PRATIQUES.map(([k]) => k), [...GOUTS, ...LOISIRS].map(([k]) => k), MOTIFS.map(([k]) => k)]) assert.ok(r.includes(liste(l)), liste(l)); });
test('photo : rien de caché ne passe', () => {
  const bloc = (m, t) => { const x = Buffer.from(t); return [0xff, m, (x.length + 2) >> 8, (x.length + 2) & 255, ...x]; }, suite = [0xff, 0xda, 0, 2, ...Array(200).fill(7), 0xff, 0xd9], sale = Uint8Array.from([0xff, 0xd8, ...bloc(0xe0, 'JFIF'), ...bloc(0xe1, 'Exif GPS 45.09'), ...bloc(0xfe, 'chez moi'), ...bloc(0xdb, 'table'), ...suite]);
  assert.equal(jpegNu(sale), false); const net = denuder(sale); assert.equal(jpegNu(net), true); assert.ok(!Buffer.from(net).includes('GPS') && !Buffer.from(net).includes('chez moi') && Buffer.from(net).includes('table')); assert.equal(jpegNu(new Uint8Array(50000)), false); assert.equal(denuder(Uint8Array.from([1, 2, 3, 4])), null); assert.deepEqual(carre(900, 600), { x: 150, y: 0, c: 600 }); assert.deepEqual(pratiquesPropres(['trail', 'x', 'rando', 'trail']), ['rando', 'trail']);
});
test('un pseudo avec un @ devant et un point dedans se lit ; une adresse e-mail, non', () => {
  assert.equal(lirePseudo('@Tom.rando').pseudo, 'tom.rando'); assert.ok(lirePseudo('tom@exemple.fr').souci);
});
