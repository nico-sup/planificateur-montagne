import test from 'node:test'; import assert from 'node:assert/strict';
import { aVerifier, enTente, lireRegles, preparerTentes, regionDe, regleTente, requeteRegles, vitesse } from '../src/tente.js';
import { lireOverpass } from '../src/services.js'; import { nettoyer, nuitsPossibles } from '../src/planner.js'; import { reserver } from '../src/resa.js'; import { avisNuit } from '../src/toit.js';
const parc = (n, x = {}) => ({ n, b: 'national_park', ...x });
test('règle inconnue : toujours à vérifier, jamais supposée permise', () => { for (const pays of [null, '', 'ad', 'ro', 'np', 'es', 'is']) assert.equal(regleTente({ pays }).etat, 'verifier', String(pays)); assert.equal(regleTente({ pays: 'gb', region: 'GB-ENG' }).etat, 'verifier'); });
test('France : commune, cœurs de parc et réserves', () => {
  assert.equal(regleTente({ pays: 'fr' }).etat, 'possible');
  const e = regleTente({ pays: 'fr', parcs: [parc('Parc national des Écrins (cœur)')], route: 8000 }); assert.equal(e.etat, 'possible'); assert.match(e.texte, /19 h.*9 h/);
  assert.equal(regleTente({ pays: 'fr', parcs: [parc('Parc national des Écrins (cœur)')], route: 900 }).etat, 'verifier');
  const v = parc('Parc national de la Vanoise'); assert.equal(regleTente({ pays: 'fr', parcs: [v], date: '2027-07-10' }).etat, 'verifier'); assert.equal(regleTente({ pays: 'fr', parcs: [v], date: '2027-10-10' }).etat, 'interdit');
  assert.equal(regleTente({ pays: 'fr', parcs: [{ n: 'Réserve naturelle X', b: 'protected_area', c: '4' }] }).etat, 'verifier'); assert.equal(regleTente({ pays: 'fr', region: 'FR-20R' }).etat, 'verifier');
  assert.equal(regleTente({ pays: 'fr', parcs: [{ n: 'Parc naturel régional du Queyras', b: 'protected_area', c: '5' }] }).etat, 'possible');
});
test('pays et régions où la tente est interdite', () => { for (const x of [{ pays: 'de' }, { pays: 'si' }, { pays: 'pl' }, { pays: 'it', region: 'IT-23' }, { pays: 'at', region: 'AT-7' }, { pays: 'ch', alt: 2500, parcs: [parc('Parc Naziunal Svizzer')] }]) { const r = regleTente(x); assert.equal(r.etat, 'interdit', JSON.stringify(x)); assert.ok(r.source); } assert.equal(regleTente({ pays: 'ch', alt: 2500 }).etat, 'possible'); assert.equal(regleTente({ pays: 'ch', alt: 1200 }).etat, 'verifier'); });
test('lecture des pays et des parcs, point par point', () => {
  assert.match(requeteRegles([[6.4, 44.9]]), /is_in\(44\.90000,6\.40000\)/);
  const l = lireRegles({ elements: [{ type: 'q', tags: { i: '0' } }, { type: 'z', tags: { n: 'France', p: 'FR' } }, { type: 'z', tags: { n: 'Hautes-Alpes', r: 'FR-05' } }, { type: 'z', tags: { n: 'Parc', b: 'national_park' } }, { type: 'q', tags: { i: '1' } }] }, 2);
  assert.equal(l[0].pays, 'fr'); assert.equal(l[0].parcs.length, 1); assert.equal(l[1], null); assert.equal(regionDe(['IT-TN', 'IT-32']), 'IT-32'); assert.equal(regionDe(['FR-05']), '');
});
const zoneDe = () => ({ lieux: [{ id: 'R1', type: 'refuge', nom: 'Refuge A', coord: [6.4, 44.9], alt: 2300, tel: '01' }, { id: 'K1', type: 'cabane', nom: 'Cabane B', coord: [6.45, 44.9], alt: 2200 }, { id: 'T1', type: 'camping', nom: 'Camping C', coord: [6.5, 44.9] }, { id: 'T2', type: 'camping', nom: 'Vans', coord: [6.6, 44.9], sansTente: true }] });
const lu = pays => async pts => pts.map(() => ({ pays, regions: [], parcs: [] }));
test('sous tente : campings et abords des refuges, sauf là où c’est interdit', async () => {
  const c = nettoyer({ jours: 3, mode: 'tente' }), fr = zoneDe(), de = zoneDe(), rien = zoneDe(); await preparerTentes(fr, c, lu('fr')); await preparerTentes(de, c, lu('de')); await preparerTentes(rien, c, async () => { throw new Error('hors ligne'); });
  assert.deepEqual(nuitsPossibles(fr, 'tente', 3).map(l => l.id).sort(), ['BK1', 'BR1', 'T1']); assert.deepEqual(nuitsPossibles(de, 'tente', 3).map(l => l.id), ['T1']);
  assert.ok(rien.tentes.every(t => t.regle.etat === 'verifier')); assert.ok(!nuitsPossibles(fr, 'refuge', 3).some(l => l.type === 'bivouac')); assert.ok(!nuitsPossibles(fr, 'mixte', 3).some(l => l.id === 'T2' || l.type === 'bivouac'));
});
test('camping sans tente, réservé ou naturiste : repéré sur la carte', () => { const e = (id, tags) => ({ type: 'node', id, lat: 45, lon: 6 + id / 10, tags: { tourism: 'camp_site', name: `C${id}`, ...tags } }); const l = lireOverpass({ elements: [e(1, {}), e(2, { tents: 'no' }), e(3, { group_only: 'yes' }), e(4, { nudism: 'yes' })] }).lieux; assert.deepEqual(l.map(x => !!x.sansTente), [false, true, true, true]); });
test('sac de tente : marche plus lente, rien ne change en refuge', () => { assert.equal(vitesse({ rythme: 4, mode: 'refuge' }), 4); assert.equal(vitesse({ rythme: 4, mode: 'tente' }), 3.6); });
test('nuit sous tente : règle dite, demande d’accord, et anciens campings lisibles', () => {
  const b = { ...enTente({ id: 'R1', type: 'refuge', nom: 'Refuge A', coord: [6, 45], tel: '01 02', mail: 'a@b.fr' }), regle: regleTente({ pays: 'fr' }) }, l = reserver(b, { pays: 'fr', personnes: 2 });
  assert.match(avisNuit(b, 2)[0], /Une nuit/); assert.match(decodeURIComponent(l.find(x => /mail/.test(x.texte)).url), /planter une petite tente près de Refuge A/); assert.ok(l.some(x => x.texte === 'Lire la règle'));
  const vieux = { type: 'camping', nom: 'Camping C', coord: [6, 45] }; assert.equal(aVerifier({ etapes: [{ points: [vieux] }, { points: [vieux] }] }), 0); assert.ok(reserver(vieux, { pays: 'fr' }).length); assert.equal(nettoyer({ mode: 'tente' }).mode, 'tente');
});
