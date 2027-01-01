// La sauvegarde dans le compte : ce qui part, ce qui ne part jamais, et ce qui revient sans rien écraser.
import test from 'node:test'; import assert from 'node:assert/strict';
const m = new Map(); globalThis.localStorage = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) };
const S = await import('../src/sauvegarde.js'), { ecrire } = await import('../src/stockage.js'), { couper } = await import('../src/sauvegarde-serveur.js');
test('les secrets et ce qui est chiffré ne partent jamais', () => {
  for (const k of ['cle', 'cles', 'ign', 'accords', 'pret', 'moi', 'range', 'partage', 'fix', 'modo', 'notifs-tel', 'sauve', 'materiel', 'corps']) m.set(`pm-${k}`, '"x"');
  assert.deepEqual(Object.keys(S.lireReglages()).sort(), ['corps', 'materiel']); m.clear();
});
test('seul ce qui a changé part, sans les recherches provisoires ni le compte', () => {
  const x = { sejours: [{ id: 1, compte: 'u', nom: 'A' }, { id: 2, provisoire: true }], activites: [{ id: 9, compte: 'u', x: {} }], reglages: { theme: 'clair' } }, l = S.aEnvoyer(x, {});
  assert.deepEqual(l.map(y => y.cle), ['reglages', 'a9', 's1']); assert.ok(!l.some(y => /compte/.test(y.texte)));
  const faits = Object.fromEntries(l.map(y => [y.cle, [y.e, 1]])); assert.deepEqual(S.aEnvoyer(x, faits), []); x.sejours[0].nom = 'B'; assert.deepEqual(S.aEnvoyer(x, faits).map(y => y.cle), ['s1']);
  assert.deepEqual(S.aEnvoyer(x, faits, false), [], 'pas signalé, pas regardé'); S.salir('s1'); assert.deepEqual(S.aEnvoyer(x, faits, false).map(y => y.cle), ['s1']);
});
test('un effacement est toujours dit, et seulement pour une copie qui existe', () => { m.clear(); S.retirerCopie('s4'); assert.deepEqual(S.lireEtat().retraits, []); S.noterEtat({ faits: { s4: ['e', 1] } }); S.retirerCopie('s4'); S.retirerCopie('s4'); assert.deepEqual(S.lireEtat().retraits, ['s4']); });
test('un réglage écrit prévient la sauvegarde', () => { let n = 0; S.surChangement(() => n++); ecrire(localStorage, 'pm-materiel', '[]'); ecrire(localStorage, 'pm-fix', '1'); assert.equal(n, 1); S.surChangement(() => {}); });
test('le retour complète les listes, et ne remplace un réglage que sur un téléphone vide', () => {
  const ici = { materiel: '[{"id":1,"nom":"ici"}]', theme: 'clair' }, la = { materiel: '[{"id":1,"nom":"la"},{"id":2}]', theme: 'sombre', corps: '{"taille":170}', cle: 'volée' };
  const r = S.unirReglages(ici, la, false); assert.deepEqual(JSON.parse(r.materiel), [{ id: 1, nom: 'ici' }, { id: 2 }]); assert.equal(r.theme, undefined); assert.equal(r.corps, la.corps); assert.equal(r.cle, undefined);
  assert.equal(S.unirReglages(ici, la, true).theme, 'sombre'); assert.equal(JSON.parse(S.unirReglages(ici, la, true).materiel).length, 2);
});
test('une pièce lourde est coupée sans rien perdre', () => { const o = new Uint8Array(2e6).map((_, i) => i % 251), l = couper(o); assert.equal(l.length, 3); assert.deepEqual(Buffer.concat(l), Buffer.from(o)); assert.equal(couper(new Uint8Array(0)).length, 1); });
test('clés des groupes : hors de la sauvegarde, réunies au retour, une clé abîmée est ignorée', () => {
  const a = 'a'.repeat(22), b = 'b'.repeat(22), c = 'c'.repeat(22); m.clear(); m.set('pm-cles', JSON.stringify({ [a]: c })); assert.ok(!JSON.stringify(S.lireReglages()).includes(c));
  assert.deepEqual(JSON.parse(S.unirCles(JSON.stringify({ [a]: c }), JSON.stringify({ [a]: b, [b]: b, x: 'y' }))), { [a]: c, [b]: b }); assert.equal(S.unirCles('', 'abîmé'), null);
});
