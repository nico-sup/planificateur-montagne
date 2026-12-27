// Refuges choisis nuit par nuit, lignes multiples entre deux refuges, et échange de la ligne d'une journée. Massif inventé, sans réseau.
import test from 'node:test'; import assert from 'node:assert/strict';
import { CENTRE, geo, repondre } from './monde.mjs'; import { decoder } from './png.mjs';
globalThis.fetch = async (u, o = {}) => { const x = repondre(String(u), String(o.body || '')); if (!x) throw new Error('hors ligne'); return new Response(x.corps, { headers: { 'content-type': x.type } }); };
const { chargerTout } = await import('../src/services.js'), { chercherLocal, etapeDe, lignesPossibles, nettoyer, recaler, situerAcces } = await import('../src/planner.js'), { ecrireNuits, lireNuits, poserNuit, proposer, reserveSur, situerNuits } = await import('../src/nuits.js'), { comprendre } = await import('../src/envies.js'), { autresPour, changerLigne, horsDe, valide } = await import('../src/autres.js'), { preparer } = await import('../src/recherche.js');
const V = { nom: 'Refuge du Vallon', coord: geo(9, 8), type: 'refuge' }, C = { nom: 'Refuge de la Crête', coord: geo(1.5, 9.5), type: 'refuge' }, L = { nom: 'Refuge des Lacs', coord: geo(6, 1), type: 'refuge' };
const secteur = async () => { const z = await chargerTout(CENTRE, 14, () => {}, decoder); z.depart = { coord: CENTRE, nom: 'Le Hameau', strict: true }; z.arrivee = null; return z; }, crit = o => nettoyer({ zone: 'Le Hameau', jours: 3, forme: 'boucle', kmMin: 8, kmMax: 21, rythme: 4, ...o });
const noms = p => p.etapes.slice(0, -1).map(e => e.points.at(-1).nom);

test('une liste de nuits abîmée est nettoyée, jamais bloquante', () => {
  assert.deepEqual(lireNuits('pas du json'), []); assert.equal(ecrireNuits([]), ''); assert.deepEqual(lireNuits([{ n: 0, nom: 'A' }, { n: 1, nom: '' }, null, { n: 99, nom: 'B' }]), []);
  const l = lireNuits([{ n: 2, ...C }, { n: 1, ...V, type: 'château', alt: 2500.4 }, { n: 1, ...L }]); assert.deepEqual(l.map(x => [x.n, x.nom, x.type]), [[1, 'Refuge du Vallon', 'refuge'], [2, 'Refuge de la Crête', 'refuge']]); assert.equal(l[0].alt, 2500);
  assert.deepEqual(lireNuits(crit({ nuits: [{ n: 1, ...V }, { n: 3, ...C }] }).nuits).map(x => x.n), [1], 'une nuit de trop pour le nombre de jours est laissée de côté');
});
test('deux soirs de suite au même refuge : refusé avec une explication', () => { const { liste } = poserNuit([], 1, V), r = poserNuit(liste, 2, V); assert.match(r.refus, /ajoute une nuit depuis la fiche/); assert.equal(r.liste.length, 1); assert.equal(poserNuit(liste, 1, C).liste[0].nom, 'Refuge de la Crête'); });
test('la description fixe les nuits, avec ou sans accents', () => {
  const e = comprendre("départ de l'alpe d'huez, refuge pour la nuit 1 au refuge du goléon puis nuit 2 au refuge du chardonnet avec une arrivée a monetiers les bains"); assert.deepEqual(e.nuits, [{ n: 1, nom: 'refuge du goléon' }, { n: 2, nom: 'refuge du chardonnet' }]); assert.equal(e.arrivee, 'monetiers les bains'); assert.equal(e.depart, "alpe d'huez"); assert.deepEqual(e.lieux, []);
  assert.deepEqual(comprendre('première nuit à la cabane du Lac, 2e nuit : Refuge des Drayères').nuits.map(x => x.n), [1, 2]); for (const t of ['2 nuits en refuge', 'nuit en refuge, peu de monde', 'dormir au refuge du Goléon']) assert.deepEqual(comprendre(t).nuits, [], t);
  assert.equal(comprendre('arrivée à 18h').arrivee, null);
});
test('ce qui cloche avec une nuit choisie est dit', () => {
  const r = { nom: 'X', type: 'refuge', places: 10 }; assert.equal(reserveSur(r, { personnes: 5 }), null); assert.match(reserveSur(r, { personnes: 12 }), /10 places pour 12 personnes/); assert.match(reserveSur({ nom: 'X', type: 'point' }, {}), /aucun hébergement vérifié/);
  assert.match(reserveSur({ ...r, ouverture: 'Jun-Sep' }, { personnes: 2, date: '2027-11-02', n: 1 }), /fermé à cette date/);
});
test('les refuges sont rangés selon les km par jour, des deux côtés', () => {
  const l = [V, C, L].map(x => ({ ...x })), r = proposer(l, 1, { jours: 3, kmMin: 8, kmMax: 21, reperes: [{ n: 0, coord: CENTRE }, { n: 2, coord: C.coord }], boucle: true }); assert.ok(!r.some(x => x.nom === C.nom), 'jamais le même refuge que le lendemain'); assert.ok(r[0].bien); assert.ok(r[0].avant > 8 && r[0].avant < 21);
  const loin = proposer(l, 1, { jours: 2, kmMin: 1, kmMax: 5, reperes: [{ n: 0, coord: CENTRE }], boucle: true }); assert.ok(loin.every(x => !x.bien)); assert.equal(loin[0].nom, L.nom);
});
test('chaque proposition dort exactement où on l’a demandé', async () => {
  const z = await secteur(), l = await chercherLocal(z, crit({ nuits: [{ n: 1, ...V }, { n: 2, ...C }] }), () => {}); assert.ok(l.length >= 2, `${l.length} propositions`); for (const p of l) assert.deepEqual(noms(p), [V.nom, C.nom]);
  const lignes = new Set(l.map(p => p.etapes.map(e => e.chemin.join()).join('|'))); assert.equal(lignes.size, l.length); assert.ok(l.some(p => p.etapes[0].par.length), 'les lignes sont nommées');
  for (const p of l) for (const e of p.etapes) assert.ok(!e.alertes.some(a => a.code === 'cables'), 'jamais par le câble évité');
  const m = await chercherLocal(await secteur(), crit({ jours: 4, nuits: [{ n: 2, ...C }] }), () => {}); assert.ok(m.length); for (const p of m) { assert.equal(noms(p)[1], C.nom); assert.equal(p.etapes.length, 4); }
});
test('une étape plus longue que prévu est proposée avec son alerte, pas refusée', async () => { const l = await chercherLocal(await secteur(), crit({ jours: 2, kmMin: 2, kmMax: 6, rythme: 3.2, nuits: [{ n: 1, ...V }] }), () => {}); assert.ok(l.length); for (const p of l) { assert.deepEqual(noms(p), [V.nom]); assert.ok(p.bilan.graves.some(a => /long|ecart/.test(a.code)), JSON.stringify(p.bilan.graves)); } });
test('un endroit hors de la carte est relié au sentier le plus proche, ou refusé clairement', async () => {
  const z = await secteur(), n = z.reseau.aretes.length, l = await chercherLocal(z, crit({ jours: 2, nuits: [{ n: 1, nom: 'Mon bivouac', coord: geo(3.5, 5.8), type: 'point' }] }), () => {}); assert.ok(l.length); assert.ok(z.reseau.aretes.length <= n + 1); assert.ok(l[0].bilan.graves.some(a => /aucun hébergement vérifié/.test(a.texte)));
  const deux = z.reseau.aretes.length; situerNuits(z, crit({ jours: 2, nuits: [{ n: 1, nom: 'Mon bivouac', coord: geo(3.5, 5.8), type: 'point' }] })); assert.equal(z.reseau.aretes.length, deux, 'jamais relié deux fois');
  await assert.rejects(chercherLocal(await secteur(), crit({ jours: 2, nuits: [{ n: 1, nom: 'Loin de tout', coord: geo(-9, -9), type: 'point' }] }), () => {}), /aucun sentier[\s\S]*Loin de tout/);
});
test('autres lignes : vraiment ailleurs, sûres, et l’échange ne touche que ce jour-là', async () => {
  const z = await secteur(), c = crit({ nuits: [{ n: 1, ...V }, { n: 2, ...C }] }), [p] = await chercherLocal(z, c, () => {}), t = { ...p, envies: undefined }, l = autresPour(z, c, t, 0); assert.ok(l.length); for (const x of l) { assert.ok(horsDe(x.coords, t.etapes[0].coords) > 2000); assert.ok(!x.alertes.some(a => a.grave && /cables|ferrata|glacier/.test(a.code))); }
  const q = await changerLigne(t, 0, l[0], z, c, false); assert.notEqual(q.etapes[0].km, t.etapes[0].km); assert.equal(q.etapes[1], t.etapes[1]); assert.equal(q.etapes[0].points.at(-1).nom, V.nom); assert.ok(q.etapes[0].controle); assert.ok(Math.abs(q.bilan.km - q.etapes.reduce((a, e) => a + e.km, 0)) < .01); assert.ok(valide(z, q)); assert.ok(!valide(z, { etapes: q.etapes.map(({ chemin, ...e }) => e) }));
  // Un point de passage perdu par le changement est signalé.
  const e = { lieux: [{ nom: 'Col demandé', points: [{ coord: geo(8.5, 4) }] }] }, avec = { ...t, envies: [{ nom: 'Col demandé', type: 'lieu', ok: true, jour: 1 }] }, passe = x => x.etapes[0].coords.some(k => Math.hypot(k[0] - geo(8.5, 4)[0], k[1] - geo(8.5, 4)[1]) < .003), r = await changerLigne(avec, 0, l[0], z, c, false, e); assert.equal(r.envies[0].ok, passe(r));
});
test('une commune mal placée est ramenée à son village', () => { const z = { lieux: [{ type: 'village', nom: 'Le Monêtier-les-Bains', coord: geo(5, 0) }] }; assert.deepEqual(recaler(z, { nom: 'Le Monêtier-les-Bains', coord: CENTRE }).coord, geo(5, 0)); assert.deepEqual(recaler(z, { nom: 'La Grave', coord: CENTRE }).coord, CENTRE); assert.equal(recaler(z, null), null); });
test('un parking du village choisi porte aussi le nom du village', () => { const z = { arrivee: { nom: 'Le Monêtier-les-Bains', coord: CENTRE }, lieux: [{ type: 'parking', nom: 'Conchiers', coord: geo(.2, .1) }, { type: 'parking', nom: 'Parking du Lac', coord: geo(5, 5) }, { type: 'refuge', nom: 'Chalet', coord: geo(.1, .1) }] }; for (let i = 0; i < 2; i++) situerAcces(z); assert.deepEqual(z.lieux.map(l => l.nom), ['Le Monêtier-les-Bains, parking Conchiers', 'Parking du Lac', 'Chalet']); });
test('nuits trop loin ou séjour trop court : dit avant de chercher', async () => {
  await assert.rejects(preparer(crit({ nuits: [{ n: 1, nom: 'Loin', coord: [CENTRE[0] + 1, CENTRE[1]], type: 'refuge' }] })), /Nuit 1 : « Loin » est à \d+ km/); const c = crit({ jours: 2, notes: 'nuit 1 au refuge du Vallon, nuit 2 au refuge de la Crête' }), s = await preparer(c); assert.equal(c.jours, 3); assert.equal(lireNuits(c.nuits).length, 2); assert.ok(s.depart.strict);
});
