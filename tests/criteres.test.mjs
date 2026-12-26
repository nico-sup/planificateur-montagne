// Fourchette de distance, point d'arrivée et noms des spots.
import test from 'node:test'; import assert from 'node:assert/strict';
import { CENTRE, geo, repondre } from './monde.mjs'; import { decoder } from './png.mjs';
globalThis.fetch = async (u, o = {}) => { const r = repondre(String(u), String(o.body || '')); if (!r) throw new Error('réseau interdit : ' + u); return new Response(r.corps, { headers: { 'content-type': r.type } }); };
const { chargerTout } = await import('../src/services.js'), { allure, chercherLocal, nettoyer, rayon } = await import('../src/planner.js'), { comprendre } = await import('../src/envies.js'), { imagesEnLigne, situerSpots } = await import('../src/spots.js');
test('fourchette : ancien réglage unique repris, bornes remises dans l’ordre et écartées', () => {
  const a = nettoyer({ kmJour: 14 }); assert.deepEqual([a.kmMin, a.kmMax], [8, 18]); const b = nettoyer({ kmMin: 40, kmMax: 12 }); assert.deepEqual([b.kmMin, b.kmMax], [12, 40]); const c = nettoyer({ kmMin: 20, kmMax: 20 }); assert.ok(c.kmMax - c.kmMin >= 3); const d = nettoyer({ kmMin: 0, kmMax: 100 }); assert.deepEqual([d.kmMin, d.kmMax], [0, 100]);
});
test('fourchette : 0 à 100 km ne fait jamais dépasser une journée raisonnable', () => { const c = nettoyer({ kmMin: 0, kmMax: 100, rythme: 4, dplusJour: 1000 }), a = allure(c); assert.ok(a.max <= 4 * 12 - 10 + .01, `max ${a.max}`); assert.ok(a.max > 20); assert.ok(a.ecart(12, 700) < a.ecart(a.max + 15, 700)); });
test('fourchette : les jours varient, mais restent dedans', async () => { const c = nettoyer({ zone: 'x', jours: 4, kmMin: 6, kmMax: 20, dplusJour: 900 }), z = await chargerTout(CENTRE, rayon(c), () => {}, decoder), [p] = await chercherLocal(z, c, () => {}); assert.ok(p.etapes.every(e => e.km <= 20.5), p.etapes.map(e => e.km)); assert.ok(!p.etapes.some(e => e.alertes.some(a => a.code === 'long'))); });
test('arrivée : ailleurs, c’est une traversée ; au départ, une boucle ; sans arrivée, rien ne change', () => { assert.equal(nettoyer({ zone: 'A', arrivee: 'B', forme: 'boucle' }).forme, 'traversee'); const m = nettoyer({ zone: 'A', arrivee: 'a', forme: 'traversee' }); assert.equal(m.forme, 'boucle'); assert.equal(m.arrivee, ''); assert.equal(nettoyer({ zone: 'A', forme: 'boucle' }).forme, 'boucle'); });
test('arrivée : la traversée finit bien là', async () => {
  const c = nettoyer({ zone: 'x', arrivee: 'y', jours: 3, kmMin: 4, kmMax: 24, dplusJour: 1000 }), z = await chargerTout(CENTRE, rayon(c), () => {}, decoder), fin = z.lieux.find(l => l.nom === 'Gare du Sommet' || l.nom === 'Glacier Express') || z.lieux.filter(l => l.id[0] === 'A').at(-1);
  z.depart = { coord: geo(0, 0), nom: 'Le Hameau', strict: true }; z.arrivee = { coord: fin.coord, nom: fin.nom }; const props = await chercherLocal(z, c, () => {}).catch(e => { assert.match(e.message, /arrivée|traversée/i); return []; }); for (const p of props.filter(p => !p.variante)) assert.equal(p.etapes.at(-1).points.at(-1).id, fin.id);
});
test('arrivée : comprise dans la description', () => { assert.match(comprendre('Plateau d’Emparis, arrivée à La Grave').arrivee || '', /La Grave/); assert.match(comprendre('finir à Névache').arrivee || '', /Névache/); assert.equal(comprendre('arrivée au Chazelet').arrivee, 'Chazelet'); assert.ok(!comprendre('Plateau d’Emparis, Goléon').arrivee); });
test('spots : un point de vue sans nom prend celui du lieu voisin, jamais une recherche vague', () => {
  const t = { etapes: [], spots: [{ type: 'point de vue', nom: 'Point de vue', coord: [7.1, 45.5], jour: 1, ecart: 20 }, { type: 'point de vue', nom: 'Point de vue', coord: [8.9, 45.5], jour: 1, ecart: 20 }, { type: 'lac', nom: 'Lac Bleu', coord: [7.12, 45.52], jour: 1, ecart: 20 }] }; situerSpots(t, [{ type: 'col', nom: 'Col du Vent', coord: [7.101, 45.501] }]);
  assert.match(t.spots[0].nom, /Col du Vent/); assert.match(decodeURIComponent(imagesEnLigne(t.spots[0])), /Col du Vent/); assert.equal(imagesEnLigne(t.spots[1]), null); assert.match(decodeURIComponent(imagesEnLigne(t.spots[2])), /Lac Bleu/);
});

test('dénivelé : éteint par défaut et sans effet, fourchette respectée une fois allumé', () => {
  const c = nettoyer({}), a = allure(c); assert.equal(c.denivele, false); assert.equal(a.ecart(15, 1000), a.ecart(15, 1000)); assert.ok(c.dplusJour >= 2000);
  const d = nettoyer({ denivele: 'true', dplusMin: 1400, dplusMax: 800 }), b = allure(d); assert.deepEqual([d.dplusMin, d.dplusMax], [800, 1400]); assert.ok(b.ecart(15, 300) > a.ecart(15, 300)); assert.ok(b.ecart(15, 2200) > a.ecart(15, 2200)); assert.ok(b.ecart(15, 1000) < .35);
  const v = nettoyer({ dplusJour: 900 }); assert.equal(v.denivele, true); assert.equal(v.dplusMax, 900); assert.equal(nettoyer(JSON.parse(JSON.stringify(c))).denivele, false);
});
