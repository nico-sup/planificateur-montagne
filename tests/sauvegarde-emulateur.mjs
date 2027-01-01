// Sauvegarde et droits, contre l'émulateur Firebase (voir tests/serveur.mjs) : node tests/sauvegarde-emulateur.mjs
import test, { after } from 'node:test'; import assert from 'node:assert/strict';
import { ouvrirServeur } from '../src/serveur.js'; import { trousseau } from '../src/coffre.js';
const H = '127.0.0.1', serie = Date.now().toString(36), ouverts = [], config = { apiKey: 'demo', projectId: 'demo-altisente' };
const appareil = () => { const s = ouvrirServeur(config, { essai: H, nom: `s-${Math.random()}`, cles: trousseau(null) }); ouverts.push(s); return s; };
const personne = async nom => { const s = appareil(); await s.compte.inscrire(`${nom}-${serie}@exemple.fr`, 'marmotte-agile-47', { prenom: nom }); return [s, (await s.compte.qui()).uid]; };
const refuse = (p, quoi) => assert.rejects(p, e => { assert.equal(e.code, 'permission-denied', quoi); return true; });
const brut = async chemin => (await fetch(`http://${H}:8085/v1/projects/demo-altisente/databases/(default)/documents/${chemin}`, { headers: { authorization: 'Bearer owner' } })).json();
after(() => Promise.all(ouverts.map(s => s.fermer().catch(() => {}))));
test('aller et retour, gros séjour compris, et personne d’autre', async () => {
  const [a, u] = await personne('Ada'), [b, w] = await personne('Ben'), S = a.sauvegarde; assert.equal(await S.etat(u), null); await refuse(S.envoyer(u, 's1', '{}'), 'rien avant l’accord'); await S.ouvrir(u); assert.equal(await S.etat(u), 'oui');
  const gros = { id: 1, h: Array.from({ length: 260000 }, () => Math.random()) }, n = await S.envoyer(u, 's1', JSON.stringify(gros)); assert.ok(n > 1, `${n} parts`); await S.envoyer(u, 'a2', '{"id":2}'); await S.envoyer(u, 'reglages', '{"corps":"x"}');
  const l = await S.liste(u); assert.deepEqual([...l].sort(), [['a2', 1], ['reglages', 1], ['s1', n]]); assert.deepEqual(await S.lire(u, 's1', n), gros);
  assert.equal(await S.envoyer(u, 's1', '{"id":1}', n), 1); assert.equal((await S.liste(u)).get('s1'), 1, 'les parts en trop sont parties'); await S.retirer(u, 'a2'); assert.ok(!(await S.liste(u)).has('a2'));
  // Un autre compte, par la même porte : on lui prête l'identifiant d'Ada.
  const jeton = async s => { const q = await fetch(`http://${H}:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: (await s.compte.qui()).email, password: 'marmotte-agile-47', returnSecureToken: true }) }); return (await q.json()).idToken; }, t = await jeton(b);
  const voir = async (chemin, o = {}) => (await fetch(`http://${H}:8085/v1/projects/demo-altisente/databases/(default)/documents/${chemin}`, { ...o, headers: { authorization: `Bearer ${t}`, 'content-type': 'application/json' } })).status;
  for (const c of [`sauvegardes/${u}`, `sauvegardes/${u}/pieces`, `sauvegardes/${u}/pieces/s1_0`]) assert.equal(await voir(c), 403, c); assert.equal(await voir(`sauvegardes/${u}/pieces/s1_0`, { method: 'DELETE' }), 403); assert.equal(await voir(`sauvegardes/${w}`), 404);
  await assert.rejects(b.sauvegarde.lire(u, 's1', 1), /même compte/);
});
test('arrêtée : vidée, le refus reste, et rien ne la rouvre sans geste', async () => {
  const [a, u] = await personne('Dan'), S = a.sauvegarde; await S.ouvrir(u, true); await S.envoyer(u, 's1', '{}'); await assert.rejects(S.ouvrir(u, true), 'déjà ouverte');
  await S.arreter(u); assert.equal(await S.etat(u), 'non'); assert.equal((await S.liste(u)).size, 0); await refuse(S.envoyer(u, 's1', '{}'), 'plus rien après un arrêt'); await assert.rejects(S.ouvrir(u, true)); assert.equal(await S.etat(u), 'non');
  await S.ouvrir(u); assert.equal(await S.etat(u), 'oui'); await S.envoyer(u, 's1', '{}');
});
test('invité refusé ; compte effacé, sauvegarde effacée', async () => {
  const i = appareil(); await i.compte.entrerInvite({ prenom: 'Max' }); await refuse(i.sauvegarde.ouvrir((await i.compte.qui()).uid));
  const [a, u] = await personne('Cleo'); await a.sauvegarde.ouvrir(u); for (const c of ['s1', 'a1', 'reglages']) await a.sauvegarde.envoyer(u, c, '{}'); await a.compte.supprimer('marmotte-agile-47');
  assert.deepEqual(await brut(`sauvegardes/${u}/pieces`), {}); assert.equal((await brut(`sauvegardes/${u}`)).error.code, 404);
});
