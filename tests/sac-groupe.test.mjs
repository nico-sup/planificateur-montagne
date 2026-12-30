import test from 'node:test'; import assert from 'node:assert/strict';
import { ecrirePrises, preparer, ACTIVITES } from '../src/sac.js';
import { aRepondu, CONNUS, ecrirePlus, equilibrer, lireAi, lirePlus, listeCommune, MAX_PLUS, nomPropre, nouveauRepere, poidsDe, proposer, sansPerdus } from '../src/sac-groupe.js';
import { lirePrises } from '../src/sac.js';
const L = [{ id: 'te', nom: 'Tente', g: 2000, n: 2 }, { id: 're', nom: 'Réchaud', g: 480, n: 1 }, { id: 'po', nom: 'Popote', g: 400, n: 1 }, { id: 'ph', nom: 'Pharmacie', g: 450, n: 1 }, { id: 'ca', nom: 'Carte', g: 90, n: 1 }];
const gens = (...x) => x.map(([ai, sac = '', plus = ''], i) => ({ uid: 'abcdef'[i], prenom: 'abcdef'[i], ai, sac, plus })), charge = (g, p) => g.map(x => poidsDe(lirePrises(x.sac), L) + poidsDe(p.parts[x.uid], L));
test('les repères du matériel partagé sont tous connus', () => { const x = { nuits: 3, tente: true, sansGardien: 1, refuge: true, loin: true, personnes: 4, max: 2800, lat: 45 }; for (const k of Object.keys(ACTIVITES)) for (const o of preparer(k, { ...x, hiver: ACTIVITES[k].saison === 'hiver' }).objets.filter(o => o.commun)) assert.ok(CONNUS.includes(o.id), o.id); });
test('répondre « rien » n’est pas ne pas répondre', () => { assert.equal(lireAi(undefined), null); assert.equal(lireAi(''), ''); assert.equal(lireAi('te2<b>'), 'te2'); assert.equal(lireAi('?zq1'), '?zq1'); assert.ok(aRepondu({ ai: '' })); assert.ok(!aRepondu({ ai: null })); assert.ok(!aRepondu({ ai: '?zq1' })); assert.ok(!aRepondu({})); });
test('objets ajoutés : aller et retour, et rien d’étrange accepté', () => {
  const l = [{ id: 'zq', n: 1, g: 350, nom: 'Jeu de cartes' }, { id: 'xa', n: 2, g: 1200, nom: 'Cafetière : 6 tasses' }]; assert.deepEqual(lirePlus(ecrirePlus(l)), l); assert.deepEqual(lirePlus('te1300:Fausse tente;zq0300:Zéro;zq1:Sans poids;zq10:Nul;;abc'), []); assert.deepEqual(lirePlus(null), []); assert.deepEqual(lirePlus({}), []);
  assert.equal(lirePlus('zq1300:Un;zq1300:Deux').length, 1); assert.equal(lirePlus(['aa', 'ab', 'ac', 'ad', 'ae'].map(i => `${i}1100:x`).join(';')).length, MAX_PLUS); assert.equal(nomPropre('  a;b"c\\ <i> \n d  '), 'a b c i d'); assert.ok(nomPropre('x'.repeat(99)).length <= 24);
  for (const h of [0, .5, .9999]) { const id = nouveauRepere(['zz', 'aa'], () => h); assert.match(id, /^[a-z]{2}$/); assert.ok(!CONNUS.includes(id) && !['zz', 'aa'].includes(id)); }
});
test('liste commune : le matériel de l’app, puis les ajouts, sans doublon ; un objet retiré libère la place', () => {
  const g = gens(['', '', 'zq1300:Jeu'], ['', 'zq1xx2te1', 'zq1500:Autre']), l = listeCommune([{ id: 'te', nom: 'Tente', g: 2000, n: 1, commun: true }, { id: 'sac', nom: 'Sac', g: 1, n: 1 }], g); assert.deepEqual(l.map(o => [o.id, o.nom, o.par]), [['te', 'Tente', undefined], ['zq', 'Jeu', 'a']]);
  assert.equal(ecrirePrises(sansPerdus(lirePrises('zq1xx2te1ph1'), l)), 'zq1te1ph1');
});
test('proposition : équilibrée, et seulement avec ce que le groupe a', () => {
  const g = gens(['te2re1po1ph1ca1'], [''], [null]), p = proposer(L, g), c = charge(g, p); assert.equal(p.reste, 6); assert.deepEqual(p.manque, []); assert.equal(c.reduce((a, b) => a + b), 5420); assert.ok(Math.max(...c) - Math.min(...c) < 700, c.join());
  const q = proposer(L, gens(['te1'], ['ph1'])); assert.deepEqual(q.manque.map(o => [o.id, o.n]), [['te', 1], ['re', 1], ['po', 1], ['ca', 1]]); assert.equal(q.reste, 2);
  assert.deepEqual(proposer(L, []).parts, {}); assert.equal(proposer(L, gens([null], [null])).reste, 0);
});
test('proposition : à poids proche, chacun porte ce qu’il a chez lui', () => { const p = proposer(L, gens(['ph1ca1'], ['te2'], ['te1re1po1'])); assert.equal(p.parts.b.te, 1); assert.equal(p.parts.c.te, 1); assert.equal(p.parts.a.ph, 1); });
test('proposition : pris à la main compte, et personne ne dépasse la quantité utile', () => { const g = gens(['te3ph1'], ['', 'ph1'], ['']), p = proposer(L, g), t = Object.values(p.parts).reduce((a, x) => a + (x.te || 0), 0); assert.equal(t, 2); assert.ok(!Object.values(p.parts).some(x => x.ph)); assert.ok(!p.manque.some(o => /te|ph/.test(o.id))); });
test('proposition : quand l’un accepte, la part des autres ne change pas, quel que soit l’ordre', () => {
  let n = 7; const h = k => { n = (n * 16807) % 2147483647; return n % k; };
  for (let essai = 0; essai < 400; essai++) {
    let g = gens(...Array.from({ length: 2 + h(5) }, () => [L.map(o => [o.id, h(3)]).filter(x => x[1]).map(x => x.join('')).join('')])); const debut = proposer(L, g).parts, ordre = g.map(x => x.uid).sort(() => h(3) - 1);
    for (const u of ordre) { assert.deepEqual(proposer(L, [...g].reverse()).parts[u], debut[u]); g = g.map(x => (x.uid === u ? { ...x, sac: ecrirePrises(debut[u]) } : x)); } assert.equal(proposer(L, g).reste, 0);
  }
});
test('tout est pris : un échange n’est proposé que s’il change vraiment les choses', () => { const e = equilibrer(L, gens(['', 'te1re1po1ph1'], ['', 'te1'])); assert.equal(e.de, 'a'); assert.equal(e.a, 'b'); assert.equal(e.o.id, 're'); assert.equal(equilibrer(L, gens(['', 'te1ca1'], ['', 'te1'])), null); assert.equal(equilibrer(L, gens(['', 'te1'])), null); });
