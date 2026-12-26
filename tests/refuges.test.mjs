// Notes des refuges : ce qui est inconnu ne devient jamais une bonne note.
import test from 'node:test'; import assert from 'node:assert/strict';
import { CENTRE, repondre } from './monde.mjs'; import { decoder } from './png.mjs';
globalThis.fetch = async (u, o = {}) => { const r = repondre(String(u), String(o.body || '')); if (!r) throw new Error('réseau interdit : ' + u); return new Response(r.corps, { headers: { 'content-type': r.type } }); };
const { chargerTout, lireOverpass, lireRefugesInfo, fusionner } = await import('../src/services.js'), { chercherLocal, nettoyer, rayon } = await import('../src/planner.js'), { accrocher, noterCadre, noterCalme, noterQualite, noterSecteur, noteRefuge } = await import('../src/refuges.js');
test('qualité : pas de note sans information, mieux équipé = mieux noté', () => {
  assert.equal(noterQualite({ type: 'refuge' }).n, null); assert.equal(noterQualite({ type: 'refuge', places: 30, confort: { garde: true } }).n, null);
  const a = noterQualite({ type: 'refuge', places: 30, confort: { garde: true, eau: true, wc: true } }), b = noterQualite({ type: 'refuge', places: 30, confort: { garde: true, eau: true, wc: true, douche: true, repas: true } }), c = noterQualite({ type: 'refuge', places: 120, confort: { garde: true, eau: true, wc: true } });
  assert.ok(b.n > a.n && a.n > c.n, [a.n, b.n, c.n].join()); assert.ok(b.n <= 10); assert.match(c.pourquoi.join(), /120 places/);
});
test('qualité : eau « Non » d’un refuge gardé veut dire pas en libre accès, jamais « sans eau »', () => { const n = noterQualite({ type: 'refuge', confort: { garde: true, eau: false, wc: true } }); assert.match(n.pourquoi.join(), /libre accès/); assert.doesNotMatch(n.pourquoi.join(), /sans eau/); });
test('équipements lus dans les deux sources, sans inventer', () => {
  const [o] = lireOverpass({ elements: [{ type: 'node', id: 1, lon: 7, lat: 45, tags: { tourism: 'alpine_hut', name: 'Refuge A', shower: 'yes', internet_access: 'no', toilets: 'unknown' } }, { type: 'node', id: 2, lon: 7, lat: 45, tags: { natural: 'water', name: 'Usine à neige' } }] }).lieux; assert.equal(o.confort.douche, true); assert.equal(o.confort.repas, undefined);
  assert.equal(lireOverpass({ elements: [{ type: 'node', id: 2, lon: 7, lat: 45, tags: { natural: 'water', name: 'Usine à neige' } }, { type: 'node', id: 3, lon: 7, lat: 45, tags: { natural: 'water', name: 'Lac Noir' } }] }).spots.length, 1);
  const ri = lireRefugesInfo({ features: [{ geometry: { coordinates: [7, 45] }, properties: { nom: 'Refuge A', type: { id: 10, valeur: 'refuge gardé' }, info_comp: { eau: { valeur: 'Oui' }, latrines: { valeur: 'Inconnu' } }, date: { derniere_modif: '2025-09-24' } } }] }); assert.deepEqual(ri[0].confort, { garde: true, eau: true, maj: 2025 });
  const [m] = fusionner([o], ri, [7, 45]); assert.equal(m.confort.douche, true); assert.equal(m.confort.eau, true); assert.equal(m.confort.garde, true);
});
const c = nettoyer({ zone: 'x', jours: 3, kmMin: 4, kmMax: 20, dplusJour: 900 }), z = await chargerTout(CENTRE, rayon(c), () => {}, decoder); z.depart = { coord: CENTRE, nom: 'Départ' }; const l = noterSecteur(z, c);
test('secteur : chaque refuge a ses notes entre 0 et 10, et le classement suit', () => {
  assert.ok(l.length >= 3); for (const x of l) { for (const n of [x.notes.cadre.n, x.notes.calme.n, x.notes.note]) assert.ok(n >= 0 && n <= 10, x.nom); assert.equal(x.notes.note, noteRefuge(x.notes)); assert.ok(x.loin >= 0); }
  const ok = l.filter(x => x.atteignable); assert.ok(ok.length >= 2); assert.deepEqual(ok.map(x => x.notes.note), ok.map(x => x.notes.note).sort((a, b) => b - a));
});
test('tranquillité : plus de places et plus près de la route = plus de monde', () => { const x = l[0], loin = noterCalme({ ...x, places: 20 }, z, 5), pres = noterCalme({ ...x, places: 120 }, z, .5); assert.ok(loin.n > pres.n + 3, `${loin.n} ${pres.n}`); assert.equal(noterCalme({ ...x, places: 20 }, z, NaN).pourquoi.some(t => /à pied/.test(t)), false); });
test('beauté : un lac et un glacier voisins montent la note', () => { const x = l[0], nu = { ...z, spots: [], glaciers: [], relief: null }, beau = { ...nu, reseau: z.reseau, spots: [{ type: 'lac', nom: 'Lac Test', coord: [x.coord[0] + .002, x.coord[1]] }], glaciers: [[[x.coord[0] + .01, x.coord[1]]]] }; Object.defineProperty(nu, 'reseau', { value: z.reseau }); const a = noterCadre(x, { ...nu, reseau: z.reseau }, 1500), b = noterCadre(x, beau, 1500); assert.ok(b.n > a.n + 2, `${a.n} ${b.n}`); assert.match(b.pourquoi.join(), /Lac Test/); });
test('les notes suivent les nuits de chaque proposition', async () => { const p = await chercherLocal(z, c, () => {}); accrocher(p, l); for (const x of p) { assert.ok(x.refuges > 0); assert.ok(x.etapes.slice(0, -1).every(e => e.points.at(-1).notes)); } assert.ok(l.some(x => x.dans.length)); });
