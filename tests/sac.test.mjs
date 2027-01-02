import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { ACTIVITES, ecrirePrises, lirePrises, nuitFroide, preparer, raisons, sac } from '../src/sac.js'; import { contexteSac } from '../src/fiche.js';
const ete = { refuge: true, nuits: 3, haut: true, max: 2800, nuitAlt: 2300, mois: 8, personnes: 4, lat: 45 }, noms = (k, x) => preparer(k, x).objets.map(o => o.nom).join(' | '), t = JSON.parse(fs.readFileSync(new URL('./app/sejour.json', import.meta.url))).props[0];
test('rando course : textile ultra-léger, mini serviette microfibre, et plus léger que la rando', () => { const n = noms('trail', ete); assert.match(n, /textile ultra-léger/); assert.match(n, /Mini serviette microfibre/); assert.ok(preparer('trail', ete).poids < preparer('rando', ete).poids - 2000); assert.ok(preparer('trail', ete).poids <= 5000); assert.match(noms('rando', ete), /Serviette microfibre/); });
test('alléger : jamais ce qui protège, et seulement si la cible est dépassée', () => {
  for (const k of Object.keys(ACTIVITES)) for (const x of [{ ...ete, nuits: 0 }, ete, { ...ete, tente: true }, { ...ete, tente: true, nuits: 9, personnes: 1 }]) {
    const y = { ...x, hiver: ACTIVITES[k].saison === 'hiver' }, r = preparer(k, y), n = noms(k, y); assert.ok(Number.isFinite(r.poids) && r.poids > 2000, k); assert.ok(r.poids <= r.cible || r.objets.every(o => o.nom), k);
    for (const m of [/[Vv]este imperméable/, /Doudoune/, /survie/, /frontale/, /Pharmacie/, /pansements/]) assert.match(n, m, `${k} ${m}`); for (const o of r.objets.filter(o => o.allege)) assert.doesNotMatch(o.nom, /Veste|Doudoune|survie|frontale|Pharmacie|Corde|Piolet|DVA|Baudrier/); assert.doesNotMatch(n, /undefined|NaN/);
  }
  assert.equal(preparer('ferrata', { ...ete, nuits: 0 }).objets.some(o => o.allege), false);
});
test('avalanche : pelle et sonde ne se partagent jamais', () => { for (const k of ['raquettes', 'skirando']) assert.equal(preparer(k, { ...ete, hiver: true }).objets.find(o => o.id === 'pelle').commun, false); });
test('à plusieurs, le commun se divise et la quantité suit', () => { const x = { ...ete, tente: true }, un = preparer('rando', { ...x, personnes: 1 }), cinq = preparer('rando', { ...x, personnes: 5 }); assert.equal(cinq.objets.find(o => o.id === 'te').n, 3); assert.equal(un.objets.find(o => o.id === 'te').n, 1); assert.ok(cinq.part < un.part); });
test('nuits, saison et massif changent la liste', () => {
  assert.doesNotMatch(noms('rando', { ...ete, nuits: 0 }), /[Ss]erviette|Drap de sac/); assert.match(noms('rando', { ...ete, sansGardien: 1 }), /Sac de couchage[\s\S]*Réchaud|réchaud/); assert.doesNotMatch(noms('rando', { ...ete, sansGardien: 1 }), /Tente/);
  assert.match(noms('rando', { ...ete, neves: true }), /Crampons légers/); assert.match(noms('rando', { ...ete, pays: 'ch' }), /francs suisses/); assert.match(noms('rando', { ...ete, loin: true }), /Passeport[\s\S]*Balise/); assert.match(noms('rando', { ...ete, haut: false, max: 1300 }), /Eau : 2,5 L/);
  const froid = nuitFroide(ete), chaud = nuitFroide({ ...ete, nuitAlt: 800 }); assert.ok(froid < 5 && froid > -3, String(froid)); assert.ok(chaud - froid > 7); assert.match(noms('rando', { ...ete, tente: true, hiver: true, mois: 1 }), /confort -\d\d °C/); assert.ok(raisons('rando', ete).length >= 3);
});
test('contexte lu dans un vrai séjour, mois ramené au nord', () => {
  const c = { saison: 'ete', mode: 'refuge', personnes: 3, date: '2027-06-12' }, x = contexteSac(t, c); assert.equal(x.nuits, 2); assert.equal(x.mois, 6); assert.equal(x.demi, 'printemps'); assert.equal(x.personnes, 3); assert.ok(x.nuitAlt > 500); assert.equal(contexteSac({ ...t, repos: [1] }, c).nuits, 3);
  assert.ok(contexteSac(t, { ...c, date: '2027-10-10' }).sansGardien > 0); const sud = { ...t, etapes: t.etapes.map((e, i) => (i ? e : { ...e, coords: e.coords.map(([a, b, z]) => [a, -b, z]) })) }; assert.equal(contexteSac(sud, c).mois, 12); assert.equal(contexteSac(t, { ...c, date: '' }).mois, null);
});
test('prises : courtes, propres, sans valeur étrange', () => { assert.deepEqual(lirePrises('te2ph1'), { te: 2, ph: 1 }); assert.equal(ecrirePrises({ te: 2, ph: 0, 'x!': 3, ca: 1 }), 'te2ca1'); assert.deepEqual(lirePrises('<b>9;te0'), {}); assert.deepEqual(lirePrises(null), {}); const codes = Object.keys(ACTIVITES).flatMap(k => preparer(k, { ...ete, tente: true, loin: true }).objets.filter(o => o.commun).map(o => o.id)); assert.ok(codes.every(x => /^[a-z]{2}$/.test(x))); assert.ok(sac('rando', ete).every(m => m.objets.every(o => typeof o === 'string'))); });
test('trail l’hiver : gardé comme activité, avec ses avis de neige et son matériel d’avalanche, jamais en niveau technique', async () => {
  const { activiteDe, activitesDe, limiteDe } = await import('../src/sac.js'), { nettoyer } = await import('../src/planner.js'); const c = nettoyer({ saison: 'hiver', activite: 'trail', technique: true });
  assert.equal(activiteDe(c), 'trail'); assert.equal(c.technique, false); assert.ok(c.eviterCables && c.eviterFerrata && c.eviterGlacier); assert.match(limiteDe(c), /30°[\s\S]*avalanche/); assert.deepEqual(activitesDe('hiver'), ['raquettes', 'skirando', 'trail']);
  const l = preparer('trail', { hiver: true, nuits: 2, refuge: true }).objets.map(o => o.id); assert.ok(l.includes('dva') && l.includes('pelle') && !l.includes('raq')); assert.equal(activiteDe({ saison: 'hiver', activite: 'alpi' }), 'raquettes');
});
