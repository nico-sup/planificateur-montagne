import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { instantDe, jugerAvalanche, lireFermetures, lireReponse, lireRisques, lireSuisse, lireTerrain, massifsTraverses, pentesEtape } from '../src/risques.js';
const zones = JSON.parse(fs.readFileSync(new URL('../src/massifs-avalanche.json', import.meta.url)));
const ligne = (a, b, n = 60) => Array.from({ length: n + 1 }, (_, i) => [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n, 2000]);
const cham = ligne([6.87, 45.92], [6.90, 45.95]), midi = Date.parse('2026-12-27T21:00:00Z');
const bulletin = (jour, id, notes, veille) => ({ regions: [{ regionID: id }], publicationTime: `${veille}T16:00:00+01:00`, validTime: { startTime: `${veille}T16:00:00+01:00`, endTime: `${jour}T18:00:00+01:00` }, dangerRatings: notes, avalancheProblems: [{ problemType: 'wind_slab' }] });
const deux = [{ mainValue: 'moderate', elevation: { upperBound: '2000' }, validTimePeriod: 'all_day' }, { mainValue: 'considerable', elevation: { lowerBound: '2000' }, validTimePeriod: 'all_day' }];
const sejour = (coords, pays = 'fr') => ({ pays, etapes: [{ km: 4, coords }] });
const reseau = (extra = {}) => async u => { for (const [k, v] of Object.entries(extra)) if (u.includes(k)) { if (v instanceof Error) throw v; return v; } if (u.includes('2026-12-27-FR')) return { bulletins: [bulletin('2026-12-27', 'FR-03', deux, '2026-12-26')] }; if (u.includes('2026-12-28-FR')) return { bulletins: [bulletin('2026-12-28', 'FR-03', [{ mainValue: 'high' }], '2026-12-27')] }; if (u.includes('slf.ch')) return { features: [] }; return { features: [], results: [] }; };

test('les 35 massifs français, et le bon pour des lieux connus', () => {
  assert.equal(zones.length, 35); const ou = c => massifsTraverses([c, c], zones).massifs.map(m => m.nom).join();
  assert.equal(ou([6.87, 45.92]), 'Mont-Blanc'); assert.equal(ou([9.0, 42.22]), 'Cinto-Rotondo'); assert.equal(ou([2.35, 48.85]), ''); assert.equal(ou([6.90, 44.70]), 'Queyras');
});
test('le niveau du jour vient du bulletin qui couvre cette journée, et le plus haut gagne', async () => {
  const r = await lireRisques(sejour(cham), { zones, maintenant: midi, demander: reseau() }), a = r.etapes[0].avalanche;
  assert.equal(jugerAvalanche(a, '2026-12-27', midi).n, 3); assert.equal(jugerAvalanche(a, '2026-12-28', midi).n, 4); assert.equal(jugerAvalanche(a, '2026-12-28', midi).l[0].problemes[0], 'neige soufflée');
});
test('une date lointaine reste inconnue, avec le niveau actuel à part', async () => {
  const a = (await lireRisques(sejour(cham), { zones, maintenant: midi, demander: reseau() })).etapes[0].avalanche, x = jugerAvalanche(a, '2027-01-10', midi);
  assert.equal(x.n, null); assert.equal(x.motif, 'tot'); assert.equal(x.actuel.n, 4); assert.equal(jugerAvalanche(a, '2027-07-10', midi).motif, 'ete'); assert.equal(jugerAvalanche(a, null, midi).motif, 'sansdate');
  assert.equal(jugerAvalanche(a, '2026-12-28', Date.parse('2026-12-30T12:00:00Z')).actuel, undefined, 'un vieux bulletin ne dit rien d’aujourd’hui');
});
test('service en panne, niveau absent ou pays non couvert : inconnu, jamais rassurant', async () => {
  const panne = await lireRisques(sejour(cham), { zones, maintenant: midi, demander: reseau({ 'avalanche.report': new Error('erreur 500'), brgm: new Error('coupé') }) }), x = jugerAvalanche(panne.etapes[0].avalanche, '2026-12-27', midi);
  assert.equal(x.n, null); assert.equal(x.motif, 'panne'); assert.equal(panne.etapes[0].terrain.l, undefined); assert.equal(panne.etapes[0].terrain.panne, true);
  const vide = await lireRisques(sejour(cham), { zones, maintenant: midi, demander: reseau({ '12-27-FR': { bulletins: [bulletin('2026-12-27', 'FR-03', [{ mainValue: 'no_rating' }], '2026-12-26')] } }) }); assert.equal(jugerAvalanche(vide.etapes[0].avalanche, '2026-12-27', midi).n, null);
  const loin = await lireRisques(sejour(ligne([12, 46.6], [12.05, 46.62]), 'it'), { zones, maintenant: midi, demander: async u => { throw new Error(`demande inutile ${u}`); } }); assert.equal(jugerAvalanche(loin.etapes[0].avalanche, '2026-12-27', midi).motif, 'hors');
});
test('après une panne, la lecture d’avant reste avec son heure', async () => {
  const t = sejour(cham); t.risques = await lireRisques(t, { zones, maintenant: midi, demander: reseau() }); const plus = midi + 2 * 36e5, r = await lireRisques(t, { zones, maintenant: plus, demander: reseau({ 'avalanche.report': new Error('erreur 500') }) });
  assert.equal(r.etapes[0].avalanche.lu, midi); assert.equal(r.etapes[0].avalanche.panne, true); assert.equal(jugerAvalanche(r.etapes[0].avalanche, '2026-12-28', plus).n, 4);
});
test('un bulletin du lendemain pas encore sorti n’est pas une panne', async () => {
  const r = await lireRisques(sejour(cham), { zones, maintenant: midi, demander: reseau({ '12-28-FR': new Error('erreur 404') }) }), a = r.etapes[0].avalanche; assert.equal(a.panne, undefined); assert.equal(jugerAvalanche(a, '2026-12-28', midi).motif, 'tot');
});
test('Suisse : contour, niveau, et secteur sans bulletin', async () => {
  const carre = (x, y) => ({ type: 'Polygon', coordinates: [[[x, y], [x + .1, y], [x + .1, y + .1], [x, y + .1], [x, y]]] }), j = { features: [{ geometry: carre(7.9, 46.5), properties: { regions: [{ regionID: 'CH-1', name: 'Un' }], validTime: { startTime: '2026-12-27T16:00:00Z', endTime: '2026-12-28T16:00:00Z' }, dangerRatings: [{ mainValue: 'low' }] } }, { geometry: carre(8.0, 46.5), properties: { regions: [{ regionID: 'CH-2', name: 'Deux' }] } }] };
  assert.equal(lireSuisse(j).length, 2); const r = await lireRisques(sejour(ligne([7.95, 46.55], [8.05, 46.55]), 'ch'), { zones, maintenant: midi, demander: reseau({ 'slf.ch': j }) }), x = jugerAvalanche(r.etapes[0].avalanche, '2026-12-28', midi);
  assert.equal(x.n, 1); assert.equal(x.complet, false); assert.equal(x.manque[0].nom, 'Deux'); assert.equal(r.etapes[0].ch, true);
});
test('fermetures : sur le chemin, à côté, ou simple déviation', () => {
  const c = ligne([7.95, 46.55], [7.98, 46.55], 80), f = (id, type, a, b) => ({ featureId: id, geometry: { type: 'LineString', coordinates: ligne(a, b, 20).map(q => q.slice(0, 2)) }, properties: { sperrungen_type: type, title_fr: `<b>${id}</b>`, reason_fr: 'Chute de pierres' } });
  const l = lireFermetures({ results: [f('loin', 'closed_way', [7.95, 46.6], [7.98, 46.6]), f('coupe', 'closed_way', [7.965, 46.548], [7.965, 46.552]), f('sur', 'closed_way', [7.96, 46.55], [7.965, 46.55]), f('devie', 'detour', [7.96, 46.55], [7.965, 46.55])] }, c);
  assert.deepEqual(l.map(x => [x.titre, x.sur, x.fermee]), [['sur', true, true], ['coupe', false, true], ['devie', false, false]]); assert.ok(Math.abs(l[0].km - .8) < .15);
});
test('mouvements de terrain : à moins de 200 m, avec leur place', () => {
  const p = (x, y, t) => ({ geometry: { coordinates: [x, y] }, properties: { type_mvt: t, date_deb_mvt: '1996-12-17' } }), l = lireTerrain({ features: [p(6.885, 45.9355, '2'), p(6.95, 45.92, '1'), p(6.885, 45.935, '9')] }, cham);
  assert.equal(l.length, 1); assert.equal(l[0].type, 'éboulement ou chute de blocs'); assert.equal(l[0].an, '1996'); assert.ok(l[0].km > 1.5 && l[0].km < 2.5);
});
test('pentes : absentes quand l’étape n’est pas mesurée', () => {
  assert.equal(pentesEtape({ coords: cham }), null); assert.deepEqual(pentesEtape({ coords: cham, qualite: [{ i0: 0, i1: 30, raide: 10, expose: 0 }, { i0: 30, i1: 60, raide: 120, expose: 300 }] }).raide, 130); assert.ok(instantDe('2026-12-28') > midi);
});
test('réponse vide : rien de recensé chez Géorisques, une panne ailleurs', () => {
  assert.deepEqual(lireReponse('https://x/?TYPENAMES=ms:MVT_LOCALISE', 'application/json; subtype=geojson', ''), { features: [] }); assert.throws(() => lireReponse('https://x/?TYPENAMES=ms:MVT_LOCALISE', 'text/html', '')); assert.throws(() => lireReponse('https://aws.slf.ch/x', 'application/geo+json', ''));
});
