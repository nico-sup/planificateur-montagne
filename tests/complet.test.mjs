// « Refuge complet » : une autre nuit, les étapes autour refaites, le reste du séjour intact. Massif inventé, sans réseau.
import test from 'node:test'; import assert from 'node:assert/strict';
import { CENTRE, geo, repondre } from './monde.mjs'; import { decoder } from './png.mjs';
globalThis.fetch = async (u, o = {}) => { const x = repondre(String(u), String(o.body || '')); if (!x) throw new Error('hors ligne'); return new Response(x.corps, { headers: { 'content-type': x.type } }); };
const { chargerTout } = await import('../src/services.js'), { chercherLocal, nettoyer, cadre } = await import('../src/planner.js'), { changerNuits, completsDe, nomPerime, nuitsApres, remplacer, signaler } = await import('../src/complet.js'), { rattacher, valide } = await import('../src/autres.js'), { lireNuits } = await import('../src/nuits.js');
const V = { nom: 'Refuge du Vallon', coord: geo(9, 8), type: 'refuge' }, C = { nom: 'Refuge de la Crête', coord: geo(1.5, 9.5), type: 'refuge' }, L = { nom: 'Refuge des Lacs', coord: geo(6, 1), type: 'refuge' }, P = { nom: 'Refuge du Plan', coord: geo(-6, 5), type: 'refuge' };
const secteur = async (f = () => {}) => { const z = await chargerTout(CENTRE, 14, () => {}, decoder); f(z); z.depart = { coord: CENTRE, nom: 'Le Hameau', strict: true }; z.arrivee = null; return z; }, crit = o => nettoyer({ zone: 'Le Hameau', jours: 4, forme: 'boucle', kmMin: 5, kmMax: 24, rythme: 5.5, date: '2027-07-10', ...o });
const noms = t => t.etapes.slice(0, -1).map(e => e.points.at(-1).nom), sejour = async (z, c) => { const [p] = await chercherLocal(z, c, () => {}); return p; };
const trois = { nuits: [{ n: 1, ...L }, { n: 2, ...V }, { n: 3, ...C }] };

test('le refuge complet est remplacé, les autres nuits et étapes ne bougent pas', async () => {
  const z = await secteur(), c = crit(trois), t = await sejour(z, c); assert.deepEqual(noms(t), [L.nom, V.nom, C.nom]); const { options, large } = await remplacer(z, c, t, 2); assert.ok(options.length); assert.equal(large, false);
  const o = options[0]; assert.equal(o.nuits[0].nom, P.nom); assert.equal(o.nuits.length, 1);
  const q = await changerNuits(t, o, z, c, false); assert.deepEqual(noms(q), [L.nom, V.nom, P.nom]); assert.equal(q.etapes[0], t.etapes[0]); assert.equal(q.etapes[1], t.etapes[1]); assert.equal(q.etapes[3].points.at(-1), t.etapes[3].points.at(-1));
  for (let j = 1; j < 4; j++) { const a = q.etapes[j - 1].coords.at(-1), b = q.etapes[j].coords[0]; assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-4, `J${j} et J${j + 1} se suivent`); }
  assert.ok(valide(z, q)); assert.ok(Math.abs(q.bilan.km - q.etapes.reduce((a, e) => a + e.km, 0)) < .01); for (const e of q.etapes) assert.ok(!e.alertes.some(a => /cables|ferrata|glacier/.test(a.code)));
  assert.deepEqual(completsDe(q, c, 2).map(x => x.nom), [C.nom]); assert.equal(t.complets, undefined, 'l’ancien séjour reste intact pour « Annuler »');
});
test('un refuge signalé complet n’est plus proposé, ni un refuge où l’on dort déjà', async () => {
  const z = await secteur(), c = crit(trois), t = await sejour(z, c); t.complets = signaler(t, c, 2, z.lieux.find(l => l.nom === P.nom)); const { options } = await remplacer(z, c, t, 2); for (const o of options) { assert.ok(!o.nuits.some(x => [P.nom, C.nom].includes(x.nom))); if (o.nuits.length === 1) assert.ok(![L.nom, V.nom].includes(o.nuits[0].nom)); }
  assert.equal(signaler(t, c, 2, P).length, 1, 'jamais noté deux fois'); assert.equal(completsDe(t, c, 1).length, 0); assert.equal(completsDe(t, { ...c, date: '2027-07-11' }, 2).length, 0, 'un autre jour, on ne sait plus');
});
test('jamais une nuit d’avant : changer la première nuit peut toucher la suite, pas l’inverse', async () => {
  const z = await secteur(), c = crit({ jours: 3, nuits: [{ n: 1, ...L }, { n: 2, ...C }] }), t = await sejour(z, c); for (const i of [0, 1]) for (const o of (await remplacer(z, c, t, i)).options) { assert.equal(o.i, i); assert.notEqual(o.nuits[0].nom, noms(t)[i]); assert.equal(o.etapes.length, o.nuits.length + 1); assert.equal(o.etapes[0].points[0], t.etapes[i].points[0]); }
  assert.deepEqual((await remplacer(z, c, t, 2)).options, [], 'après la dernière nuit, il n’y a rien à remplacer');
});
test('fermé ce soir-là, trop petit ou sans date : les règles des nuits restent les mêmes', async () => {
  const c = crit({ ...trois, personnes: 6 }), avec = async f => { let l, vrai; const z = await secteur(z => { l = z.lieux.find(l => l.nom === P.nom); vrai = { ...l }; f(l); }); try { const t = await sejour(z, c); return (await remplacer(z, c, t, 2)).options.some(o => o.nuits.some(x => x.nom === P.nom)); } finally { for (const k in l) delete l[k]; Object.assign(l, vrai); } }; // la carte est gardée d'un essai à l'autre
  assert.equal(await avec(() => {}), true); assert.equal(await avec(l => { l.ouverture = 'Aug 01-Sep 15'; }), false); assert.equal(await avec(l => { l.places = 4; }), false); assert.equal(await avec(l => { l.type = 'cabane'; }), true, 'faute de refuge, une cabane est proposée');
});
test('un séjour rouvert, carte relue : la même recherche marche', async () => {
  const z = await secteur(), c = crit(trois), t = JSON.parse(JSON.stringify(await sejour(z, c))); for (const e of t.etapes) delete e.chemin; const y = await secteur(); cadre(y, c, null); assert.ok(rattacher(y, t)); const { options } = await remplacer(y, c, t, 2); assert.equal(options[0].nuits[0].nom, P.nom);
});
test('la nuit imposée dans la recherche suit, et le nom ne ment pas', async () => {
  const z = await secteur(), c = crit(trois), t = await sejour(z, c), [o] = (await remplacer(z, c, t, 2)).options, n = nuitsApres(c, t, o); assert.deepEqual(lireNuits(n.nuits).map(x => x.nom), [L.nom, V.nom, P.nom]); assert.deepEqual(lireNuits(c.nuits).map(x => x.nom), [L.nom, V.nom, C.nom]); const libre = crit({}); assert.equal(nuitsApres(libre, t, o), libre);
  const q = await changerNuits(t, o, z, c, false); t.cols = q.cols = []; assert.equal(nomPerime({ ...t, nom: `Boucle par ${C.nom}` }, q), true); assert.equal(nomPerime({ ...t, nom: `Boucle par ${L.nom}` }, q), false); assert.equal(nomPerime({ ...t, nom: 'Boucle du Col Perdu', cols: [{ nom: 'Col Perdu' }] }, q), true);
});
test('un souhait perdu est dit avant de choisir', async () => {
  const z = await secteur(), c = crit(trois), t = { ...await sejour(z, c), envies: [{ nom: 'dormir à la Crête', type: 'refuge', ok: true, jour: 3, nuit: true }, { nom: 'jour 1', type: 'lieu', ok: true, jour: 1 }] }, [o] = (await remplacer(z, c, t, 2)).options; assert.deepEqual(o.perdus, ['dormir à la Crête']); const q = await changerNuits(t, o, z, c, false); assert.deepEqual(q.envies.map(x => x.ok), [false, true]);
});
test('avec deux chemins par jour : la paire des jours changés s’efface, les autres restent', async () => {
  const { duoDuJour, prepare } = await import('../src/duo-garde.js'), { basculer, preparerDuo } = await import('../src/duo.js'), z = await secteur(), c = crit(trois), brut = await sejour(z, c), t = { ...brut, spots: [], cols: [], autour: [], duo: await preparerDuo(z, c, brut) }; assert.ok(prepare(t));
  const [o] = (await remplacer(z, c, t, 2)).options, q = await changerNuits(t, o, z, c, false); for (const j of [0, 1]) assert.deepEqual(duoDuJour(q, j), duoDuJour(t, j)); for (const j of [2, 3]) assert.equal(duoDuJour(q, j), null); assert.equal(prepare(q), false, 'l’app propose de compléter');
  const neuf = await preparerDuo(z, c, q); assert.ok(prepare({ ...q, duo: neuf })); for (const x of neuf.jours) if (x.autre) assert.ok(x.autre.e.coords.length > 1);
  // Après un échange, la trace du jour n'a plus ses tronçons : elle se rattache à la carte, et la recherche marche encore.
  const i = [0, 1, 2, 3].find(j => duoDuJour(t, j).autre); if (i != null) { const { t: b } = basculer(t, i, c); assert.ok(rattacher(z, b)); const l = (await remplacer(z, c, b, 2)).options; assert.ok(l.length); assert.equal((await changerNuits(b, l[0], z, c, false)).etapes[0], b.etapes[0]); }
});
test('un lieu mis de côté par l’autre chemin est rejugé sur la nouvelle trace', async () => {
  const z = await secteur(), c = crit(trois), t = { ...await sejour(z, c), envies: [{ nom: 'Départ', type: 'lieu', ok: false, jour: 4, duo: 3 }, { nom: 'Inconnu', type: 'lieu', ok: false, jour: 4, duo: 3 }] }, e = { lieux: [{ nom: 'Départ', points: [{ coord: CENTRE }] }] }, [o] = (await remplacer(z, c, t, 2, { envies: e })).options, q = await changerNuits(t, o, z, c, false, e); assert.deepEqual(q.envies.map(x => [x.ok, x.duo]), [[true, undefined], [false, undefined]]); assert.deepEqual(o.perdus, []);
});
