// Itinéraires partagés, contre l'émulateur Firebase (comme tests/serveur.mjs) : node tests/parcours-emulateur.mjs
import test, { after } from 'node:test'; import assert from 'node:assert/strict';
import { ouvrirServeur } from '../src/serveur.js'; import { trousseau } from '../src/coffre.js'; import { enParcours } from '../src/parcours.js';
const H = '127.0.0.1', serie = Date.now().toString(36), ouverts = [], base = `http://${H}:8085/v1/projects/demo-altisente/databases/(default)/documents`, PASSE = 'marmotte-agile-47', P = n => `${n}_${serie}`;
const admin = async (methode, chemin, corps) => { const q = await fetch(`${base}/${chemin}`, { method: methode, headers: { authorization: 'Bearer owner', 'content-type': 'application/json' }, ...(corps ? { body: JSON.stringify(corps) } : {}) }); return q.text(); };
const personne = async (nom, pseudo = true) => { const s = ouvrirServeur({ apiKey: 'demo', projectId: 'demo-altisente' }, { essai: H, nom: `${nom}-${Math.random()}`, cles: trousseau(null) }); ouverts.push(s); await s.compte.inscrire(`${nom}-${serie}@exemple.fr`, PASSE, { prenom: nom }); if (pseudo) await s.compte.choisirPseudo(P(nom)); s.uid = s.compte.qui ? (await s.compte.qui()).uid : ''; return s; };
// Les droits seuls, sans les précautions de l'app.
const jetons = async nom => (await (await fetch(`http://${H}:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: `${nom}-${serie}@exemple.fr`, password: PASSE, returnSecureToken: true }) })).json()).idToken;
const direct = async (nom, methode, chemin, corps) => (await fetch(`${base}/${chemin}`, { method: methode, headers: { authorization: `Bearer ${await jetons(nom)}`, 'content-type': 'application/json' }, ...(corps ? { body: JSON.stringify(corps) } : {}) })).status;
const trace = Array.from({ length: 60 }, (_, i) => [6.9 + i * .002, 45.9 + Math.sin(i / 5) * .003]), { parcours: x } = enParcours({ nom: 'Crête du soir', activite: 'rando', jours: 1, dplus: 600, lignes: [trace] }, { note: 4, tags: ['calme'], texte: 'Calme' }, []);
after(() => Promise.all(ouverts.map(s => s.fermer().catch(() => {}))));
test('publier, noter, signaler, retirer', async () => {
  const [lea, tom, eva] = await Promise.all([personne('lea'), personne('tom'), personne('eva', false)]);
  await assert.rejects(eva.parcours.publier(x, 4), /pseudo/); const id = await lea.parcours.publier(x, 4); await assert.rejects(lea.parcours.publier(x, 4), /minute/, 'pas deux de suite');
  const [vu] = (await eva.parcours.autour(x.cases)).filter(p => p.id === id); assert.equal(vu.pseudo, P('lea')); assert.equal(vu.moyenne, 4); assert.ok(!(await admin('GET', `parcours/${id}`)).includes(lea.uid), 'aucun identifiant de compte');
  assert.deepEqual(await tom.parcours.noter(id, 1), { moyenne: 2.5, nb: 2 }); assert.deepEqual(await tom.parcours.noter(id, 5), { moyenne: 4.5, nb: 2 }); assert.equal(await tom.parcours.maNote(id), 5); assert.deepEqual(await tom.parcours.noter(id, null), { moyenne: 4, nb: 1 }); assert.deepEqual(await tom.parcours.noter(id, 2), { moyenne: 3, nb: 2 }); await assert.rejects(eva.parcours.noter(id, 5), /pseudo/);
  // Gonfler la moyenne, écrire chez un autre, savoir qui a publié ou noté : refusé.
  assert.equal(await direct('tom', 'PATCH', `parcours/${id}?updateMask.fieldPaths=total&updateMask.fieldPaths=nb`, { fields: { total: { integerValue: '50' }, nb: { integerValue: '10' } } }), 403); assert.equal(await direct('tom', 'PATCH', `parcours/${id}?updateMask.fieldPaths=nom`, { fields: { nom: { stringValue: 'pirate' } } }), 403);
  assert.equal(await direct('tom', 'PATCH', `parcoursNotes/${tom.uid}_${id}?updateMask.fieldPaths=n`, { fields: { n: { integerValue: '5' } } }), 403, 'note sans la somme'); assert.equal(await direct('tom', 'DELETE', `parcoursNotes/${tom.uid}_${id}`), 403, 'effacer pour revoter');
  assert.equal(await direct('tom', 'DELETE', `parcours/${id}`), 403); for (const c of [`parcoursAuteurs/${id}`, `parcoursNotes/${lea.uid}_${id}`, 'parcoursSignales', 'parcours?pageSize=300']) assert.equal(await direct('tom', 'GET', c), 403, c);
  const autre = enParcours({ nom: 'Crête', activite: 'rando', jours: 1, dplus: 600, lignes: [trace] }, { note: 4, tags: [], texte: '', distance: 500 }, []).parcours; await lea.parcours.modifier(id, autre); let lu = (await tom.parcours.autour(x.cases)).find(p => p.id === id); const longue = lu.lignes.flat().length; assert.equal(lu.nb, 2);
  await lea.parcours.modifier(id, { ...autre, distance: 0, trace: x.trace, cases: x.cases }, true); assert.match(await admin('GET', `parcours/${id}`), new RegExp(x.cases[0])); lu = (await tom.parcours.autour(x.cases)).find(p => p.id === id); assert.equal(lu.nb, 2, 'les notes des autres restent'); assert.ok(longue > 1);
  const court = enParcours({ nom: 'Crête', activite: 'rando', jours: 1, dplus: 600, lignes: [trace] }, { note: 4, tags: [], texte: '', distance: 0 }, []).parcours; await lea.parcours.modifier(id, court, true); assert.match(await admin('GET', `parcours/${id}`), new RegExp(JSON.stringify(court.trace).slice(1, 30).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.equal(await direct('tom', 'PATCH', `parcours/${id}?updateMask.fieldPaths=trace`, { fields: { trace: { stringValue: 'pirate' } } }), 403); await lea.parcours.modifier(id, { nom: 'Crête', texte: '', tags: [] }); await lea.compte.choisirPseudo(P('lea2')); assert.match(await admin('GET', `parcours/${id}`), new RegExp(P('lea2')));
  // Signalé, puis retiré par la modération : l'auteur lit le motif, et l'itinéraire ne revient pas.
  await tom.parcours.signaler(id, 'prive'); await tom.parcours.signaler(id, 'autre'); await assert.rejects(tom.moderation.liste(), /permission|insufficient/i); await admin('PATCH', `moderateurs/${eva.uid}`, { fields: {} }); const s = (await eva.moderation.liste()).find(y => y.vise === id); assert.equal(s.motif, 'prive'); assert.equal(s.parcours.nom, 'Crête');
  await eva.moderation.retirerParcours(s); assert.equal(await lea.parcours.etat(id), 'prive'); assert.equal(await tom.parcours.etat(id), 'parti'); assert.ok(!(await eva.moderation.liste()).some(y => y.vise === id)); assert.equal(await tom.parcours.noter(id, null), null);
});
test('retirer le sien, et effacer son compte', async () => {
  const [ana, bob] = await Promise.all([personne('ana'), personne('bob')]), a = await ana.parcours.publier(x, 5), b = await bob.parcours.publier(x, 3); await ana.parcours.noter(b, 5); await bob.parcours.noter(a, 1);
  await ana.compte.supprimer(PASSE); for (const c of [`parcours/${a}`, `parcoursAuteurs/${a}`, `parcoursNotes/${ana.uid}_${a}`, `parcoursNotes/${ana.uid}_${b}`, `pseudos/@${P('ana')}`]) assert.match(await admin('GET', c), /NOT_FOUND/, c);
  assert.match(await admin('GET', `parcours/${b}`), /"total": \{\s*"integerValue": "3"/); await bob.parcours.retirer(b); assert.equal(await bob.parcours.etat(b), 'parti');
});
test('chaque activité de neige garde son nom sur la carte', async () => {
  const l = ['skifond', 'skirando', 'raquettes'], qui = await Promise.all(l.map(a => personne(a))); await Promise.all(l.map(async (activite, i) => {
    const { parcours } = enParcours({ nom: `Neige ${activite}`, activite, jours: 1, dplus: 100, lignes: [trace] }, { note: 4, tags: [], texte: '' }, []); assert.equal(parcours.activite, activite);
    const id = await qui[i].parcours.publier(parcours, 4); assert.equal((await qui[i].parcours.autour(parcours.cases)).find(p => p.id === id).activite, activite);
  }));
});
