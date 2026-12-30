// Deux chemins, un seul refuge : la paire de chaque jour, l'échange sans réseau, et le choix de chacun. Massif inventé, sans réseau.
import test from 'node:test'; import assert from 'node:assert/strict';
import { CENTRE, geo, repondre } from './monde.mjs'; import { decoder } from './png.mjs';
globalThis.fetch = async (u, o = {}) => { const x = repondre(String(u), String(o.body || '')); if (!x) throw new Error('hors ligne'); return new Response(x.corps, { headers: { 'content-type': x.type } }); };
const { chargerTout } = await import('../src/services.js'), { chercherLocal, nettoyer } = await import('../src/planner.js'), { decouper, niveauJour } = await import('../src/sections.js'), { colsFranchis } = await import('../src/spots.js'), { basculer, classerPaires, PLUS_LONG, preparerDuo, ranger } = await import('../src/duo.js'), { allegerDuo, conseil, duoDuJour, heuresPour, joursDoubles, lireChoix, mesChoix, possible, prepare, quiPrend, tracesEnPlus, versionDe } = await import('../src/duo-garde.js'), { ficheBase } = await import('../src/fiche.js');
const V = { nom: 'Refuge du Vallon', coord: geo(9, 8), type: 'refuge' }, C = { nom: 'Refuge de la Crête', coord: geo(1.5, 9.5), type: 'refuge' };
const c = nettoyer({ zone: 'Le Hameau', jours: 3, forme: 'boucle', kmMin: 8, kmMax: 21, rythme: 4, nuits: [{ n: 1, ...V }, { n: 2, ...C }] });
const z = await chargerTout(CENTRE, 14, () => {}, decoder); z.depart = { coord: CENTRE, nom: 'Le Hameau', strict: true }; z.arrivee = null;
// Le premier séjour proposé qui a deux chemins au moins un jour.
let base, t; for (base of await chercherLocal(z, c, () => {})) { for (const e of base.etapes) e.sections = decouper(e, z.lieux, []); Object.assign(base, { spots: [], cols: colsFranchis(base.etapes, z.lieux), autour: [] }); t = { ...base, duo: await preparerDuo(z, c, base) }; if (joursDoubles(t).length) break; } const D = joursDoubles(t), copie = x => JSON.parse(JSON.stringify(x));
const faux = (heures, n = 2, o = {}) => ({ heures, max: 2000, km: 10, alertes: [], terrain: { sol: {} }, sections: [{ de: 0, a: 10, niveau: n, km: 10 }], ...o });

test('tranquille ne veut jamais dire plus court mais plus dur', () => {
  const niv = e => niveauJour(e)?.n; assert.ok(niv(faux(4, 4)) > niv(faux(4, 2)), 'la maquette parle bien au vrai calcul de niveau');
  const a = faux(4), b = faux(5.5); assert.deepEqual(ranger(b, a), [a, b]); assert.equal(ranger(faux(4), faux(4.2)), null, 'deux chemins équivalents'); assert.equal(ranger(faux(4, 4), faux(5.5, 2)), null, 'plus court mais plus dur'); assert.equal(ranger(faux(4), faux(4 * PLUS_LONG + .5)), null, 'trop d’écart pour se retrouver');
  const alpin = (h, T) => faux(h, 3, { terrain: { sol: {}, difficulte: { [`T${T}`]: 400 } } }); assert.equal(ranger(alpin(4, 6), alpin(5, 4)), null, 'T6 plus court que T4 : pas tranquille'); assert.ok(ranger(alpin(4, 4), alpin(4, 5)));
});
test('une ligne avec une alerte grave, ou qui refait un autre jour, n’est jamais proposée', () => {
  const e = faux(4); assert.equal(classerPaires(e, [faux(5)]).length, 1); assert.deepEqual(classerPaires(e, [faux(5, 2, { alertes: [{ grave: true }] })]), []); assert.deepEqual(classerPaires(e, [faux(5)], () => 5000), []);
});
test('chaque jour : même départ, même refuge, dans la difficulté choisie', () => {
  assert.ok(D.length >= 1, 'au moins un jour à deux chemins'); assert.ok(prepare(t) && possible(t)); assert.equal(t.duo.jours.length, 3);
  for (const i of D) { const T = versionDe(t, i, 't'), S = versionDe(t, i, 's'); for (const e of [T, S]) { assert.deepEqual([e.points[0].nom, e.points.at(-1).nom], [base.etapes[i].points[0].nom, base.etapes[i].points.at(-1).nom]); assert.ok(e.sections.length); }
    assert.ok(T.heures <= S.heures + .01 && S.heures <= T.heures * PLUS_LONG + .02); assert.ok(niveauJour(T).n <= niveauJour(S).n); const autre = duoDuJour(t, i).autre.e; assert.ok(!autre.alertes.some(a => a.grave)); assert.ok(autre.km >= c.kmMin - .1 && autre.km <= c.kmMax + .1); assert.ok(Math.max(...autre.sections.map(x => x.niveau || 1)) <= Math.max(c.sac, 1)); }
  for (const [i, x] of t.duo.jours.entries()) if (!D.includes(i)) assert.ok(x.raison);
});
test('échanger ne touche que ce jour, et revenir rend le séjour de départ', () => {
  const i = D[0], x = basculer(t, i, c, { fiche: ficheBase(t, c) }), autre = duoDuJour(t, i).autre.e; assert.deepEqual(x.t.etapes[i].coords, autre.coords); assert.equal(x.t.nom, t.nom, 'le nom range les activités : il ne bouge pas'); assert.equal(x.fiche.etapes.length, 3);
  t.etapes.forEach((e, j) => { if (j !== i) assert.equal(x.t.etapes[j], e); }); assert.ok(Math.abs(x.t.bilan.km - x.t.etapes.reduce((a, e) => a + e.km, 0)) < .01); assert.notEqual(mesChoix(x.t)[i], mesChoix(t)[i]);
  const r = basculer(copie(x.t), i, c).t; assert.equal(r.etapes[i].km, t.etapes[i].km); assert.equal(mesChoix(r), mesChoix(t)); assert.ok(Math.abs(r.bilan.km - t.bilan.km) < .01); assert.deepEqual(r.planB?.[i]?.length, t.planB?.[i]?.length); assert.deepEqual(r.spots, copie(t.spots)); assert.deepEqual(r.cols, copie(t.cols));
});
test('un lieu demandé et absent de l’autre chemin est dit, puis retrouvé', () => {
  const i = D[0], u = copie(t); u.envies = [{ nom: 'Lac voulu', type: 'lieu', ok: true, jour: i + 1 }]; u.duo.jours[i].autre.perdus = ['Lac voulu']; const a = basculer(u, i, c).t; assert.equal(a.envies[0].ok, false); assert.deepEqual(duoDuJour(a, i).autre.perdus, []); const b = basculer(a, i, c).t; assert.equal(b.envies[0].ok, true); assert.deepEqual(duoDuJour(b, i).autre.perdus, ['Lac voulu']);
});
test('trace changée ailleurs, ou séjour abîmé : la paire s’efface, sans planter', () => {
  const i = D[0], u = copie(t); u.etapes[i].km += 3; assert.equal(duoDuJour(u, i), null); assert.ok(!prepare(u)); assert.equal(basculer(u, i, c), null);
  const v = copie(t); v.duo.jours[i].autre.e.coords = 'x'; assert.equal(duoDuJour(v, i), null); for (const d of [null, 3, {}, { v: 1 }, { v: 1, jours: [null] }]) { const w = { ...t, duo: d }; assert.deepEqual(joursDoubles(w), []); assert.deepEqual(tracesEnPlus(w), []); }
});
test('les deux traces partent hors ligne, et l’échange marche après un partage allégé', () => { assert.equal(tracesEnPlus(t).length, D.length); const l = copie({ ...t, duo: allegerDuo(t.duo) }); assert.deepEqual(joursDoubles(l), D); assert.ok(basculer(l, D[0], c)); assert.ok(JSON.stringify(l.duo).length <= JSON.stringify(t.duo).length); });
test('le choix de chacun se relit, même abîmé', () => { assert.equal(lireChoix('ts-'), 'ts-'); for (const x of [null, 4, {}, 'txs', 't'.repeat(200), '<b>']) assert.ok(!lireChoix(x) || /^[ts-]+$/.test(lireChoix(x))); const g = [{ prenom: 'A', chemins: 'ts-' }, { prenom: 'B', chemins: 'ss-' }, { prenom: 'C' }]; assert.deepEqual(quiPrend(g, 0, 't').map(x => x.prenom), ['A']); assert.deepEqual(quiPrend(g, 1, 's').map(x => x.prenom), ['A', 'B']); });
test('plus lent, plus long ; et la tranquille est conseillée quand la sportive dépasse la journée', () => { const e = t.etapes[D[0]]; assert.ok(heuresPour(e, c, c.rythme - 1) > heuresPour(e, c, c.rythme)); assert.equal(conseil(t, D[0], c, 1.5), 't'); });
