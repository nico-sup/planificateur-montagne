import test from 'node:test'; import assert from 'node:assert/strict';
const boite = new Map(); globalThis.localStorage = { getItem: k => boite.get(k) ?? null, setItem: (k, v) => boite.set(k, v), removeItem: k => boite.delete(k) };
const { comparer, ecrireMateriel, lireMateriel, mienPour, nomObjet, objetPropre, poserObjet, pourGroupe, retirerObjet, RUBRIQUES, TYPES, usagesDe } = await import('../src/materiel.js');
const { ACTIVITES, preparer } = await import('../src/sac.js');
const TOUT = { nuits: 3, tente: true, refuge: true, sansGardien: 1, haut: true, personnes: 1, loin: true, lat: 45 };
test('chaque type répond à une vraie ligne du sac, pour chaque activité où il est proposé', () => {
  for (const a of Object.keys(ACTIVITES)) { const vus = new Set(preparer(a, { ...TOUT, hiver: ACTIVITES[a].saison === 'hiver' }).objets.map(o => o.id)); for (const [k, t] of Object.entries(TYPES)) { assert.ok(RUBRIQUES.includes(t.cat)); if (t.pour.includes(a)) assert.ok(vus.has(k), `${k} en ${a}`); } }
});
test('des chaussures de trail ne comptent pas pour une rando, ni l’inverse', () => {
  const l = [objetPropre({ type: 'chaus', usages: usagesDe('chaus', 'trail') })]; assert.equal(nomObjet(l[0]), 'Chaussures de trail'); assert.equal(mienPour(l, 'chaus', 'trail').length, 1); assert.equal(mienPour(l, 'chaus', 'rando').length, 0); assert.ok(usagesDe('chaus', 'rando').includes('raquettes'));
});
test('un casque sert aussi à une rando câblée, où il n’est pas demandé d’habitude', () => { const l = [objetPropre({ type: 'casque', usages: ['ferrata'] })]; assert.equal(mienPour(l, 'casque', 'rando').length, 1); assert.equal(mienPour(l, 'casque', 'alpi').length, 0); });
test('le sac dit ce que j’ai, ce qui manque, et prend le vrai poids', () => {
  const r = preparer('rando', { nuits: 2, refuge: true, personnes: 1, lat: 45 }), sac = r.objets.find(o => o.id === 'sac'), l = [objetPropre({ type: 'sac', nom: 'Osprey', g: 1500, usages: ['rando'] }), objetPropre({ type: 'chaus', g: 900 }), objetPropre({ type: 'ph', g: 100 })], x = comparer(r.objets, l, 'rando');
  assert.deepEqual(Object.keys(x.ai).sort(), ['chaus', 'ph', 'sac']); assert.equal(x.ecart, 1500 - sac.g); assert.ok(x.manque.some(o => o.id === 'veste')); assert.ok(!x.manque.some(o => ['eau', 'repas', 'papiers'].includes(o.id)));
});
test('pour le groupe : seulement ce qui se partage, avec le nombre', () => { const l = ['te', 'te', 'ph', 'sac'].map(type => objetPropre({ type })); assert.deepEqual(pourGroupe([{ id: 'te' }, { id: 'ph' }, { id: 're' }], l), { te: 2, ph: 1 }); });
test('ce qui est enregistré se relit, se modifie et se retire', () => {
  boite.clear(); assert.deepEqual(lireMateriel(), []); const o = poserObjet({ type: 'te', nom: '  Ma <b>tente ', g: '2100' }); assert.equal(o.nom, 'Ma b tente'); assert.equal(o.g, 2100); assert.equal(o.pret, false);
  poserObjet({ ...o, g: null, pret: true }); assert.equal(lireMateriel().length, 1); assert.equal(lireMateriel()[0].g, null); assert.equal(lireMateriel()[0].pret, true); retirerObjet(o.id); assert.deepEqual(lireMateriel(), []); assert.equal(boite.size, 0);
});
test('plusieurs objets sans repère ne se remplacent pas', () => { ecrireMateriel([]); for (const type of ['sac', 'te', 'te']) poserObjet({ type }); assert.equal(lireMateriel().length, 3); assert.equal(new Set(lireMateriel().map(o => o.id)).size, 3); ecrireMateriel([]); });
test('une donnée abîmée ne casse rien', () => { for (const x of [null, 3, {}, { type: 'constructor' }, { type: 'autre' }]) assert.equal(objetPropre(x), null); boite.set('pm-materiel', '{oups'); assert.deepEqual(lireMateriel(), []); boite.set('pm-materiel', JSON.stringify({ objets: [{ type: 'sac', id: 'aaaa' }, { type: 'sac', id: 'aaaa' }, 5] })); assert.equal(lireMateriel().length, 1); ecrireMateriel([]); });
