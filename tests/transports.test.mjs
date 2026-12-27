import test from 'node:test'; import assert from 'node:assert/strict';
import { BUS, horairesFabriques, repondre } from './monde.mjs';
const demandes = []; let panne = null; globalThis.fetch = async (u, o = {}) => { demandes.push(String(u)); if (panne?.test(u)) throw new Error('coupé'); const x = repondre(String(u), String(o.body || '')); if (!x) throw new Error(`Non prévu : ${u}`); return new Response(x.corps, { headers: { 'content-type': x.type } }); };
const T = await import('../src/transports.js'), { completerVoyage, direHoraire, heuresCles, placeDe, prixTaxi, trajet, voyageComplet, voyager } = await import('../src/trajet.js');
const pt = (id, nom, coord, plus = {}) => ({ id, nom, coord, alt: 1500, type: 'village', ...plus }), D = pt('d', 'Hameau', [5.9, 45.6]), A = pt('a', 'Aval', [6.2, 45.5]), etape = (a, b, heures) => ({ points: [a, b], heures, km: 15, coords: [[...a.coord, 1500], [...b.coord, 1500]] });
const sejour = (boucle = false) => ({ pays: 'fr', bilan: { estBoucle: boucle }, etapes: [etape(D, pt('n', 'Refuge', [6, 45.55]), 6), etape(pt('n', 'Refuge', [6, 45.55]), boucle ? D : A, 5)] }), c = { personnes: 6, date: '2026-08-20', depart: '', saison: 'ete', voiture: 'arrivee' };
test('heure locale : été, hiver, et la nuit du changement d’heure', () => {
  assert.equal(T.instant('2026-08-20', 8.5, 'Europe/Paris').toISOString(), '2026-08-20T06:30:00.000Z'); assert.equal(T.instant('2026-01-20', 8.5, 'Europe/Paris').toISOString(), '2026-01-20T07:30:00.000Z');
  assert.equal(T.instant('2026-10-25', 12, 'Europe/Paris').toISOString(), '2026-10-25T11:00:00.000Z'); assert.equal(T.instant('2026-08-20', 8, 'Asia/Kathmandu').toISOString(), '2026-08-20T02:15:00.000Z'); assert.equal(T.instant('2026-08-20', 8, null, 90).toISOString(), '2026-08-20T02:00:00.000Z');
  assert.equal(T.heureLocale('2026-08-20T06:05:00Z', 'Europe/Paris'), '8\u00a0h\u00a005');
});
test('lignes : la ligne directe sort en tête, ni car scolaire ni navette de village', () => {
  const l = T.lireLignes(BUS, A.coord, D.coord); assert.deepEqual(l.directes.map(x => x.nom), ['55']); assert.deepEqual(l.directes[0].bouts, ['Aval', 'Ville']); assert.deepEqual(l.arrivee, []); assert.deepEqual(l.depart.map(x => x.nom), ['T76']); assert.deepEqual(l.taxis, [], 'un taxi à 90 km ne sert à rien'); assert.deepEqual(T.lireLignes(BUS, [7.1, 45.55], D.coord).taxis.map(x => x.appel), ['tel:+33476000000']);
  assert.throws(() => T.lireLignes({ elements: [] }, A.coord, D.coord), /incomplète/); assert.equal(T.lienSur('javascript:alert(1)'), null); assert.equal(T.numero('appelle-moi'), null);
});
test('horaires : jamais un bus qui arrive trop tard, ni une marche présentée comme un bus', () => {
  const limite = T.instant('2026-08-20', 9, 'Europe/Paris'), q = x => new URLSearchParams({ time: limite.toISOString(), arriveBy: String(x) }), o = { jour: '2026-08-20', tz: 'Europe/Paris', limite };
  const m = T.lireHoraires(horairesFabriques(q(true)), { ...o, avant: true }); assert.deepEqual(m.map(x => x.arrivee), ['7\u00a0h\u00a040', '8\u00a0h\u00a040']); assert.equal(m[0].trajets[0].nom, '55'); assert.equal(m[0].aPied, 8);
  assert.equal(T.lireHoraires(horairesFabriques(q(false)), o).length, 2); assert.equal(T.lireHoraires(horairesFabriques(q(false)), { ...o, jour: '2026-08-21' }).length, 0); assert.throws(() => T.lireHoraires({}, o), /illisible/);
  const annule = horairesFabriques(q(false)); annule.itineraries.forEach(i => i.legs.forEach(x => { x.cancelled = true; })); assert.equal(T.lireHoraires(annule, o).length, 0);
});
test('voiture à l’arrivée : transfert le matin, avant l’heure limite', async () => {
  const t = sejour(), { voyage: v, pannes } = await completerVoyage(t, c); assert.deepEqual(pannes, []); assert.equal(v.place, 'arrivee'); assert.ok(v.navette.matin); assert.match(v.navette.quand, /au plus tard à 9/); assert.match(v.navette.quand, /Rendez-vous vers 8/);
  const bus = v.moyens.find(m => m.id === 'bus'); assert.equal(bus.horaires.length, 2); assert.match(bus.lignes[0].l[0].nom, /Bus 55/); assert.match(v.actions.join(), /matin du premier jour/); assert.match(v.actions.join(), /nuits à Aval/); assert.match(v.aller.titre, /→ Aval/); assert.ok(voyageComplet(t, c));
  const n = demandes.length; await completerVoyage(t, c); assert.equal(demandes.length, n, 'rien n’est redemandé');
});
test('voiture au départ : transfert après la dernière étape, avec de la marge', async () => {
  const t = { ...sejour(), voiture: 'depart' }, { voyage: v } = await completerVoyage(t, c); assert.equal(v.place, 'depart'); assert.ok(!v.navette.matin); assert.match(v.navette.quand, /vers 14/); assert.match(v.navette.quand, /dernier bus/); assert.match(v.moyens[0].texte, /dernier jour/); assert.equal(v.moyens[0].horaires.length, 2); assert.match(v.aller.titre, /→ Hameau/); assert.match(v.actions.join(), /après la dernière étape/);
});
test('sans voiture : aller et retour en transports, aucun transfert ni parking', async () => {
  const t = { ...sejour(), voiture: 'sans' }, { voyage: v } = await completerVoyage(t, { ...c, depart: 'Clermont-Ferrand' }); assert.equal(v.navette, null); assert.deepEqual(v.moyens.map(m => m.titre.split(' :')[0]), ['Aller', 'Retour', 'Le dernier bout en taxi']); assert.equal(v.moyens[1].horaires.length, 2); assert.ok(!/parking|minibus/i.test(v.actions.join())); assert.equal(v.vehicule.voitures, 0);
});
test('boucle : pas de transfert, et « à l’arrivée » n’a pas de sens', async () => { const t = sejour(true), v = await voyager(t, c); assert.equal(placeDe(t, c), 'depart'); assert.equal(v.navette, null); assert.deepEqual(v.moyens, []); assert.ok(voyageComplet(t, c)); });
test('panne ou date absente : le reste s’affiche, et l’app le dit', async () => {
  panne = /transitous/; const t = sejour(), r = await completerVoyage(t, c); assert.deepEqual(r.pannes, ['horaires']); assert.ok(r.voyage.moyens.some(m => m.id === 'taxi')); assert.ok(!voyageComplet(t, c)); panne = null; assert.deepEqual((await completerVoyage(t, c)).pannes, []);
  const u = sejour(), n = demandes.length, w = await completerVoyage(u, { ...c, date: '' }); assert.match(w.voyage.moyens[0].texte, /Choisis une date/); assert.ok(!demandes.slice(n).some(x => /transitous/.test(x)));
});
test('longue première étape ou route très longue : le transfert se fait la veille', () => {
  const t = sejour(); t.etapes[0].heures = 9; const v = trajet(t, c, { navette: { km: 90, minutes: 120 } }); assert.equal(heuresCles(t, c).limite, 6.5); assert.match(v.navette.quand, /la veille/);
  const p = prixTaxi(27, 6); assert.ok(p.bas >= 50 && p.haut <= 130 && p.taxis === 1); assert.equal(prixTaxi(27, 12).taxis, 2); assert.equal(trajet(t, { ...c, personnes: 1 }, {}).moyens.some(m => m.id === 'deux'), false);
});
test('tous les liens sont sûrs', async () => { const { voyage: v } = await completerVoyage(sejour(), c); for (const l of [...v.liens, ...v.moyens.flatMap(m => m.liens)]) assert.match(l.url, /^https:\/\//); });
test('date au-delà des horaires publiés : ce n’est pas une panne, et l’app dit jusqu’où ils vont', async () => {
  const avant = globalThis.fetch, msg = '{"error":"query time 2027-07-10 12:00 is outside of loaded timetable window [2026-11-26 00:00, 2027-03-17 00:00["}'; assert.equal(T.dernierJour(msg), '2027-03-16'); assert.equal(T.dernierJour('autre erreur'), null);
  globalThis.fetch = async (u, o) => (/transitous/.test(u) ? new Response(msg, { status: 400 }) : avant(u, o));
  try { for (const voiture of ['arrivee', 'depart', 'sans']) { const t = { ...sejour(), voiture }, k = { ...c, date: '2027-07-10', depart: 'Clermont-Ferrand' }, r = await completerVoyage(t, k); assert.deepEqual(r.pannes, []); assert.match(r.voyage.moyens[0].texte, /pas encore publiés : ils s’arrêtent au 16 mars 2027/); assert.ok(voyageComplet(t, k)); for (const h of Object.values(t.voyage.heures)) h.lu -= 864e5; assert.ok(!voyageComplet(t, k), 'redemandé le lendemain'); }
    const t = sejour(); assert.deepEqual((await completerVoyage(t, { ...c, date: '2027-01-10' })).pannes, ['horaires'], 'refus dans la période publiée : vraie panne'); } finally { globalThis.fetch = avant; }
});
test('trajet qui finit le lendemain : montré seulement faute de mieux, et il le dit ; réservation obligatoire signalée', () => {
  const leg = (a, b, x = {}) => ({ mode: 'BUS', displayName: 'T', from: { name: 'A', tz: 'Europe/Paris', lat: 45, lon: 6 }, to: { name: 'B', tz: 'Europe/Paris' }, startTime: a, endTime: b, ...x }), it = (a, b, x) => ({ startTime: a, endTime: b, legs: [leg(a, b, x)] }), o = { jour: '2027-01-09', tz: 'Europe/Paris', limite: new Date('2027-01-09T13:00:00Z') };
  const tard = it('2027-01-09T15:30:00Z', '2027-01-10T07:50:00Z'), bon = it('2027-01-09T14:00:00Z', '2027-01-09T17:58:00Z', { reservation: 'COMPULSORY' });
  const deux = T.lireHoraires({ itineraries: [tard, bon] }, o); assert.equal(deux.length, 1); assert.ok(!deux[0].lendemain); assert.match(direHoraire(deux[0]).trajets[0].note, /réservation obligatoire/); assert.match(direHoraire(T.lireHoraires({ itineraries: [tard] }, o)[0]).titre, /le lendemain/);
});
test('arrêt sans commune : l’IGN la donne, sans doublon, et une panne ne gêne rien', async () => {
  const avant = globalThis.fetch, l = () => [{ trajets: [{ de: 'Halte Routière', a: 'BOURG D OISANS - Gare', ou: [[6.031, 45.054], [6.031, 45.054]] }, { de: 'Sud', a: 'Fin', ou: [null, null] }] }];
  try { globalThis.fetch = async () => new Response(JSON.stringify({ features: [{ properties: { city: "Le Bourg-d'Oisans" } }] })); const [x] = await T.situerArrets(l()); assert.equal(x.trajets[0].de, "Le Bourg-d'Oisans, Halte Routière"); assert.equal(x.trajets[0].a, 'BOURG D OISANS - Gare'); assert.equal(x.trajets[1].de, 'Sud'); assert.ok(!('ou' in x.trajets[0]));
    globalThis.fetch = async () => { throw new Error('coupé'); }; assert.equal((await T.situerArrets(l()))[0].trajets[0].de, 'Halte Routière'); } finally { globalThis.fetch = avant; }
});
