// Comptes et droits, contre l'émulateur Firebase : `npx firebase-tools emulators:start --project demo-altisente`, puis node tests/serveur.mjs
import test, { after } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { enClair, ouvrirServeur } from '../src/serveur.js'; import { nouveauCode, nouvelId } from '../src/groupe.js';
const sejour = JSON.parse(fs.readFileSync(new URL('./app/sejour.json', import.meta.url))), H = '127.0.0.1', serie = Date.now().toString(36), ouverts = [];
const appareil = nom => { const s = ouvrirServeur({ apiKey: 'demo', projectId: 'demo-altisente' }, { essai: H, nom: `${nom}-${Math.random()}` }); ouverts.push(s); return s; };
const personne = async (nom, plus = {}) => { const s = appareil(nom); await s.compte.inscrire(`${nom}-${serie}@exemple.fr`, 'montagne-2027', { prenom: nom, sport: 'souvent', ...plus }); return s; };
const refuse = (p, quoi) => assert.rejects(p, e => { assert.match(e.code || e.message, /permission-denied/, quoi); return true; });
const attendre = (s, id, bon, o) => new Promise((ok, non) => { let f; const m = setTimeout(() => { f?.(); non(new Error('rien reçu')); }, 8000); f = s.groupe.suivre(id, x => { if (bon(x)) { clearTimeout(m); setTimeout(() => f?.()); ok(x); } }, o); });
const pos = (plus = {}) => ({ prenom: 'Léa', p: [7.1, 45.5], alt: 2431.4, precision: 8, quand: Date.now(), proches: true, jour: 0, km: 2.1, hors: false, fil: '45.50000,7.10000,29000000', ...plus });
after(() => Promise.all(ouverts.map(s => s.fermer().catch(() => {}))));
test('compte : inscription, profil privé, mauvais mot de passe', async () => {
  const a = await personne('Nina', { taille: 168, genre: 'femme' }); assert.deepEqual(await a.compte.lireProfil(), { prenom: 'Nina', taille: 168, genre: 'femme', sport: 'souvent', groupes: [] });
  await assert.rejects(a.compte.inscrire(`Nina-${serie}@exemple.fr`, 'montagne-2027', { prenom: 'X' }), e => /existe déjà/.test(enClair(e))); await assert.rejects(appareil('z').compte.connecter(`Nina-${serie}@exemple.fr`, 'faux-mot-de-passe'), e => /incorrect/.test(enClair(e))); await assert.rejects(a.compte.inscrire('autre@exemple.fr', 'court', { prenom: 'X' }), e => /8 caractères/.test(enClair(e))); await appareil('y').compte.oublie('personne@exemple.fr');
});
test('groupe : séjour partagé, membres, positions en direct, et tout ce qui doit être refusé', async () => {
  const [lea, tom, eva] = await Promise.all([personne('Léa'), personne('Tom', { sport: 'rare' }), personne('Eva')]), parent = appareil('parent'), { id, code } = await lea.groupe.creer(sejour, { proches: false });
  assert.deepEqual((await lea.compte.lireProfil()).groupes, [id]);
  // Dehors : ni compte étranger, ni proche tant que le partage est fermé, ni mauvais code.
  await refuse(eva.groupe.lire(id), 'groupe lu sans y être'); await refuse(parent.groupe.lire(id), 'proche avant ouverture'); await refuse(eva.groupe.rejoindre(id, nouveauCode()), 'mauvais code'); await refuse(eva.groupe.sejour(id), 'séjour complet'); await refuse(eva.groupe.code(id), 'code'); await refuse(eva.groupe.envoyer(id, pos()), 'position sans être membre');
  const g = await tom.groupe.rejoindre(id, code); assert.equal(g.nom, sejour.props[0].nom); assert.equal(g.jours.length, 3); const recu = await tom.groupe.sejour(id); assert.equal(recu.props[0].etapes.length, 3); assert.deepEqual(recu.props[0].etapes[0].coords, sejour.props[0].etapes[0].coords);
  await tom.groupe.envoyer(id, pos({ prenom: 'Tom', proches: false })); await lea.groupe.envoyer(id, pos()); const vu = await attendre(tom, id, x => x.positions.length === 2 && x.membres.length === 2); assert.equal(vu.positions.find(x => x.prenom === 'Léa').alt, 2431); assert.equal(Math.min(...vu.membres.map(m => m.rythme)), 3.2);
  // Un proche : seulement après ouverture, et seulement ceux qui l'ont accepté.
  await refuse(tom.groupe.ouvrirAuxProches(id, true), 'un membre n’ouvre pas le partage'); await lea.groupe.ouvrirAuxProches(id, true); const p = await attendre(parent, id, x => x.groupe && x.positions.length, { invite: true }); assert.deepEqual(p.positions.map(x => x.prenom), ['Léa']); assert.equal(p.membres.length, 0);
  await refuse(parent.groupe.sejour(id), 'séjour complet pour un proche'); await refuse(parent.groupe.code(id), 'code pour un proche'); assert.match((await attendre(parent, id, x => x.erreur)).erreur, /Accès refusé/, 'un proche ne liste ni les membres ni toutes les positions');
  await refuse(lea.groupe.retirer(nouvelId(), 'x'), 'groupe inconnu'); await refuse(tom.groupe.retirer(id, 'x'), 'un membre n’exclut personne');
  // Coupé : le proche ne voit plus rien, tout de suite.
  await lea.groupe.ouvrirAuxProches(id, false); await refuse(parent.groupe.lire(id), 'proche après fermeture');
  // Retiré : plus d'accès, et l'ancien code ne rouvre pas la porte.
  const uidTom = vu.membres.find(m => m.prenom === 'Tom').uid; await lea.groupe.retirer(id, uidTom); await refuse(tom.groupe.lire(id), 'membre retiré'); await refuse(tom.groupe.rejoindre(id, code), 'ancien code'); const fin = await attendre(lea, id, x => x.membres.length === 1 && x.positions.length === 1); assert.equal(fin.positions[0].prenom, 'Léa');
  await lea.groupe.effacer(id); await attendre(lea, id, x => x.enLigne && x.groupe && !x.positions.length);
  await refuse(eva.groupe.terminer(id), 'terminer le groupe d’un autre'); await lea.groupe.terminer(id); await refuse(lea.groupe.lire(id), 'groupe terminé'); assert.deepEqual((await lea.compte.lireProfil()).groupes, []);
});
test('positions impossibles refusées', async () => { const a = await personne('Zoé'), { id } = await a.groupe.creer(sejour); for (const x of [{ p: [7, 95] }, { p: ['a', 45] }, { fil: 'x'.repeat(3001) }, { prenom: '' }]) await refuse(a.groupe.envoyer(id, pos(x)), JSON.stringify(x).slice(0, 40)); await a.groupe.envoyer(id, pos()); });
test('effacer son compte : groupes, positions et profil partent avec', async () => { const [a, b] = await Promise.all([personne('Ana'), personne('Bob')]), x = await a.groupe.creer(sejour), y = await b.groupe.creer(sejour); await a.groupe.rejoindre(y.id, y.code); await a.groupe.envoyer(y.id, pos({ prenom: 'Ana' })); await assert.rejects(a.compte.supprimer('mauvais-mot'), e => /incorrect/.test(enClair(e))); assert.ok(await a.groupe.lire(x.id)); await a.compte.supprimer('montagne-2027'); await attendre(b, y.id, v => v.enLigne && v.membres.length === 1 && !v.positions.length); await assert.rejects(appareil('w').compte.connecter(`Ana-${serie}@exemple.fr`, 'montagne-2027'), e => /incorrect/.test(enClair(e))); await refuse(b.groupe.lire(x.id), 'groupe d’Ana disparu'); });
