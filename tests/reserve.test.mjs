import test from 'node:test'; import assert from 'node:assert/strict';
const { image, legere, noterPanne, noterReseau, reponse, reseauFaible, PHOTOS, VUES } = await import('../src/reserve.js');
// Une réserve en mémoire, comme celle du navigateur.
function reserve() { const l = new Map(), boite = n => { if (!l.has(n)) l.set(n, new Map()); const m = l.get(n); return { match: async u => m.get(String(u))?.clone(), put: async (u, r) => { m.delete(String(u)); m.set(String(u), r); }, keys: async () => [...m.keys()], delete: async u => m.delete(String(u)) }; }; return { l, open: async n => boite(n), match: async u => { for (const m of l.values()) if (m.has(String(u))) return m.get(String(u)).clone(); } }; }
const avec = async (reseau, f) => { const vrai = globalThis.fetch, c = globalThis.caches, appels = []; Object.defineProperty(globalThis, 'caches', { value: reserve(), configurable: true, writable: true }); globalThis.fetch = async u => { appels.push(String(u)); return reseau(String(u), appels.length); }; try { await f(appels, globalThis.caches); } finally { globalThis.fetch = vrai; globalThis.caches = c; } };
const vieillir = (c, nom, u, jours) => { const r = c.l.get(nom).get(u); r.headers.set('x-le', String(Date.now() - jours * 864e5)); }, repos = () => new Promise(r => setTimeout(r, 10));
test('un morceau de carte déjà vu n’est pas retéléchargé, puis il est renouvelé après 30 jours', () => avec(() => new Response('carte'), async (appels, c) => {
  await image('https://x/1'); await repos(); await image('https://x/1'); assert.equal(appels.length, 1); vieillir(c, VUES, 'https://x/1', 31); await image('https://x/1'); assert.equal(appels.length, 2);
}));
test('serveur muet : l’ancien morceau sert encore, et un morceau jamais vu dit non', () => { let panne = false; return avec(() => (panne ? new Response('', { status: 404 }) : new Response('carte')), async (appels, c) => {
  await image('https://x/1'); await repos(); vieillir(c, VUES, 'https://x/1', 90); panne = true; assert.equal(await (await image('https://x/1')).text(), 'carte'); await assert.rejects(image('https://x/2'), /404/);
}); });
test('un morceau préparé pour un séjour sert toujours, même ancien', () => avec(() => { throw new Error('réseau'); }, async (appels, c) => { await (await c.open('carte-1')).put('https://x/1', new Response('prêt')); assert.equal(await (await image('https://x/1', { prepare: true })).text(), 'prêt'); assert.equal(appels.length, 0); }));
test('un morceau sorti de l’écran n’est ni gardé ni redemandé', () => avec((u, n) => { throw new Error('coupé'); }, async appels => { const a = new AbortController(); a.abort(); await assert.rejects(image('https://x/1', { arret: a.signal })); assert.equal(appels.length, 1); }));
test('la réserve reste bornée', () => avec(() => new Response('p'), async (_, c) => { for (let i = 0; i < 360; i++) await image(`https://p/${i}`, { nom: PHOTOS }); await repos(); assert.ok(c.l.get(PHOTOS).size <= 325, String(c.l.get(PHOTOS).size)); assert.ok(c.l.get(PHOTOS).has('https://p/359')); }));
test('une réponse en erreur n’entre jamais dans la réserve', () => avec((u, n) => new Response(JSON.stringify(n === 1 ? { error: 'saturé' } : { bon: n })), async appels => {
  const o = { bonne: j => !j.error }; assert.equal((await reponse('https://r/1', o)).j.error, 'saturé'); assert.equal((await reponse('https://r/1', o)).j.bon, 2); await repos(); assert.equal((await reponse('https://r/1', o)).j.bon, 2); assert.equal(appels.length, 2);
}));
test('photos : la petite taille, aussi pour les séjours déjà enregistrés', () => assert.equal(legere('https://thumb.wikimedia.org/a/b.jpg/500px-b.jpg'), 'https://thumb.wikimedia.org/a/b.jpg/330px-b.jpg'));
test('réseau faible : reconnu sur plusieurs fichiers lents, jamais sur un seul serveur lent, et oublié ensuite', () => {
  const T = Date.now() + 1e9; assert.equal(reseauFaible(T), false); for (let i = 0; i < 3; i++) noterReseau(30000, 6000, T); assert.equal(reseauFaible(T), true); assert.equal(reseauFaible(T + 3e5), false);
  noterReseau(30000, 200, T); assert.equal(reseauFaible(T), false); for (let i = 0; i < 4; i++) noterPanne('https://a.fr/x', T); assert.equal(reseauFaible(T), false, 'un seul serveur en panne'); noterPanne('https://b.fr/x', T); assert.equal(reseauFaible(T), true); noterReseau(30000, 200, T); assert.equal(reseauFaible(T), false);
});
