// À lancer par tests/notifs-emulateur.sh.
import test, { after } from 'node:test'; import assert from 'node:assert/strict'; import http2 from 'node:http2'; import { randomBytes } from 'node:crypto';
import { ouvrirServeur } from '../src/serveur.js'; import { trousseau } from '../src/coffre.js'; import { nouveauCode, nouvelId, nouvelleCle } from '../src/groupe.js';
const H = '127.0.0.1', serie = Date.now().toString(36), ouverts = [], recus = [], morts = new Set(), P = n => `${n}_${serie}`, jeton = () => randomBytes(32).toString('hex'), TOUT = ['demande', 'accepte', 'invite', 'bravo'];
const apple = http2.createServer(); apple.on('stream', (q, h) => { let c = ''; q.on('data', d => { c += d; }); q.on('end', () => { const j = h[':path'].slice(10); recus.push({ jeton: j, ...JSON.parse(c) }); if (morts.has(j)) { q.respond({ ':status': 410 }); return q.end('{"reason":"Unregistered"}'); } q.respond({ ':status': 200 }); q.end(); }); }); await new Promise(ok => apple.listen(8099, H, ok));
const personne = async nom => { const s = ouvrirServeur({ apiKey: 'demo', projectId: 'demo-altisente' }, { essai: H, nom: `${nom}-${Math.random()}`, cles: trousseau(null) }); ouverts.push(s); await s.compte.inscrire(`${nom}-${serie}@exemple.fr`, 'marmotte-agile-47', { prenom: nom, sport: 'souvent' }); await s.compte.choisirPseudo(P(nom)); return s; };
const lire = async chemin => (await fetch(`http://${H}:8085/v1/projects/demo-altisente/databases/(default)/documents/${chemin}`, { headers: { authorization: 'Bearer owner' } })), boite = async n => (await (await lire(`pseudos/@${P(n)}`)).json()).fields.boite.stringValue;
const pause = ms => new Promise(ok => setTimeout(ok, ms)), sonne = async (j, quoi) => { for (let i = 0; i < 100; i++) { const k = recus.findIndex(x => x.jeton === j && x.quoi === quoi); if (k >= 0) return recus.splice(k, 1)[0]; await pause(100); } throw new Error(`rien reçu : ${quoi}`); }, silence = async quoi => { await pause(2500); assert.deepEqual(recus, [], quoi); };
const refuse = (p, quoi) => assert.rejects(p, e => { assert.match(e.code || e.message, /permission-denied/, quoi); return true; });
after(async () => { apple.close(); await Promise.all(ouverts.map(s => s.fermer().catch(() => {}))); });
test('de la demande à l’invitation, et tout ce qui doit rester muet', async () => {
  const [a, b, c] = await Promise.all([personne('nota'), personne('notb'), personne('notc')]), [ja, jb, jb2] = [jeton(), jeton(), jeton()], [ba, bb] = await Promise.all([boite('nota'), boite('notb')]);
  await a.notifs.noter(ja, { langue: 'en', choix: TOUT }); await b.notifs.noter(jb, { langue: 'fr', choix: TOUT }); await b.notifs.noter(jb2, { langue: 'fr', choix: ['accepte'] });
  // Droits : ni choix inventé, ni jeton bancal, ni effacement du téléphone d'un autre.
  await refuse(c.notifs.noter(jeton(), { langue: 'fr', choix: ['autre'] }), 'choix'); await refuse(c.notifs.noter('court', { langue: 'fr', choix: TOUT }), 'jeton'); await c.notifs.oublier(jb); assert.equal((await lire(`telephones/${jb}`)).status, 200); await refuse(c.notifs.vider(bb), 'boîte d’un autre');
  await a.amis.demander(P('notb'), 'ami'); const m = await sonne(jb, 'demande'); assert.equal(m.aps.alert.body, 'Tu as une nouvelle demande.'); assert.ok(!JSON.stringify(m).includes('nota')); await silence('l’autre téléphone n’a pas choisi les demandes');
  // Annuler puis redemander : une seule sonnerie.
  await a.amis.quitter(bb); await a.amis.demander(P('notb'), 'ami'); await silence('demande refaite');
  await b.amis.accepter(ba, P('nota')); assert.equal((await sonne(ja, 'accepte')).aps.alert.body, 'Your request was accepted.');
  const appel = { id: nouvelId(), code: nouveauCode(), cle: nouvelleCle(), type: 'trail' }; await a.amis.appeler(bb, appel); await sonne(jb, 'invite'); await silence('une seule invitation');
  await a.defi.bravo(bb); const br = await sonne(jb, 'bravo'); assert.ok(!JSON.stringify(br).includes('nota')); await refuse(a.defi.bravo(bb), 'deux de suite'); await silence('un seul bravo');
  // Abonnement à un profil privé.
  await b.notifs.oublier(jb); morts.add(ja); await c.amis.demander(P('nota'), 'suit'); await sonne(ja, 'demande'); await pause(1000); assert.equal((await lire(`telephones/${ja}`)).status, 404, 'jeton mort effacé');
  // Le même téléphone passe à un autre compte : il ne sonne plus pour l'ancien.
  morts.clear(); await b.notifs.noter(jb, { langue: 'fr', choix: TOUT }); await c.notifs.noter(jb, { langue: 'fr', choix: TOUT }); await a.amis.accepterAbonne(await boite('notc')); await sonne(jb, 'accepte'); await b.amis.repondre(ba); await a.amis.appeler(bb, appel); await silence('téléphone repris');
  // Effacer le compte emporte tout.
  await b.compte.supprimer('marmotte-agile-47'); assert.equal((await lire(`telephones/${jb2}`)).status, 404); assert.equal((await lire(`avertis/${bb}`)).status, 404); assert.equal((await lire(`telephones/${jb}`)).status, 200);
});
