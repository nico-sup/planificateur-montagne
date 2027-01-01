import test from 'node:test'; import assert from 'node:assert/strict'; import { buts, demandesBoucles, lireBoucle, enchainerDemandes } from '../src/boucles.js'; import { casesAutour, deplier, reunirGrand } from '../src/circuits.js'; import { lireTrace } from '../src/groupe.js'; import { blocs, cases, chaines, lire, ranger, souci, verser } from '../scripts/circuits.mjs';
const D = [6.069, 45.092], f = (pts, tags = 'highway=path') => ({ geometry: { coordinates: pts.slice(1).flatMap((q, i) => Array.from({ length: 20 }, (_, k) => [pts[i][0] + (q[0] - pts[i][0]) * k / 20, pts[i][1] + (q[1] - pts[i][1]) * k / 20, 1800])).concat([[...pts.at(-1), 1800]]) }, properties: { 'filtered ascend': '312', messages: [['Distance', 'WayTags'], ['6000', tags]] } }), est = [D, [6.09, 45.1], [6.11, 45.092], [6.09, 45.084], D];
test('une boucle est gardée si elle en vaut la peine', () => {
  const b = lireBoucle(f(est), D, [['Col de Sarenne', 'col', 6.11, 45.092], ['Loin', 'col', 6.2, 45.2]]); assert.equal(b.par, 'Col de Sarenne'); assert.equal(b.cote, 'à l’est'); assert.equal(b.dplus, 310); assert.ok(b.km > 6 && b.km < 8);
  assert.equal(lireBoucle(f([D, [6.11, 45.092], D]), D), null, 'aller-retour'); assert.equal(lireBoucle(f(est, 'highway=tertiary'), D), null, 'route'); assert.equal(lireBoucle(f(est, 'highway=path sac_scale=alpine_hiking'), D), null, 'difficile'); assert.equal(lireBoucle(f(est), D, [], [b]), null, 'la même');
  assert.ok(demandesBoucles(D).every(l => l.length === 1 && l[0].includes('engineMode=4')));
  const noms = [['Col de Sarenne', 'col', 6.1491, 45.0875], ['Col de Maronne', 'col', 6.0748, 45.0604], ['Lac', 'lac', 6.1, 45.1], ['Trop loin', 'col', 6.3, 45.1]]; assert.deepEqual(buts(D, noms).map(n => n[0]), ['Col de Sarenne', 'Col de Maronne']); assert.equal(demandesBoucles(D, noms).filter(l => l.length === 2).length, 2);
  const aller = f(est.slice(0, 3)), retour = f(est.slice(2)); assert.equal(lireBoucle(enchainerDemandes([aller, retour]), D).dplus, 620);
});
test('les circuits préparés se relisent, et un résultat douteux est refusé', async () => {
  const opl = ['n5 v0 dV Tname=Col%20%de%20%Sarenne,natural=saddle x6.14 y45.09', 'w1 v0 dV T Nn1x6.07y45.09,n2x6.09y45.1,n3x6.1y45.12', 'w2 v0 dV Thighway=path Nn4x6.13y45.1,n3x6.1y45.12', 'r9 v0 dV Tname=Tour%2c%%20%A,route=hiking Mw1@,w2@,n5@guidepost', 'r10 v0 dV Tname=Coupé,route=hiking Mw1@,w3@'], c0 = cases(['24_180'], [{ coord: [6.8, 45.5] }]), tas = {}; verser(tas, await lire(opl), c0.tout, '2_15'); const { index, fichiers } = ranger(tas, c0, '2026-12-31');
  assert.equal(index.nb, 1); const [k] = Object.keys(fichiers), c = deplier(JSON.parse(fichiers[k]).c[0], lireTrace); assert.equal(c.nom, 'Tour, A'); assert.deepEqual(c.lignes[0][0], [6.07, 45.09]); assert.equal(c.lignes.length, 1); assert.deepEqual(JSON.parse(fichiers[k]).l[0].slice(0, 2), ['Col de Sarenne', 'col']);
  assert.ok(casesAutour(D, 30).includes(k)); assert.ok(index.bords.includes('23_180') && !index.bords.includes(k)); assert.equal(index.tuiles['23_180'], ''); assert.ok(blocs(c0.tout).some(b => b.nom === '2_15'));
  const t = { '24_180': 'a', '27_183': 'a', '26_179': 'a' }; assert.match(souci({ nb: 900, tuiles: t }, null), /Gavarnie|Chamonix|Huez/); assert.match(souci(index), /seulement 1/); assert.equal(souci({ nb: 900, tuiles: t }, { nb: 1000, tuiles: t }, []), null); assert.match(souci({ nb: 700, tuiles: t }, { nb: 1000, tuiles: t }), /au lieu de/);
});
test('grands tracés et via ferrata : rangés par case, réunis en un seul', async () => {
  const opl = ['w1 v0 dV T Nn1x5.6y45.09,n2x5.9y45.1,n3x6.1y45.09', 'w2 v0 dV T Nn4x6.4y45.1,n3x6.1y45.09', 'r9 v0 dV Tname=GR%20%54,route=hiking Mw1@,w2@,w99@', 'w3 v0 dV Thighway=via_ferrata,name=Les%20%Perrons Nn5x6.07y45.05,n6x6.072y45.052', 'w4 v0 dV Thighway=via_ferrata,name=Les%20%Perrons Nn6x6.072y45.052,n7x6.074y45.053', 'w5 v0 dV Troute=ski,piste:type=downhill,name=Piste Nn6x6.072y45.052,n7x6.074y45.053'], c0 = cases(['22_180', '23_180', '24_180', '25_180'], []), tas = {}; verser(tas, await lire(opl), c0.tout); const { index, fichiers } = ranger(tas, c0, 'x');
  assert.equal(index.grands, 1); assert.equal(index.nb, 1); const f = JSON.parse(fichiers['24_180']).c[0]; assert.equal(f[1], 'Les Perrons'); assert.equal(f[11], 'ferrata'); assert.ok(f[0] < 0);
  const g = casesAutour([6.07, 45.05], 10).flatMap(k => (fichiers[k] ? JSON.parse(fichiers[k]).g : [])); const x = reunirGrand(g, [6.07, 45.05], 10, lireTrace); assert.ok(x.grand && x.depart[0] > 6); assert.equal(reunirGrand(g, [6.07, 46], 10, lireTrace), null);
  assert.equal(chaines([[[0, 0], [1, 1]], [[2, 2], [1, 1]], [[2, 2], [3, 3]], [[9, 9], [8, 8]]]).length, 2);
});

test('une boucle connue est reconnue d’après son tracé, un aller simple ou un aller-retour non', async () => {
  const { diteBoucle, enBoucle, estBoucle } = await import('../src/parcours.js'), R = (n, a = 0, b = 2 * Math.PI, r = .01) => Array.from({ length: n }, (_, i) => { const t = a + (b - a) * i / (n - 1); return [6 + r * Math.cos(t), 45 + r * .7 * Math.sin(t)]; });
  const rond = R(60), droit = Array.from({ length: 30 }, (_, i) => [6 + i * .002, 45 + .001 * Math.sin(i)]);
  assert.equal(estBoucle([rond]), true); assert.equal(estBoucle([R(60, 0, 6.2)]), true, 'départ et arrivée proches mais pas identiques');
  assert.equal(estBoucle([rond.slice(40), rond.slice(0, 21), rond.slice(20, 41)]), true, 'tronçons dans le désordre');
  assert.equal(estBoucle([[[6.016, 45], ...rond]]), true, 'une queue jusqu’au parking');
  assert.equal(estBoucle([droit]), false); assert.equal(estBoucle([[...droit, ...[...droit].reverse()]]), false, 'aller-retour'); assert.equal(estBoucle([R(40, 0, 4)]), false, 'un arc');
  assert.equal(estBoucle([[[5.98, 45], [5.99, 45], ...rond.map(([x, y]) => [12 - x, y]), ...R(30, 0, Math.PI).map(([x, y]) => [12 - x, y]), [6.02, 45], [6.03, 45]]]), false, 'aller simple avec une boucle au milieu');
  assert.equal(diteBoucle({ nom: 'Boucle du lac' }), true); assert.equal(diteBoucle({ nom: 'Boucle du lac', de: 'A', vers: 'B' }), false); assert.equal(diteBoucle({ nom: 'Sentier de la Tour de Crest' }), false);
  assert.equal(enBoucle({ grand: true, boucle: true }), true); assert.equal(enBoucle({ lignes: [rond] }), true);
});

test('pistes de ski de fond : avec ou sans nom, un réseau sans nom compte une fois', async () => {
  const { lire } = await import('../scripts/circuits.mjs'), w = (id, t, ...p) => `w${id} v0 dV T${t} N${p.map(([x, y], i) => `n${id}${i}x${x}y${y}`).join()}`;
  const opl = [w(1, 'piste:type=nordic', [6.1, 45.1], [6.12, 45.1]), w(2, 'piste:type=nordic', [6.12, 45.1], [6.12, 45.12]), w(3, 'piste:type=nordic', [6.5, 45.1], [6.501, 45.1]), w(4, 'highway=track,name=Chemin%20%du%20%bois,piste:type=nordic', [6.12, 45.12], [6.14, 45.12]), w(5, 'piste:name=La%20%Verte,piste:type=nordic', [6.2, 45.1], [6.23, 45.1]), w(6, 'piste:type=downhill,name=Noire', [6.2, 45.1], [6.23, 45.1]), w(7, 'piste:type=nordic', [6.3, 45.1], [6.33, 45.1]), 'r9 v0 dV Tpiste:name=Grande%20%boucle,piste:type=nordic,route=piste Mw7@'];
  const { circuits } = await lire((async function* () { yield* opl; })()), l = circuits.map(c => [c[0], c[1], c[11]]).sort((a, b) => a[0] - b[0]);
  assert.deepEqual(l, [[-5, 'La Verte', 'skifond'], [-1, null, 'skifond'], [9, 'Grande boucle', 'skifond']]);
});

test('le ski de fond est rangé à part : une ancienne version de l’app ne le lit pas', async () => {
  const { ranger } = await import('../scripts/circuits.mjs'), c = (id, g) => [id, 'x', null, 3, null, 0, null, null, 6.1, 45.1, '', ...(g ? [g] : [])];
  const r = ranger({ '24_180': { c: [c(2, 'skifond'), c(1, '')], g: [], l: [] } }, { coeur: new Set(['24_180']), tout: new Set(['24_180']) }, '2027-01-01'), t = JSON.parse(r.fichiers['24_180']);
  assert.deepEqual([t.c.map(x => x[0]), t.f.map(x => x[0]), r.index.nb], [[1], [2], 2]);
});

test('parkings : seulement ceux qui servent à un tracé, jamais un parking privé, un seul par endroit', async () => {
  const { lire, ranger, verser } = await import('../scripts/circuits.mjs'), w = (id, t, ...p) => `w${id} v0 dV T${t} N${p.map(([x, y], i) => `n${id}${i}x${x}y${y}`).join()}`, P = (id, t, x, y) => `n${id} v0 dV Tamenity=parking${t} x${x} y${y}`;
  const opl = [P(1, '', 6.1005, 45.1005), P(2, ',access=private', 6.1101, 45.1001), P(3, '', 6.2, 45.3), P(4, ',name=Les%20%Pins', 6.1009, 45.1007), w(5, 'amenity=parking', [6.139, 45.101], [6.141, 45.101], [6.14, 45.103]), w(6, '', [6.1, 45.1], [6.14, 45.1]), 'r9 v0 dV Tname=Sentier,route=hiking Mw6@'];
  const l = await lire((async function* () { yield* opl; })()), tout = new Set(['24_180']), tas = {}; verser(tas, l, tout);
  assert.deepEqual(JSON.parse(ranger(tas, { coeur: tout, tout }, '2027-01-01').fichiers['24_180']).p, [[6.1009, 45.1007, 'Les Pins'], [6.14, 45.1017]]);
});

test('un circuit qui traverse un parking dessiné reste entier', async () => {
  const { lire } = await import('../scripts/circuits.mjs'), { circuits, parkings } = await lire(['w1 v0 dV T Nn1x6.1y45.1,n2x6.12y45.1', 'w2 v0 dV Tamenity=parking Nn2x6.12y45.1,n3x6.13y45.1', 'r9 v0 dV Tname=Sentier,route=hiking Mw1@,w2@']);
  assert.equal(circuits.length, 1); assert.ok(circuits[0][3] > 2.2); assert.equal(parkings.length, 1);
});
