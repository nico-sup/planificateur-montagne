// Le défi « une activité par jour » : jours, série avec repos, types, timbres, ce qui voyage.
import test from 'node:test'; import assert from 'node:assert/strict';
import { annee, bilan, compte, ecrireTypes, exploitsDefi, lirePublic, semaine, series } from '../src/defi.js';
import { seance, terminer } from '../src/activite.js';
import { unirReglages } from '../src/sauvegarde.js';
const a = (jour, type, min, km = 0) => ({ x: { ...seance(type, +new Date(`${jour}T10:00:00`), min * 60), km, salle: !km } });
test('dix minutes ou un kilomètre suffisent', () => { assert.ok(compte({ duree: 600, km: 0 })); assert.ok(compte({ duree: 300, km: 1 })); assert.ok(!compte({ duree: 599, km: .9 })); });
test('un repos par semaine ne casse pas la série, deux de suite si', () => {
  assert.deepEqual(series('1110111', 6), { serie: 6, record: 6 }); assert.deepEqual(series('1110011', 6), { serie: 2, record: 3 }); assert.deepEqual(series('1101011', 6), { serie: 2, record: 3 });
  assert.equal(series('1110', 3).serie, 3, 'aujourd’hui pas encore fait n’est pas un jour manqué'); assert.deepEqual(series('0000', 3), { serie: 0, record: 0 });
});
test('l’année : un jour compte une fois, chaque activité compte pour son type', () => {
  const l = [a('2027-01-01', 'escalade', 90), a('2027-01-01', 'renfo', 15), a('2027-01-02', 'trail', 30, 5), a('2027-01-03', 'yoga', 5), a('2026-12-31', 'rando', 60, 4)], r = annee(l, 2027, '2027-01-03');
  assert.equal(r.n, 2); assert.equal(r.total, 3); assert.equal(r.serie, 2); assert.equal(r.fait, false); assert.equal(r.jours.length, 365); assert.deepEqual(r.types, { escalade: 1, renfo: 1, trail: 1 }); assert.equal(annee([], 2028, '2028-03-01').jours.length, 366); assert.equal(semaine(r).filter(x => x.fait).length, 2);
  const p = lirePublic({ an: r.an, jours: r.jours, types: ecrireTypes(r.types), total: r.total }); { const { suite, ...sans } = r; assert.equal(suite.length, 3); assert.deepEqual(bilan(p, '2027-01-03'), sans); }
});
test('ce qui arrive bancal est ignoré', () => { assert.equal(lirePublic({ an: 2027, jours: '101', types: '', total: 1 }), null); assert.equal(lirePublic(null), null); assert.deepEqual(lirePublic({ an: 2027, jours: '0'.repeat(365), types: '<b>:3,yoga:2', total: 2 }).types, { yoga: 2 }); });
test('les timbres de distance : une seule sortie, à pied, jamais la somme', () => {
  const fin = l => exploitsDefi(l).at(-1); assert.equal(fin([a('2027-01-01', 'trail', 30, 4), a('2027-01-02', 'rando', 30, 4)]).uneFois, 4); assert.equal(fin([a('2027-01-01', 'trail', 30, 4.96)]).uneFois, 5); assert.equal(fin([a('2027-01-01', 'skifond', 60, 12)]).uneFois, 0);
  assert.equal(fin([a('2026-12-31', 'yoga', 20), a('2027-01-01', 'yoga', 20)]).parAn, 1, 'les jours se comptent par année');
});
test('une séance sans GPS garde son temps, et la durée corrigée', () => { const d = Date.now() - 36e5, s = { ...seance('muscu', d, 0) }; assert.equal(terminer(s, Date.now(), 1500).duree, 1500); assert.equal(terminer(s, Date.now(), 1500).km, 0); });
test('la sauvegarde réunit les timbres du défi', () => { const r = unirReglages({ defi: JSON.stringify({ montre: false, dates: { an7: '2027-01-07' } }) }, { defi: JSON.stringify({ montre: true, dates: { d5: '2026-05-01' } }) }, false); assert.deepEqual(JSON.parse(r.defi), { montre: false, dates: { an7: '2027-01-07', d5: '2026-05-01' } }); });
import { avecDefi, butConseille, choixPropre, mesure, nomDefi, phraseDefi, proposer, regler, unite } from '../src/choix-defi.js'; import { traducteur } from '../src/traduire.js'; import fs from 'node:fs';
const jan = annee([a('2027-01-01', 'escalade', 60), a('2027-01-01', 'rando', 60, 3)], 2027, '2027-01-01');
test('un défi de la 2.2, sans choix, reste une activité par jour', () => { const r = avecDefi(jan, { depuis: '2027-01-01', montre: true }); assert.deepEqual([r.choix, r.but, r.v], ['jour', 365, 1]); });
test('chaque défi compte dans son unité, et se réduit en cours d’année', () => {
  assert.deepEqual(['jour', 'rythme:3', 'dehors', 'varie', 'sport:escalade', 'sport:yoga'].map(c => mesure(jan, c)), [1, 1, 1, 2, 1, 0]); const juillet = annee([], 2027, '2027-07-02');
  assert.equal(butConseille(jan, 'sport:yoga', 'rare'), 12); assert.equal(butConseille(juillet, 'sport:yoga', 'rare'), 6); assert.ok(butConseille(juillet, 'rythme:3') < 80); assert.equal(butConseille(jan, 'varie'), 6);
  assert.deepEqual(regler(jan, 'rythme:6', 312, 1), { c: 'rythme:6', but: butConseille(jan, 'rythme:6') }); assert.equal(regler(jan, 'sport:yoga', 12, 1).but, 15); assert.equal(regler(jan, 'sport:yoga', 5, -1).but, 5); assert.equal(regler(jan, 'jour', 365, -1).but, 365);
  assert.equal(avecDefi(annee([], 2028, '2028-01-01'), { choix: 'sport:yoga', but: 7, an: 2027, sport: 'hebdo' }).but, 25, 'nouvelle année, objectif entier');
});
test('pas de défi propre aux sports où il faut savoir renoncer', () => { for (const k of ['ferrata', 'alpi', 'skirando']) { assert.equal(choixPropre(`sport:${k}`), 'jour'); const p = proposer({ activites: [k] }, 'souvent'); assert.ok(![...p.pourToi, ...p.autres].includes(`sport:${k}`)); assert.ok(p.pourToi.includes('dehors')); } });
test('les propositions viennent des goûts, et rien n’est perdu ni doublé', () => { const p = proposer({ activites: ['rando', 'yoga', 'escalade'], gouts: ['lacs', 'decouvrir'] }, 'rare', { yoga: 3 }); assert.deepEqual(p.pourToi, ['rythme:1', 'sport:yoga', 'sport:rando', 'dehors']); assert.deepEqual(p.autres, ['jour', 'varie', 'sport:escalade']); assert.deepEqual(proposer().pourToi, []); assert.ok(proposer().autres.includes('jour')); });
test('les mots des défis ont leur anglais', () => { const t = traducteur(JSON.parse(fs.readFileSync(new URL('../src/anglais.json', import.meta.url), 'utf8'))); assert.equal(t(`12 ${unite('dehors', 12)} sur 52`), '12 outings outdoors out of 52'); assert.equal(t(`${unite('jour', 2)} sur 365`), 'active days out of 365'); assert.equal(t(nomDefi('rythme:3')), '3 days a week'); assert.equal(t(nomDefi('sport:yoga')), 'Yoga, stretching'); assert.equal(t(phraseDefi(avecDefi(jan, { choix: 'rythme:3', but: 156, an: 2027 }))), '2 more days this week, whenever you like.'); assert.equal(t('54 séances d’ici fin décembre'), '54 sessions by the end of December'); });
import { datesCorrigees } from '../src/defi.js'; import { CARTES } from '../src/collection.js'; import { corrigerType, TYPES } from '../src/libre.js'; import { retrouvee } from '../src/activite.js';
test('changer le type : rien de mesuré ne bouge, le nom suit, les timbres aussi', () => {
  const s = { id: 1, nom: 'Ski de fond', ...a('2027-01-01', 'skifond', 120, 12) }, autre = { id: 2, nom: 'Yoga', ...a('2027-01-02', 'yoga', 30) }, n = corrigerType(s, 'skirando'), { type, ...x } = s.x, { type: t2, ...y } = n.x; assert.deepEqual([t2, n.nom], ['skirando', 'Ski de rando']); assert.deepEqual(x, y); assert.equal(corrigerType({ ...s, nom: 'Mon tour' }, 'skirando').nom, 'Mon tour');
  const P = CARTES.filter(q => q.serie === 'premieres'), c = (d, av, ap) => datesCorrigees(P, d, av, ap); assert.deepEqual(c({ skifond: '2027-01-01', an7: '2027-01-07' }, [s, autre], [n, autre]), { an7: '2027-01-07' });
  assert.deepEqual(c({ skifond: '2026-12-01' }, [s], [n]), { skifond: '2026-12-01' }, 'gagné par une activité supprimée depuis'); const plusTard = { id: 3, nom: 'Ski de fond', ...a('2027-02-01', 'skifond', 60, 8) }; assert.deepEqual(c({ skifond: '2027-01-01' }, [s, plusTard], [n, plusTard]), { skifond: '2027-02-01' });
  const r = annee([n], 2027, '2027-01-02'); assert.deepEqual(r.types, { skirando: 1 }); assert.equal(mesure(r, 'dehors'), 1);
});
test('ski de rando et raquettes se lancent sans itinéraire', () => { assert.ok(TYPES.skirando && TYPES.raquettes); assert.equal(retrouvee('1700000000000\nskirando\n\n\n', TYPES).type, 'skirando'); });
import { ecrirePerso, lirePerso } from '../src/defi-perso.js';
test('un défi créé : il compte ce qu’on a choisi, sur la période choisie', () => {
  const b = (jour, type, min, km, dplus) => ({ x: { ...a(jour, type, min, km).x, dplus } }), l = [b('2027-01-30', 'trail', 60, 10.04, 200), b('2027-02-02', 'trail', 30, 5, 100), b('2027-02-03', 'rando', 90, 6, 400), b('2027-02-08', 'skirando', 120, 8, 900)], r = annee(l, 2027, '2027-02-09'), v = c => avecDefi(r, { choix: c, but: 50, an: 2027 }).v;
  assert.equal(v('perso:km:an:trail'), 15); assert.equal(v('perso:km:mois:trail'), 5); assert.equal(v('perso:km:mois:rando+trail'), 11); assert.equal(v('perso:m:an:skirando'), 900); assert.equal(v('perso:h:an:tout'), 5); assert.equal(v('perso:fois:sem:tout'), 1);
  for (const faux of ['perso:km:mois:yoga', 'perso:km:sem:alpi', 'perso:km:mois:trail+rando', 'perso:vitesse:an:tout', 'perso:km:mois:trail+trail', 'perso:km:mois:']) assert.equal(choixPropre(faux), 'jour', faux);
  assert.equal(ecrirePerso({ u: 'm', d: 'sem', l: ['yoga'] }), 'perso:fois:sem:yoga'); assert.equal(ecrirePerso({ u: 'm', d: 'sem', l: ['trail', 'alpi'] }), 'perso:m:an:trail+alpi'); assert.deepEqual(lirePerso('perso:h:sem:tout'), { u: 'h', d: 'sem', l: [] });
});
test('le défi créé par un ami repart de zéro à la nouvelle période', () => { const r = avecDefi(annee([a('2027-02-02', 'trail', 30, 5)], 2027, '2027-02-03'), { choix: 'perso:km:sem:trail', but: 20, an: 2027 }), x = lirePublic({ ...r, types: ecrireTypes(r.types) }), vu = j => avecDefi(bilan(x, j), x); assert.equal(vu('2027-02-05').v, 5); assert.equal(vu('2027-02-08').v, 0); assert.equal(vu('2027-02-08').but, 20); });
test('défi commun : chacun ajoute sa part, une période finie repart de zéro', async () => {
  const { bilanCommun, maPart } = await import('../src/communs.js'), { annee } = await import('../src/defi.js'), t = d => new Date(`${d}T09:00:00`).getTime(), x = (d, km) => ({ x: { debut: t(d), duree: 3600, km, dplus: 100, type: 'trail' } });
  const r = annee([x('2027-02-02', 10), x('2027-01-20', 50)], 2027, '2027-02-03'), c = { id: 'i', choix: 'perso:km:mois:trail', but: 100, membres: [{ b: 'moi', de: 'a', an: 2027, debut: 0, v: 999 }, { b: 'z', de: 'b', an: 2027, debut: 31, v: 20.5 }, { b: 'y', de: 'c', an: 2027, debut: 0, v: 80 }] };
  assert.deepEqual(maPart(r, c.choix), { an: 2027, debut: 31, v: 10 }); const b = bilanCommun(c, r, 'moi'); assert.equal(b.v, 30.5); assert.deepEqual(b.membres.map(m => m.v), [20.5, 10, 0]);
});
