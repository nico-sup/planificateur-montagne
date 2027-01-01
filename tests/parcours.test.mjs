import test from 'node:test'; import assert from 'node:assert/strict';
import { distance } from '../src/geo.js'; import { cacherBouts, DISTANCES, casesDe, casesVues, enParcours, garderPour, jalons, lireParcours, longueur, souciTexte } from '../src/parcours.js';
const ligne = (n, x = 6.9, y = 45.9) => Array.from({ length: n }, (_, i) => [x + i * .002, y + Math.sin(i / 4) * .002]), M = [6.9, 45.9], boucle = [...ligne(40), ...ligne(40).map(([x, y]) => [x, y + .02]).reverse(), M], avis = { note: 4, tags: ['calme', 'inconnu'], texte: ' Belle crête ' };
test('le départ et l’arrivée ne partent jamais, même au milieu d’un aller-retour', () => {
  for (const m of DISTANCES.slice(1)) for (let k = 0; k < 60; k++) {
    const r = [], l = cacherBouts([[...boucle, ...boucle.slice(1)]], r, m), loin = l.flat().map(p => distance(p, M)); assert.ok(l.length && Math.min(...loin) > m * .45 && Math.min(...loin) < m * 1.6, `${m} m`);
    assert.equal(r.length, 1, 'un seul rond pour une boucle'); cacherBouts([boucle], r, m); assert.equal(r.length, 1, 'le même rond la fois suivante'); cacherBouts([boucle], r, m === 100 ? 200 : 100); assert.equal(r.length, 2, 'un autre rond pour une autre distance');
  }
  const r = []; assert.deepEqual(cacherBouts([boucle], r, 0), [boucle]); assert.equal(r.length, 0);
});
test('ce qui part et ce qui revient', () => {
  const { parcours: p } = enParcours({ nom: 'Crête', activite: 'trail', jours: 1, dplus: 734, lignes: [boucle], date: '2026-12-30' }, avis, []); assert.equal(p.cache, 200); assert.deepEqual(Object.keys(p).sort(), ['activite', 'cache', 'cases', 'dplus', 'jours', 'km', 'nom', 'tags', 'texte', 'trace']); assert.equal(p.dplus, 730); assert.deepEqual(p.tags, ['calme']); assert.equal(p.km, Math.round(longueur([boucle])), 'la distance de la sortie entière');
  const x = lireParcours('a', { ...p, pseudo: 'lea', total: 9, nb: 2 }); assert.equal(x.moyenne, 4.5); assert.equal(garderPour([x], { tag: 'calme', activite: 'trail' }).length, 1); assert.equal(garderPour([x], { tag: 'soleil' }).length, 0); const j = jalons(x.lignes); assert.ok(j.length > 5 && j.length <= 30);
  for (const m of [{ total: 11 }, { trace: '~~' }, { activite: 'moto' }, { km: 'x' }]) assert.equal(lireParcours('a', { ...p, pseudo: 'lea', total: 9, nb: 2, ...m }), null, JSON.stringify(m));
  assert.match(enParcours({ nom: 'x', lignes: [boucle] }, { note: 0 }, []).souci, /étoiles/); assert.match(enParcours({ nom: 'x', lignes: [ligne(5)] }, avis, []).souci, /trop peu/);
});
test('ni numéro, ni adresse, ni lien', () => { for (const t of ['appelle le 06 12 34 56 78', '+33612345678', 'a.b@exemple.fr', 'va sur www.x.fr', 'monsite.com']) assert.ok(souciTexte(t), t); for (const t of ['1200 m de montée, col à 2 504 m', 'J1 puis J2. Très beau', 'GR 5 et GR 54']) assert.equal(souciTexte(t), null, t); });
test('un parcours est trouvé par le carré que la carte montre', () => { const c = casesDe([6.9, 45.9]); assert.ok(casesVues([6.8, 45.8, 7.1, 46.1]).includes(c[0])); assert.ok(casesVues([-5, 41, 10, 51]).includes(c[1])); assert.equal(casesVues([-180, -80, 180, 80]), null); });

test('circuits connus : tronçons dans tous les sens remis bout à bout, et un nom qui n’est pas un numéro', async () => {
  const { effort, enchainer, nomCircuit } = await import('../src/parcours.js'), P = i => [6 + i * .001, 45];
  assert.deepEqual(enchainer([[P(2), P(1), P(0)], [P(4), P(3), P(2)], [P(4), P(5)]]).map(p => Math.round((p[0] - 6) * 1000)), [0, 1, 2, 2, 3, 4, 4, 5]); assert.equal(enchainer([[P(0), P(1)], [P(90), P(91)]]).length, 2);
  assert.equal(nomCircuit({ nom: 'Tour des Lacs' }).nom, 'Tour des Lacs'); assert.equal(nomCircuit({ nom: '12', de: 'Huez', vers: 'Oz' }).nom, 'Huez → Oz'); assert.deepEqual(nomCircuit({ nom: '12' }), { nom: 'Sentier balisé n° 12', propre: false });
  assert.deepEqual([effort(6, 300), effort(26, 1450, 3), effort(20, 1500)], ['Facile', 'Modéré', 'Très soutenu']);
});

test('la carte suit la saison, et chaque tracé connu a son activité', async () => {
  const { deSaison, saisonDe, typeCircuit } = await import('../src/parcours.js'), d = (m, j) => saisonDe(new Date(2027, m - 1, j));
  assert.deepEqual([d(1, 1), d(4, 15), d(4, 16), d(8, 1), d(11, 30), d(12, 1)], ['hiver', 'hiver', 'ete', 'ete', 'ete', 'hiver']);
  const fond = { genre: 'skifond' }, course = { genre: '', course: true }, rando = { genre: '', course: false }; assert.equal(typeCircuit(course), 'trail');
  assert.ok(deSaison(fond, 'hiver') && !deSaison(fond, 'ete') && !deSaison(fond, 'hiver', 'skirando') && deSaison(course, 'ete', 'trail') && !deSaison(course, 'ete', 'rando') && deSaison(rando, 'ete', 'balade') && !deSaison(rando, 'hiver'));
});

test('le parking proposé est proche du départ, ou de toute la boucle', async () => {
  const { parkingDe } = await import('../src/parcours.js'), l = [[[6, 45], [6.02, 45]]], A = [6.002, 45, 'Haut'], B = [6.019, 45.001], loin = [6.1, 45];
  assert.deepEqual(parkingDe([loin, B, A], l, false), { coord: [6.002, 45], nom: 'Haut', m: 150 }); assert.deepEqual(parkingDe([loin, B], l, true), { coord: [6.019, 45.001], nom: '', m: 100 }); assert.equal(parkingDe([loin], l, true), null); assert.equal(parkingDe([], l, true), null);
});

test('un tracé repris se suit exactement, sauf par-dessus un trou', async () => {
  const { aRefaire, memeChemin } = await import('../src/parcours.js'), { decoder } = await import('../src/groupe.js'), { parcours: p } = enParcours({ nom: 'x', lignes: [boucle] }, { ...avis, distance: 0 }, []), l = lireParcours('a', { ...p, pseudo: 'lea', total: 4, nb: 1 }); assert.equal(l.cache, 0); assert.ok(distance(l.lignes[0][0], M) < 2, 'tracé complet');
  const { points, exact } = aRefaire(l.lignes), m = points.slice(1).map((q, i) => decoder(exact[`${points[i].coord}|${q.coord}`])); assert.deepEqual(m.flatMap((x, i) => (i ? x.slice(1) : x)), l.lignes[0]); assert.ok(memeChemin(m[0], m[0])); assert.ok(!memeChemin(m[0], m[0].map(([x, y]) => [x, y + .001])));
  const troue = aRefaire([ligne(20), ligne(20, 7.0)]); assert.ok(Object.keys(troue.exact).length < troue.points.length - 1);
  assert.equal(lireParcours('a', { ...p, cache: undefined, pseudo: 'lea', total: 4, nb: 1 }).cache, null);
});
test('les itinéraires des utilisateurs suivent la saison de leur activité', async () => { const { PARTAGEES, saisonDuType } = await import('../src/parcours.js'); assert.deepEqual(PARTAGEES.filter(t => saisonDuType(t) === 'hiver').sort(), ['raquettes', 'skifond', 'skirando']); });
test('un circuit en morceaux : tout relié quand c’est sûr, sinon ce qui manque est dit', async () => {
  const { raccorder } = await import('../src/raccord.js'), { memeChemin } = await import('../src/parcours.js'), P = (x, y) => [6 + x * .001, 45 + y * .001], m = l => l.reduce((s, x) => s + longueur([x]) * 1000, 0);
  const haut = [P(0, 0), P(0, 10), P(10, 10)], bas = [P(10, 10), P(10, 0), P(0, 0)], queue = [P(5, -3), P(5, 0)], r = raccorder([bas, queue, haut]); // la queue touche le milieu d'un morceau
  assert.equal(r.lignes.length, 1); assert.equal(r.manque, 0); assert.ok(Math.abs(r.refait - m([queue])) < 15, `${r.refait}`); assert.ok(Math.abs(m(r.lignes) - m([haut, bas]) - 2 * m([queue])) < 30); assert.ok(distance(r.lignes[0][0], queue[0]) < 1 && distance(r.lignes[0].at(-1), queue[0]) < 1, 'part du parking et y revient');
  const loin = [P(30, 0), P(30, 8)], t = raccorder([haut, bas, loin]); assert.ok(Math.abs(t.manque - m([loin])) < 2); assert.ok(Math.abs(m(t.lignes) - m([haut, bas])) < 2);
  assert.deepEqual(raccorder([haut]), { lignes: [haut], manque: 0, refait: 0 }); const droit = [P(0, 0), P(4, 0)], detour = [P(0, 0), P(1, .8), P(3, .8), P(4, 0)]; assert.ok(memeChemin(detour, droit, true)); assert.ok(!memeChemin(detour, droit));
});
