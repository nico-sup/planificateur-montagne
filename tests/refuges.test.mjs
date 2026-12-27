// Notes des refuges : ce qui est inconnu ne devient jamais une bonne note.
import test from 'node:test'; import assert from 'node:assert/strict';
import { CENTRE, repondre } from './monde.mjs'; import { decoder } from './png.mjs';
globalThis.fetch = async (u, o = {}) => { const r = repondre(String(u), String(o.body || '')); if (!r) throw new Error('réseau interdit : ' + u); return new Response(r.corps, { headers: { 'content-type': r.type } }); };
const { chargerTout, lireOverpass, lireRefugesInfo, fusionner } = await import('../src/services.js'), { chercherLocal, nettoyer, rayon } = await import('../src/planner.js'), { accrocher, noterCadre, noterCalme, noterQualite, noterSecteur, noteRefuge } = await import('../src/refuges.js'), { lireTexte } = await import('../src/confort.js');
test('qualité : tout refuge tenu a une note, mieux équipé = mieux noté, et on dit ce qui est estimé', () => {
  const q = (o, type = 'refuge', x = {}) => noterQualite({ type, confort: o, ...x });
  assert.equal(noterQualite({ type: 'refuge' }).n, null); assert.equal(noteRefuge({ qualite: { n: null }, cadre: { n: 9 }, calme: { n: 9 } }), null);
  const nu = q({ garde: true }), a = q({ garde: true, eau: true, wc: true }), b = q({ garde: true, eau: true, wc: true, douche: true, repas: true }), c = q({ garde: true, eau: true, wc: true }, 'refuge', { places: 120 }), sans = q({ garde: true, eau: true, wc: true, douche: false, repas: false });
  assert.ok(b.n > a.n && a.n > nu.n && nu.n > sans.n && sans.n < a.n, [nu.n, a.n, b.n, sans.n].join()); assert.ok(b.n <= 10); assert.match(c.pourquoi.join(), /120 places/); assert.equal(nu.sur, 0); assert.equal(a.sur, 1); assert.equal(b.sur, 2); assert.deepEqual(nu.probable, ['repas', 'toilettes']); assert.ok(nu.inconnu.includes('douche'));
  assert.ok(q({ garde: true, eau: true, etat: -1 }).n < q({ garde: true, eau: true }).n - 1); assert.ok(noterQualite({ type: 'refuge', tel: '01' }).n > 5, 'un téléphone suffit à savoir que le refuge est tenu');
  const cab = q({ garde: false, eau: true, chauffage: true, matelas: true, couvertures: true, wc: true }, 'cabane'), vide = q({ garde: false, eau: false, chauffage: false }, 'cabane'); assert.ok(vide.n < 3 && cab.n > vide.n + 3 && cab.n < b.n, [vide.n, cab.n, b.n].join());
});
test('texte des fiches : ce qui est écrit compte, un refus aussi, le local d’hiver jamais', () => {
  const t = (x, tenu = true) => lireTexte(x, tenu);
  assert.equal(t('2 douches chaudes à votre disposition').douche, true); assert.equal(t('toilettes à l’intérieur, pas de douche, pas de lavabo').douche, false); assert.equal(t('Ancienne douche et lavabo inutilisables').douche, false); assert.equal(t('La douche est hors service').douche, false);
  assert.equal(t("Pas d'eau avec le dîner").repas, true); assert.equal(t('aucun service de restauration').repas, false); assert.equal(t('Cet établissement ne prépare pas de repas; gestion libre').repas, false); assert.equal(t('1/2 pension 37 euros').repas, true); assert.equal(t('Très belle vue').repas, undefined);
  const h = t('Refuge gardé avec douches. En hiver : aucun moyen de chauffage, pas de toilettes. Refuge d’hiver : pas de douche'); assert.equal(h.douche, true); assert.equal(h.wc, undefined);
  assert.equal(t('Cabane très propre et bien entretenue', false).etat, 1); assert.equal(t('Abri en très mauvais état', false).etat, -1); assert.equal(t('La toiture est encore en assez bon état', false).etat, undefined); assert.equal(t('Le sentier est en bon état').etat, undefined); assert.equal(t('voir https://x.fr/douche-repas').douche, undefined);
});
test('qualité : eau « Non » d’un refuge gardé veut dire pas en libre accès, jamais « sans eau »', () => { const n = noterQualite({ type: 'refuge', confort: { garde: true, eau: false, wc: true } }); assert.match(n.pourquoi.join(), /libre accès/); assert.doesNotMatch(n.pourquoi.join(), /sans eau/); });
test('équipements lus dans les deux sources, sans inventer', () => {
  const [o] = lireOverpass({ elements: [{ type: 'node', id: 1, lon: 7, lat: 45, tags: { tourism: 'alpine_hut', name: 'Refuge A', shower: 'yes', internet_access: 'no', toilets: 'unknown' } }, { type: 'node', id: 2, lon: 7, lat: 45, tags: { natural: 'water', name: 'Usine à neige' } }] }).lieux; assert.equal(o.confort.douche, true); assert.equal(o.confort.repas, undefined);
  assert.equal(lireOverpass({ elements: [{ type: 'node', id: 2, lon: 7, lat: 45, tags: { natural: 'water', name: 'Usine à neige' } }, { type: 'node', id: 3, lon: 7, lat: 45, tags: { natural: 'water', name: 'Lac Noir' } }] }).spots.length, 1);
  const ri = lireRefugesInfo({ features: [{ geometry: { coordinates: [7, 45] }, properties: { nom: 'Refuge A', type: { id: 10, valeur: 'refuge gardé' }, info_comp: { eau: { valeur: 'Oui' }, latrines: { valeur: 'Inconnu' } }, date: { derniere_modif: '2025-09-24' } } }] }); assert.deepEqual(ri[0].confort, { garde: true, tenu: true, eau: true, maj: 2025 });
  const [m] = fusionner([o], ri, [7, 45]); assert.equal(m.confort.douche, true); assert.equal(m.confort.eau, true); assert.equal(m.confort.garde, true);
});
const c = nettoyer({ zone: 'x', jours: 3, kmMin: 4, kmMax: 20, dplusJour: 900 }), z = await chargerTout(CENTRE, rayon(c), () => {}, decoder); z.depart = { coord: CENTRE, nom: 'Départ' }; const l = noterSecteur(z, c);
test('secteur : chaque refuge a ses notes entre 0 et 10, et le classement suit', () => {
  assert.ok(l.length >= 3); for (const x of l) { for (const n of [x.notes.cadre.n, x.notes.calme.n, x.notes.note ?? 0]) assert.ok(n >= 0 && n <= 10, x.nom); assert.equal(x.notes.note, noteRefuge(x.notes)); assert.ok(x.loin >= 0); }
  const ok = l.filter(x => x.atteignable); assert.ok(ok.length >= 2); assert.deepEqual(ok.map(x => x.notes.note ?? -1), ok.map(x => x.notes.note ?? -1).sort((a, b) => b - a));
});
test('tranquillité : plus de places et plus près de la route = plus de monde', () => { const x = l[0], loin = noterCalme({ ...x, places: 20 }, z, 5), pres = noterCalme({ ...x, places: 120 }, z, .5); assert.ok(loin.n > pres.n + 3, `${loin.n} ${pres.n}`); assert.equal(noterCalme({ ...x, places: 20 }, z, NaN).pourquoi.some(t => /à pied/.test(t)), false); });
test('beauté : un lac et un glacier voisins montent la note', () => { const x = l[0], nu = { ...z, spots: [], glaciers: [], relief: null }, beau = { ...nu, reseau: z.reseau, spots: [{ type: 'lac', nom: 'Lac Test', coord: [x.coord[0] + .002, x.coord[1]] }], glaciers: [[[x.coord[0] + .01, x.coord[1]]]] }; Object.defineProperty(nu, 'reseau', { value: z.reseau }); const a = noterCadre(x, { ...nu, reseau: z.reseau }, 1500), b = noterCadre(x, beau, 1500); assert.ok(b.n > a.n + 2, `${a.n} ${b.n}`); assert.match(b.pourquoi.join(), /Lac Test/); });
test('les notes suivent les nuits de chaque proposition', async () => { const p = await chercherLocal(z, c, () => {}); accrocher(p, l); for (const x of p) { assert.ok(x.refuges > 0); assert.ok(x.etapes.slice(0, -1).every(e => e.points.at(-1).notes)); } assert.ok(l.some(x => x.dans.length)); });
test('note d’ensemble : un abri sommaire, même superbe et désert, passe après un bon refuge', () => { const n = (q, c, t) => noteRefuge({ qualite: { n: q }, cadre: { n: c }, calme: { n: t } }); assert.equal(n(2.5, 9.5, 10), 6); assert.ok(n(7, 7, 6) > n(2.5, 9.5, 10)); assert.equal(n(8, 8, 8), 8); });
test('local d’hiver et refuge gardé voisins : chacun sa fiche', () => {
  const o = (nom, x) => ({ type: 'refuge', nom, coord: [7 + x, 45], confort: {} }), f = (nom, x, garde) => ({ type: garde ? 'refuge' : 'cabane', nom, coord: [7 + x, 45], etat: '', source: `https://www.refuges.info/${nom}`, confort: { garde } });
  const l = fusionner([o('Local hors gardiennage du refuge de Terre Rouge', 0), o('Refuge de Terre Rouge', .0004)], [f('Refuge Hiver de Terre Rouge', .0004, false), f('Refuge de Terre Rouge', 0, true)], [7, 45]);
  assert.equal(l.find(x => /^Local/.test(x.nom)).confort.garde, false); assert.equal(l.find(x => /^Refuge de/.test(x.nom)).confort.garde, true);
});
