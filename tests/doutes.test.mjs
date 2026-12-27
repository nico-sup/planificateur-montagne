// Portions délicates : redescendre vers un sentier connu et remonter, comme au col du Chardonnet.
import test from 'node:test'; import assert from 'node:assert/strict';
import { Reseau } from '../src/reseau.js'; import { nettoyer, tracerEtape } from '../src/planner.js'; import { decouper } from '../src/sections.js';
import { consignes, contourner, ligneDetour, portionA, portions, pourquoi } from '../src/doutes.js'; import { rattacher, retrouverChemin } from '../src/autres.js'; import { alleger } from '../src/stock.js'; import { douteIci } from '../src/terrain.js'; import { ouvrir } from '../src/bis.js';
const KX = 78.8, KY = 111.2, geo = (x, y) => [6.3 + x / KX, 45 + y / KY];
// Un balcon à 2 300 m, avec une vire au milieu. En dessous, un refuge d'où part le chemin classique du col.
const alt = (lon, lat) => 2300 + Math.min(0, (lat - 45) * KY * 250) + Math.max(0, ((lon - 6.3) * KX - 6) * 150);
function monde({ vire = {}, sentier = {}, pente = 15 } = {}) {
  let id = 1; const noeuds = {}, ways = [], voie = (pts, tags) => { const nodes = [], geometry = []; pts.forEach(([x, y], i) => { const k = i === 0 || i === pts.length - 1 ? `${x}|${y}` : `n${++id}`; const [lon, lat] = geo(x, y); nodes.push(noeuds[k] ??= ++id); geometry.push({ lon, lat }); }); ways.push({ type: 'way', id: ++id, nodes, geometry, tags }); };
  const T2 = { highway: 'path', sac_scale: 'mountain_hiking', trail_visibility: 'good' };
  voie([[0, 0], [2, .1], [4, 0]], T2); voie([[4, 0], [5, .1], [6, 0]], { highway: 'path', ...vire }); voie([[6, 0], [7, .1], [8, 0]], T2); voie([[8, 0], [10, 0], [12, 0]], T2);
  if (sentier) { voie([[4, 0], [4.2, -.6], [4.6, -1.2]], { ...T2, ...sentier }); voie([[4.6, -1.2], [5.4, -.6], [6, 0]], { ...T2, ...sentier }); }
  const lieux = [{ id: 'A', type: 'refuge', nom: 'Refuge du Départ', coord: geo(0, 0), alt: 2300 }, { id: 'B', type: 'refuge', nom: 'Refuge du Bout', coord: geo(12, 0), alt: 3200 }, { id: 'C', type: 'refuge', nom: 'Refuge des Vaches', coord: geo(4.65, -1.25), alt: 2000 }, { id: 'K', type: 'col', nom: 'Col du Milieu', coord: geo(8, 0), alt: 2600 }], r = new Reseau(); r.ajouter({ elements: ways });
  return { lieux, spots: [], equipes: [], glaciers: [], reseau: r.construire(lieux, { alt, pente: () => pente, penteProche: () => pente, versant: () => [pente, pente] }) };
}
const aller = async (m, o = {}) => { const c = nettoyer({ zone: 'x', jours: 2, kmMin: 5, kmMax: 30, rythme: 4, ...o }), z = monde(m), e = await tracerEtape(['A', 'B'], z, c); e.sections = decouper(e, z.lieux, []); contourner({ etapes: [e] }, z, c); return { e, z, c }; };
test('portion peu décrite : redescendre au refuge du dessous et reprendre le chemin classique', async () => {
  const { e, z, c } = await aller(); assert.equal(e.doutes.length, 1); const [x] = e.doutes; assert.ok(Math.abs(x.km0 - 4) < .1 && Math.abs(x.km1 - 6) < .1, `${x.km0} ${x.km1}`); assert.ok(x.flou > 1900); assert.match(pourquoi(x), /^Chemin peu décrit/);
  const d = x.detour; assert.ok(d); assert.equal(d.retour, 0); assert.equal(d.flou, 0); const l = consignes(d); assert.equal(l[0].type, 'descente'); assert.equal(l[0].nom, 'Refuge des Vaches'); assert.equal(l[1].type, 'montee'); assert.ok(Math.abs(d.km1 - 6) < .1); assert.ok(d.dkm > .4 && d.ddplus > 200 && d.dh > .3); assert.ok(Math.abs(d.heures - e.heures - d.dh) < .02);
  const t = ouvrir(d.trace); assert.ok(Math.hypot(t[0][0] - geo(4, 0)[0], t[0][1] - 45) < 1e-4); assert.ok(Math.hypot(t.at(-1)[0] - geo(6, 0)[0], t.at(-1)[1] - 45) < 1e-4);
  // Le prendre : la journée entière, sans la portion.
  const ch = ligneDetour(e, z, c, x.km0), r = z.reseau; assert.ok(Math.abs(r.longueur(ch) / 1000 - e.km - d.dkm) < .15); let q = null; for (const s of ch) { const a = r.aretes[Math.abs(s) - 1], [u, v] = s > 0 ? [a.de, a.a] : [a.a, a.de]; if (q != null) assert.equal(u, q); q = v; } assert.ok(!ch.some(s => { const a = r.voies[r.aretes[Math.abs(s) - 1].v]; return !a.sac_scale; }));
});
test('portion difficile : même détour, avec sa difficulté et ses raisons ; en hiver aussi', async () => {
  const { e } = await aller({ vire: { sac_scale: 'demanding_mountain_hiking', trail_visibility: 'good' } }, { sac: 4 }), x = e.doutes.find(x => x.km0 > 3.8 && x.km0 < 4.2);
  assert.ok(x, JSON.stringify(e.sections.map(s => s.niveau))); assert.ok(x.dur > 0 && x.n >= 2 && !x.flou); assert.ok(x.detour && x.detour.n < x.n); assert.doesNotMatch(pourquoi(x), /peu décrit/);
  const h = await aller({}, { saison: 'hiver', kmMin: 4, kmMax: 30 }); assert.ok(h.e.doutes.some(x => x.detour || x.detour === null));
});
test('aucun chemin plus sûr : c’est dit, jamais inventé', async () => {
  assert.equal((await aller({ sentier: null })).e.doutes[0].detour, null); assert.equal((await aller({ sentier: { trail_visibility: 'no' } })).e.doutes[0].detour, null);
  assert.equal((await aller({ sentier: { sac_scale: 'difficult_alpine_hiking' } })).e.doutes[0].detour, null);
});
test('jamais présenté comme une solution : un détour plus difficile que la portion évitée', async () => {
  const { e } = await aller({ sentier: { sac_scale: 'demanding_mountain_hiking' } }, { sac: 4 }), d = e.doutes.find(x => x.flou > 1900).detour; assert.ok(d.plusDur); assert.equal(d.n, 2);
});
test('chemin bien décrit partout : aucune portion', async () => { const { e } = await aller({ vire: { sac_scale: 'mountain_hiking', trail_visibility: 'good' } }); assert.deepEqual(e.doutes, []); });
test('découpage : trous comblés, coupé au col', () => {
  const b = v => ({ q: { fiable: v ? 0 : 2 }, j: { n: 1 } }), m = [0, 500, 600, 1100, 1600, 2600]; assert.deepEqual(portions([1, 0, 1, 1, 0].map(b), m), [{ i0: 0, i1: 3 }]); assert.deepEqual(portions([1, 0, 1, 1, 0].map(b), m, [1100]), [{ i0: 0, i1: 2 }, { i0: 3, i1: 3 }]);
});
test('sous le doigt : la portion touchée, la plus proche, sinon rien', () => { const e = { doutes: [{ km0: 1, km1: 2, m: 1000 }, { km0: 2, km1: 2.5, m: 500 }] }; assert.equal(portionA(e, 1.5).km0, 1); assert.equal(portionA(e, 2.2).km0, 2); assert.equal(portionA(e, 3), null); assert.equal(portionA({}, 1), null); });
test('séjour relu depuis l’appareil : ses tronçons sont retrouvés, ou refusés si la carte a changé', async () => {
  const { e, z } = await aller(), t = structuredClone(alleger({ etapes: [e] })); assert.equal(t.etapes[0].chemin, undefined); assert.ok(rattacher(z, t)); assert.deepEqual(t.etapes[0].chemin, e.chemin);
  const autre = monde({ vire: { sac_scale: 'hiking' } }); const faux = structuredClone(t.etapes[0].coords); faux[Math.floor(faux.length / 2)][1] += .002; assert.equal(retrouverChemin(autre.reseau, faux), null);
});
test('sur le terrain : prévenu avant le carrefour, plus après', async () => {
  const { e } = await aller(), t = { etapes: [e] }, a = douteIci(t, { j: 0, km: 3.4 }); assert.ok(a && Math.abs(a.avant - .6) < .1 && !a.dedans); assert.equal(douteIci(t, { j: 0, km: 2 }), null); assert.ok(douteIci(t, { j: 0, km: 5 }).dedans); assert.equal(douteIci(t, { j: 0, km: 6.2 }), null); assert.equal(douteIci(t, null), null);
});
