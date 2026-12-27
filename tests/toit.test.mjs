import test from 'node:test'; import assert from 'node:assert/strict';
import { abrite, avisNuit, couchage, enRuine, etatOsm, ouvertLe, places, precision, signalement } from '../src/toit.js'; import { fusionner, lireOverpass, lireRefugesInfo } from '../src/services.js'; import { enchainements, nettoyer, nuitsPossibles } from '../src/planner.js'; import { refugesAutour } from '../src/spots.js';
const ri = (nom, o = {}, type = 7) => ({ geometry: { coordinates: o.coord || [9.05, 42.3] }, properties: { id: 1, nom, type: { id: type, valeur: 'x' }, coord: { alt: 1600 }, places: { valeur: o.places ?? '' }, etat: { valeur: o.etat ?? '', id: o.id || 'ouverture' }, info_comp: { manque_un_mur: { valeur: o.mur || 'Non' } }, date: { derniere_modif: '2019-05-01' }, lien: 'https://www.refuges.info/point/1/' } });
const lire = (...a) => lireRefugesInfo({ features: [ri(...a)] })[0], L = (type, nom, o = {}) => ({ id: nom, type, nom, coord: [7, 45], alt: 2000, ...o });
test('ruine : reconnue par son nom, sans confondre avec un lieu-dit', () => {
  for (const n of ['Bergerie ruinée de Ceppu', 'Ruines du refuge', 'Baita diroccata', 'Refuge détruit', 'Cabane effondrée', 'Rudere Alpe Nera']) assert.ok(enRuine({ nom: n }), n);
  for (const n of ['Refuge du Requin', 'Cabane de la Ruinette', 'Refuge Bruino', 'Cabane de Rubren', 'Bergerie de Lenze']) assert.ok(!enRuine({ nom: n }), n);
});
test('refuges.info : zéro place, mur manquant, clé, fermé et détruit sont lus', () => {
  assert.equal(couchage(lire('Abri', { places: 0 })), false); assert.equal(abrite(lire('Abri', { places: 0 })), true); assert.equal(abrite(lire('Abri', { places: 6, mur: 'Oui' })), false);
  assert.equal(lire('Cabane', { places: 6, id: 'cle_a_recuperer', etat: 'Clés à récupérer' }).cle, true); assert.equal(couchage(lire('Cabane', { places: 6, etat: null, id: 'fermeture' })), false); assert.equal(couchage(lire('Cabane', { places: 6, etat: 'Détruite', id: 'detruit' })), false);
  assert.equal(lire('Refuge gardé', { places: 0 }, 10).places, null); assert.equal(couchage(lire('Refuge gardé', {}, 10), 6), true);
});
test('OpenStreetMap : ruine, privé et appentis ouvert sont écartés', () => {
  const [a, b, c, d] = lireOverpass({ elements: [{ building: 'ruins' }, { access: 'private' }, { shelter_type: 'lean_to', tourism: undefined }, {}].map((x, i) => ({ type: 'node', id: i, lon: 7, lat: 45, tags: { tourism: 'wilderness_hut', name: `C${i}`, ...x } })) }).lieux;
  assert.deepEqual([a, b, c, d].map(x => abrite(x)), [false, false, false, true]); assert.deepEqual(etatOsm({ access: 'yes' }), {});
});
test('deux sources en désaccord : la capacité la plus basse et l’état connu gagnent', () => {
  const [m] = fusionner([L('cabane', 'Chalances', { places: 8, confort: {} })], [{ ...lire('Chalances', { places: 6, mur: 'Oui', coord: [7, 45] }), coord: [7, 45] }], [7, 45]); assert.equal(m.places, 6); assert.equal(m.mur, true);
  const [r] = fusionner([L('refuge', 'Gardé', { places: 60, confort: {} })], [{ ...lire('Gardé', { places: 40 }, 10), coord: [7, 45] }], [7, 45]); assert.equal(r.places, 60);
});
test('un groupe de six ne dort pas dans une cabane de deux places', () => {
  const z = { lieux: [L('cabane', 'Rubren', { places: 2 }), L('cabane', 'Razis', { places: 10 }), L('cabane', 'Inconnue'), L('refuge', 'Petit', { places: 4 }), L('refuge', 'Grand', { places: 40 }), L('cabane', 'Bergerie ruinée', { places: 10 })] };
  assert.deepEqual(nuitsPossibles(z, 'mixte', 4, false, 6).map(l => l.nom), ['Razis', 'Inconnue', 'Grand']); assert.deepEqual(nuitsPossibles(z, 'mixte', 4, false, 2).map(l => l.nom), ['Rubren', 'Razis', 'Inconnue', 'Petit', 'Grand']); assert.deepEqual(nuitsPossibles(z, 'refuge', 4, true, 6).map(l => l.nom), ['Grand']);
  assert.throws(() => enchainements({ lieux: [{ id: 'A1', type: 'parking', nom: 'P', coord: [7.02, 45], alt: 1500 }, ...z.lieux] }, nettoyer({ jours: 5, mode: 'mixte', personnes: 6 })), /3 abris écartés : fermé, en ruine, ouvert au vent, ou trop petit pour 6 personnes/);
});
test('cabane peut-être fermée : pas choisie pour dormir, gardée comme repli', () => { const l = L('cabane', 'Berger', { places: 8, doute: true }); assert.deepEqual(nuitsPossibles({ lieux: [l] }, 'mixte', 4), []); assert.equal(abrite(l), true); });
test('replis proches : jamais une ruine, un abri fermé ou sans mur', () => {
  const t = { etapes: [{ coords: [[7, 45, 2000], [7.01, 45, 2000]], points: [] }] }, l = [L('cabane', 'Ouverte'), L('cabane', 'Ruines du haut'), L('refuge', 'Fermé', { etat: 'Fermé' }), L('cabane', 'Trois murs', { mur: true })]; assert.deepEqual(refugesAutour(t, l).map(x => x.nom), ['Ouverte']);
});
test('avant de compter sur une cabane, la fiche dit ce qu’il faut savoir', () => {
  const a = avisNuit(L('cabane', 'X', { places: 8, cle: true, confort: { maj: 2019 } }), 6, 2026).join(' '); assert.match(a, /Clé à récupérer/); assert.match(a, /ses 8 places peuvent être prises\. Prends de quoi dormir dehors/); assert.match(a, /Dernières nouvelles en 2019/);
  assert.match(avisNuit(L('cabane', 'Y'), 6, 2026).join(' '), /capacité inconnue/); assert.deepEqual(avisNuit(L('refuge', 'Z', { places: 40 }), 6, 2026), []); assert.equal(places({ places: 2 }, 6), '2 places, vous êtes 6'); assert.equal(places({ places: 0 }, 6), 'aucune place prévue pour dormir');
});
test('un bivouac et la casemate voisine du même nom restent deux lieux', () => {
  const osm = [L('cabane', 'Bivacco Carmagnola', { places: null, confort: {}, coord: [6.94351, 44.54864] })], r = (nom, x, places) => ({ ...lire(nom, { places }), coord: [x, 44.5486] });
  for (const l of [[r('Casemate Carmagnola', 6.9436, 0), r('Bivouac Carmagnola', 6.9442, 10)], [r('Bivouac Carmagnola', 6.9442, 10), r('Casemate Carmagnola', 6.9436, 0)]]) { const f = fusionner(osm, l, [6.94, 44.54]), v = n => f.find(x => x.nom === n); assert.equal(f.length, 2); assert.equal(v('Bivacco Carmagnola').places, 10); assert.equal(v('Casemate Carmagnola').places, 0); }
  assert.equal(fusionner(osm, [r('Abri militaire', 6.9436, 4)], [6.94, 44.54]).length, 1);
});
test('dates d’ouverture d’OpenStreetMap : ouvert, fermé, ou on ne sait pas', () => {
  for (const [h, d, r] of [['Jun-Sep', '2027-07-20', true], ['Jun-Sep 00:00-24:00', '2027-09-30', true], ['Jun 15-Sep 30', '2027-10-02', false], ['2026 Aug 17-2029 Jun 01 off', '2027-07-20', false], ['2026 Aug 17-2029 Jun 01 off', '2029-07-20', null], ['Apr28-Nov29', '2027-12-02', false], ['Oct-Jun', '2027-07-20', false], ['Oct-Jun', '2027-01-20', true], ['Jun-Sep; Mar-Apr', '2027-04-30', true], ['May 23-Oct 11: Mo-Su 06:00-24:00', '2027-10-20', false], ['Jun 15-Oct,Dec-easter', '2027-07-20', null], ['Mo-Su 08:00-22:00', '2027-07-20', null], ['24/7', '', true], ['closed', '', false], ['', '2027-07-20', null], ['Jun-Sep', '', null]]) assert.equal(ouvertLe(h, d), r, `${h} le ${d}`);
});
test('remarques des randonneurs : une fermeture est citée, une porte qui ferme mal ne l’est pas', () => {
  const s = (valeur, an = '2024-11-10') => signalement({ remarque: { valeur }, date: { derniere_modif: an } });
  assert.deepEqual(s('Belle vue. Nota : Trouvé fermé par des randonneurs fin octobre 2024.'), { signale: 'Nota : Trouvé fermé par des randonneurs fin octobre 2024.', signaleAn: 2024, doute: true });
  assert.equal(s('Bâtiment pastoral, réservé au berger de début juin à fin octobre.').doute, true); assert.equal(s('[color=red]*Fermé hors gardiennage*[/color]').signale, 'Fermé hors gardiennage'); assert.equal(s('Fermé hors gardiennage').doute, undefined);
  for (const x of ['La porte ne ferme pas', 'Abri ouvert sans cadenas', 'Porte non verrouillée', "Cette cabane n'est plus occupée par le berger", 'Refuge gardé, eau fermée en hiver', '', 'Ancien refuge fermé en 2013']) assert.deepEqual(s(x), {}, x); assert.deepEqual(signalement({}), {});
  assert.ok(s(`Fermé ${'x '.repeat(300)}`).signale.length <= 190);
});
test('refuge fermé aux dates du séjour : écarté des nuits, et signalé si on y dort quand même', () => {
  const z = { lieux: [L('refuge', 'Été', { ouverture: 'Jun 15-Sep 15' }), L('refuge', 'Local', { ouverture: 'Jun 15-Sep 15', hiver: true }), L('refuge', 'Inconnu')] }, n = d => nuitsPossibles(z, 'refuge', 3, false, 2, d).map(l => l.nom);
  assert.deepEqual(n('2027-07-20'), ['Été', 'Local', 'Inconnu']); assert.deepEqual(n('2027-10-05'), ['Local', 'Inconnu']); assert.deepEqual(n(''), ['Été', 'Local', 'Inconnu']);
  assert.match(avisNuit(z.lieux[1], 2, 2027, '2027-10-05').join(' '), /Fermé à cette date d’après OpenStreetMap \(Jun 15-Sep 15\) : il peut rester un local ouvert/); assert.deepEqual(avisNuit(z.lieux[1], 2, 2027, '2027-07-20'), []);
  assert.match(avisNuit(L('refuge', 'Y', { signale: 'Fermé pour travaux jusqu’à 2029.', signaleAn: 2026 }), 2).join(), /Signalé sur refuges\.info, fiche de 2026 : « Fermé pour travaux jusqu’à 2029\. »/);
  assert.equal(precision({ garde: false, petit: '2 places, vous êtes 6', doute: true }), ' (non gardé, 2 places, vous êtes 6, peut être fermé)'); assert.equal(precision({ garde: true }), '');
});
test('refuge qui n’accueille plus ou qui n’existe plus : jamais proposé', () => {
  const f = (remarque, acces = '') => { const { etat } = { etat: '', ...signalement({ remarque: { valeur: remarque }, acces: { valeur: acces }, date: { derniere_modif: '2025-08-01' } }) }; return etat; };
  assert.equal(f('Beau refuge', 'Le refuge n\'est plus gardé jusqu\'à nouvel ordre. Il n\'y a donc aucun accueil, aucun service de restauration.'), 'Fermé'); assert.equal(f('est détruit et n\'existe plus'), 'Détruit');
  assert.equal(f('La cabane n’est plus gardiennée depuis le 8 août et jusqu’à la fin de la saison 2026'), ''); assert.equal(f('L\'ancien refuge n\'existe plus, le nouveau est ouvert'), ''); assert.equal(f('En dehors de ces périodes le refuge n\'est pas gardé'), '');
});
