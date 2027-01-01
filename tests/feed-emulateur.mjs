// Le feed, contre l'émulateur Firebase (comme tests/serveur.mjs) : node tests/feed-emulateur.mjs
import test, { after } from 'node:test'; import assert from 'node:assert/strict';
import { ouvrirServeur } from '../src/serveur.js'; import { trousseau } from '../src/coffre.js'; import { enPost } from '../src/feed.js';
const H = '127.0.0.1', serie = Date.now().toString(36), ouverts = [], base = `http://${H}:8085/v1/projects/demo-altisente/databases/(default)/documents`, PASSE = 'marmotte-agile-47', P = n => `${n}_${serie}`, attendre = ms => new Promise(r => setTimeout(r, ms));
const admin = async (methode, chemin, corps) => (await fetch(`${base}/${chemin}`, { method: methode, headers: { authorization: 'Bearer owner', 'content-type': 'application/json' }, ...(corps ? { body: JSON.stringify(corps) } : {}) })).text();
const personne = async nom => { const s = ouvrirServeur({ apiKey: 'demo', projectId: 'demo-altisente' }, { essai: H, nom: `${nom}-${Math.random()}`, cles: trousseau(null) }); ouverts.push(s); await s.compte.inscrire(`${nom}-${serie}@exemple.fr`, PASSE, { prenom: nom }); await s.compte.choisirPseudo(P(nom)); s.uid = (await s.compte.qui()).uid; return s; };
const jetons = async nom => (await (await fetch(`http://${H}:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: `${nom}-${serie}@exemple.fr`, password: PASSE, returnSecureToken: true }) })).json()).idToken;
const direct = async (nom, methode, chemin, corps) => (await fetch(`${base}/${chemin}`, { method: methode, headers: { authorization: `Bearer ${await jetons(nom)}`, 'content-type': 'application/json' }, ...(corps ? { body: JSON.stringify(corps) } : {}) })).status;
const jpeg = n => { const o = new Uint8Array(n).fill(7); o.set([0xff, 0xd8, 0xff, 0xdb, 0, 4, 1, 1, 0xff, 0xda, 0, 2]); o.set([0xff, 0xd9], n - 2); return o; };
const trace = Array.from({ length: 60 }, (_, i) => [6.9 + i * .002, 45.9 + Math.sin(i / 5) * .003, 1000 + i * 9]), { post } = enPost({ nom: 'Crête du soir', type: 'rando', km: 9, dplus: 600, duree: 7200, debut: Date.now(), lignes: [trace] }, { nom: 'Crête du soir', texte: 'Calme', tags: ['calme'] }, []);
after(() => Promise.all(ouverts.map(s => s.fermer().catch(() => {}))));
test('feed : amis, inconnus, bravo, commentaires, photos, blocage, modération, compte effacé', async () => {
  const [lea, tom, eva, modo] = await Promise.all(['lea', 'tom', 'eva', 'modo'].map(personne)), L = lea.uid; await admin('PATCH', `moderateurs/${modo.uid}`, { fields: {} });
  await lea.amis.demander(P('tom'), 'ami'); await tom.amis.demander(P('lea'), 'ami');
  const id = await lea.feed.publier(post, [jpeg(900), jpeg(200000)]); await assert.rejects(lea.feed.publier(post), /minute/);
  let [p] = await tom.feed.de(L); assert.equal(p.nom, 'Crête du soir'); assert.equal(p.photos.length, 2); assert.equal((await tom.feed.photo(L, id, p.photos[1])).length, 200000);
  // Profil privé : une inconnue ne voit ni la publication, ni une photo, et rien n'est dans « Tout le monde ».
  assert.deepEqual(await eva.feed.de(L), []); assert.equal(await eva.feed.lire(L, id), null); await assert.rejects(eva.feed.photo(L, id, p.photos[0]), /permission|insufficient/i); await assert.rejects(eva.feed.commentaires(L, id), /permission|insufficient/i); await assert.rejects(eva.feed.bravo(L, id, true), /permission|insufficient/i); assert.ok(!(await eva.feed.tous()).l.some(y => y.id === id));
  // Une simple demande d'abonnement ne suffit pas ; l'accord, oui.
  await eva.amis.demander(P('lea'), 'suit'); assert.equal(await eva.feed.lire(L, id), null);
  await tom.feed.bravo(L, id, true); await assert.rejects(tom.feed.bravo(L, id, true)); assert.equal((await lea.feed.lire(L, id)).nbB, 1); await tom.feed.bravo(L, id, false); assert.equal((await lea.feed.lire(L, id)).nbB, 0); await tom.feed.bravo(L, id, true);
  const c = await tom.feed.commenter(L, id, 'Superbe !'); await assert.rejects(tom.feed.commenter(L, id, 'Encore'), /secondes/); await assert.rejects(lea.feed.commenter(L, id, 'écris à a@b.fr'), /./); const d = await lea.feed.commenter(L, id, 'Merci'); const l = await tom.feed.commentaires(L, id); assert.deepEqual(l.map(y => y.texte), ['Superbe !', 'Merci']); assert.equal(l[0].pseudo, P('tom')); assert.equal((await tom.feed.lire(L, id)).nbC, 2);
  // Gonfler, réécrire, effacer chez les autres : refusé.
  const chez = `publics/${L}/posts/${id}`; for (const [k, v] of [['nbB', { integerValue: '50' }], ['nbC', { integerValue: '9' }], ['nom', { stringValue: 'pirate' }]]) assert.equal(await direct('tom', 'PATCH', `${chez}?updateMask.fieldPaths=${k}`, { fields: { [k]: v } }), 403, k);
  for (const y of [chez, `${chez}/commentaires/${d}`, `${chez}/photos/${p.photos[0]}`]) assert.equal(await direct('tom', 'DELETE', y), 403, y); assert.equal(await direct('tom', 'GET', `${chez}/bravos`), 403); assert.equal(await direct('tom', 'GET', `publics/${L}/gestes`), 403);
  // L'auteur retire un commentaire, et coupe les suivants.
  await lea.feed.decommenter(L, id, c, false); assert.equal((await lea.feed.lire(L, id)).nbC, 1); await lea.feed.modifier(id, { ...post, texte: 'Mieux', muet: true }, [p.photos[0], jpeg(500)]); await attendre(10500); await assert.rejects(tom.feed.commenter(L, id, 'Et là ?')); p = await tom.feed.lire(L, id); assert.equal(p.texte, 'Mieux'); assert.equal(p.photos.length, 2); assert.equal(p.nbB, 1);
  await lea.feed.modifier(id, { ...post, muet: false }, p.photos);
  // Profil public : tout le monde, avec le tri par type ; puis privé de nouveau.
  await lea.amis.rendrePublic(true); await lea.feed.suivreProfil(true); assert.ok((await eva.feed.tous()).l.some(y => y.id === id)); assert.ok((await eva.feed.tous('rando')).l.some(y => y.id === id)); assert.ok(!(await eva.feed.tous('ferrata')).l.some(y => y.id === id));
  const e = await eva.feed.commenter(L, id, 'Jolie crête'); await eva.feed.signaler(L, id, '', 'autre'); await tom.feed.signaler(L, id, e, 'insulte');
  await lea.feed.suivreProfil(false); await lea.amis.rendrePublic(false); assert.equal(await eva.feed.lire(L, id), null); assert.ok(!(await eva.feed.tous()).l.some(y => y.id === id));
  // Une personne qui ne voit plus la publication peut encore retirer ce qu'elle y a écrit, avec son compte.
  await eva.compte.supprimer(PASSE); assert.match(await admin('GET', `${chez}/commentaires/${e}`), /NOT_FOUND/);
  await tom.feed.commenter(L, id, 'Encore bravo'); await assert.rejects(tom.moderation.liste(), /permission|insufficient/i); const s = (await modo.moderation.liste()).filter(y => y.post === id); assert.equal(s.length, 2); const sp = s.find(y => y.genre === 'post'); assert.equal((await modo.moderation.photoPost(sp, sp.contenu.photos[0])).length > 0, true); await modo.moderation.classer(s.find(y => y.genre === 'commentaire'));
  await modo.moderation.retirerPost(sp); assert.equal(await lea.feed.lire(L, id), null); assert.equal(await lea.feed.retrait(id), 'autre'); assert.equal(JSON.parse(await admin('GET', `${chez}/photos`)).documents, undefined); assert.equal(JSON.parse(await admin('GET', `${chez}/commentaires`)).documents, undefined);
  // Bloqué : plus rien.
  await admin('PATCH', `envois/${L}`, { fields: { dernier: { timestampValue: '2026-01-01T00:00:00Z' } } }); const id2 = await lea.feed.publier(post, [jpeg(900)]); assert.equal((await tom.feed.de(L)).length, 1); const { b, de } = await lea.feed.bloquer(tom.uid); await lea.amis.bloquer(b, de); assert.deepEqual(await tom.feed.de(L), []);
  await lea.compte.supprimer(PASSE); assert.match(await admin('GET', `publics/${L}/posts/${id2}`), /NOT_FOUND/); assert.equal(JSON.parse(await admin('GET', `publics/${L}/posts/${id2}/photos`)).documents, undefined);
});
