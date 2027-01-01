import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
const range = () => { const m = {}; return Object.defineProperties(m, { getItem: { value: k => m[k] ?? null }, setItem: { value: (k, v) => { m[k] = String(v); } }, removeItem: { value: k => { delete m[k]; } } }); };
globalThis.localStorage = range(); globalThis.sessionStorage = range();
const { lireFichier, reprendreDonnees } = await import('../src/donnees.js');
const base = JSON.parse(fs.readFileSync(new URL('./app/sejour.json', import.meta.url))), fichier = (sejours, reglages = {}) => JSON.stringify({ fait: '2026-12-29T00:00:00Z', reglages, sejours });
test('un fichier étranger ou abîmé est refusé', () => { for (const t of ['', 'x', '[]', '{}', '{"sejours":[]}', 'null']) assert.equal(lireFichier(t), null); });
test('le groupe et le compte ne suivent pas, un séjour abîmé est compté à part', () => { const d = lireFichier(fichier([{ ...base, id: 1, groupe: { nom: 'x' }, compte: 'u' }, { id: 2 }, null])); assert.equal(d.sejours.length, 1); assert.ok(!('groupe' in d.sejours[0]) && !('compte' in d.sejours[0])); assert.equal(d.illisibles, 2); });
test('réglages : rien de présent n’est remplacé, ni clé, ni profil, ni séjour en cours inconnu ; le carnet se complète sans doublon', async () => {
  localStorage.setItem('pm-univers', 'classique'); localStorage.setItem('pm-carnet', JSON.stringify([{ sejour: 1, date: '2026-07-01' }]));
  const t = fichier([], { univers: 'autre', mode: 'sombre', aide: 1, cle: 'sk', profil: { prenom: 'A' }, sejour: { id: 9 }, carnet: [{ sejour: 1, date: '2026-07-01' }, { sejour: 2, date: '2026-08-01' }] });
  await reprendreDonnees(t); await reprendreDonnees(t); assert.equal(localStorage.getItem('pm-univers'), 'classique'); assert.equal(localStorage.getItem('pm-mode'), 'sombre'); assert.equal(localStorage.getItem('pm-aide'), '1');
  for (const k of ['pm-cle', 'pm-profil', 'pm-sejour']) assert.equal(localStorage.getItem(k), null); assert.equal(JSON.parse(localStorage.getItem('pm-carnet')).length, 2);
});
test('ni la clé d’une course à plusieurs ni l’identifiant du téléphone ne partent dans le fichier', async () => {
  const { mesDonnees } = await import('../src/donnees.js'); localStorage.setItem('pm-activite', JSON.stringify({ debut: 5, pts: [], groupe: { id: 'g', cle: 'SECRET-CLE' } })); localStorage.setItem('pm-notifs-tel', JSON.stringify({ jeton: 'SECRET-JETON' }));
  const t = await mesDonnees(); assert.ok(!/SECRET-/.test(t)); assert.equal(JSON.parse(t).reglages.activite.debut, 5); localStorage.removeItem('pm-activite'); localStorage.removeItem('pm-notifs-tel');
});
test('les activités gardées sans leur séjour partent dans le fichier et reviennent une seule fois', async () => {
  const { garderApart, lireApart, retirer } = await import('../src/journal.js'), { mesDonnees } = await import('../src/donnees.js'), a = { id: 5, sejour: 1, nom: 'Tour', jours: 2, titre: 'A à B', x: { id: 5, j: 0, debut: 5, km: 3, dplus: 10, duree: 60, mouvement: 50, pts: [[6, 45, 1000, 0, 1]] } };
  await garderApart(a); const f = await mesDonnees(); await retirer(5); assert.equal((await lireApart()).length, 0); const d = JSON.parse(f); d.activites.push({ id: 6, nom: 'abîmée' }); const g = JSON.stringify(d); await reprendreDonnees(g); await reprendreDonnees(g); const l = await lireApart(); assert.equal(l.length, 1); assert.deepEqual(l[0].x, a.x); await retirer(5);
});
