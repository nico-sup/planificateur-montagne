// Le pont entre la page et le moteur Kotlin, avec un faux téléphone : ce que la page a raté en dormant lui revient, une seule fois, à la bonne heure.
import test from 'node:test'; import assert from 'node:assert/strict'; import { build } from 'esbuild'; import { mkdtempSync, writeFileSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
const calme = () => new Promise(ok => setTimeout(ok, 20)), ecouteurs = {}, appels = [], journal = []; let n = 0, fond = true, cache = false;
const Moteur = {
  addListener: async (k, f) => { (ecouteurs[k] ||= new Set()).add(f); return { remove: () => ecouteurs[k].delete(f) }; }, suivre: async () => ({ jeton: 1, n }), arreter: async x => { appels.push(['arreter', x.jeton]); }, fond: async x => { fond = x.oui; },
  lire: async ({ apres, depuis }) => ({ lignes: journal.filter(m => m.n > apres && m.quand > depuis).slice(0, 1000).map(m => m.l).join('\n') }), activite: async x => { appels.push(['activite', x]); }, finActivite: async () => { appels.push(['fin']); }, pause: async x => { appels.push(['pause', x]); },
  etat: async () => ({ gardee: '1700000000000\ntrail\nfalse\n2\n1700000001000,1700000002000 1700000003000,0' }), partager: async x => { appels.push(['partager', x]); }, couper: async () => { appels.push(['couper']); }, regarder: async () => {}, vus: async () => {} };
const dire = (k, x) => ecouteurs[k]?.forEach(f => f(x)), mesurer = () => { const quand = Date.now() - 5e4 + ++n, l = `${n};${quand};${6 + n / 1e4};45;5;1000;1`; journal.push({ n, quand, l }); if (!cache || fond) dire('mesure', { ligne: l }); return quand; };
const stock = new Map(), envois = [];
Object.assign(globalThis, { location: { hostname: 'localhost', protocol: 'capacitor:', href: '' }, webkit: { messageHandlers: { bridge: {} } }, Capacitor: { isPluginAvailable: x => x === 'Moteur' }, localStorage: { getItem: k => stock.get(k) ?? null, setItem: (k, v) => { stock.set(k, String(v)); }, removeItem: k => { stock.delete(k); } }, __faux: Moteur, __groupe: { passeport: async () => ({ uid: 'u', cle: 'c', jeton: 'r' }), envoyer: async (id, x) => { envois.push(x.etat); }, effacer: async () => { envois.push('efface'); }, regards: async () => [] } });
const d = mkdtempSync(join(tmpdir(), 'moteur-')), entree = join(d, 'e.mjs'); writeFileSync(entree, `export * as natif from ${JSON.stringify(join(process.cwd(), 'src/natif.js'))}; export * as partage from ${JSON.stringify(join(process.cwd(), 'src/partage.js'))};`);
const faux = { '@capacitor/core': "export const registerPlugin = k => (k === 'Moteur' ? globalThis.__faux : {}), Capacitor = { getPlatform: () => 'ios' }, CapacitorHttp = {};", '@capacitor/filesystem': 'export const Directory = {}, Filesystem = {};', '@capacitor/local-notifications': "export const LocalNotifications = { requestPermissions: async () => ({ display: 'granted' }) };", '@capacitor/push-notifications': 'export const PushNotifications = {};', '@capacitor/share': 'export const Share = {};', './nuage.js': 'export const serveur = async () => ({ groupe: globalThis.__groupe }), enClair = e => e.message;' };
await build({ entryPoints: [entree], bundle: true, format: 'esm', outfile: join(d, 's.mjs'), logLevel: 'error', plugins: [{ name: 'faux', setup(b) { b.onResolve({ filter: /.*/ }, a => (faux[a.path] ? { path: a.path, namespace: 'faux' } : null)); b.onLoad({ filter: /.*/, namespace: 'faux' }, a => ({ contents: faux[a.path] })); } }] });
const { natif, partage } = await import(join(d, 's.mjs'));

test('la page endormie rattrape tout, dans l’ordre et une seule fois', async () => {
  const debut = Date.now() - 1e5; mesurer(); mesurer(); const tout = [], dernier = [];
  const stop = natif.suivreGps(p => tout.push(p), () => {}, undefined, { tout: true, depuis: debut, fond: false }); await calme();
  assert.deepEqual(tout.map(p => p.n), [1, 2]); assert.equal(fond, false); mesurer(); await calme(); assert.equal(tout.length, 3);
  cache = true; for (let i = 0; i < 1500; i++) mesurer(); await calme(); assert.equal(tout.length, 3); // écran éteint : la page n'est pas réveillée
  const stop2 = natif.suivreGps(p => dernier.push(p)); await calme(); assert.equal(fond, true); cache = false; await natif.rattraperGps(); await calme();
  assert.deepEqual(tout.map(p => p.n), Array.from({ length: 1503 }, (_, i) => i + 1)); assert.equal(tout.filter(p => !p.retard).at(-1).n, 1503); assert.equal(dernier.at(-1).n, 1503); assert.ok(dernier.length < 3);
  assert.equal(tout[0].baro, true); mesurer(); mesurer(); await calme(); assert.equal(tout.length, 1505); stop(); await calme(); assert.equal(appels.filter(x => x[0] === 'arreter').length, 0); stop2(); await calme(); assert.equal(appels.filter(x => x[0] === 'arreter').length, 1); assert.equal(ecouteurs.mesure.size, 0);
});
test('le moteur envoie pendant l’activité, la page reprend la main pour finir', async () => {
  const x = q => ({ p: [6, 45], alt: 1000, precision: 5, quand: q, jour: null, km: 1, hors: false });
  partage.commencer({ id: 'g', uid: 'u', prenom: 'Léa', fin: Date.now() + 1e7, proches: false, sejour: 'libre|1' }); partage.tenir(true); await calme();
  const p = appels.filter(a => a[0] === 'partager'); assert.equal(p.length, 1); assert.equal(p[0][1].course, true); assert.equal(p[0][1].cle, 'c');
  partage.mesure(x(Date.now())); partage.mesure(x(Date.now() + 1)); await calme(); assert.deepEqual(envois, []); // rien en double
  const t = Date.now(); dire('partage', { etat: JSON.stringify({ id: 'g', arret: false, echec: '', dernier: { t, quand: t, p: [6, 45], v: null, regarde: 0 } }) }); assert.match(partage.etat().texte, /envoyée à/);
  dire('partage', { etat: JSON.stringify({ id: 'g', arret: false, echec: 'Pas de réseau.', dernier: null }) }); assert.equal(partage.etat().souci, true);
  assert.equal(await partage.clore(true), true); assert.equal(appels.at(-1)[0], 'couper'); assert.deepEqual(envois, ['arrive']); partage.tenir(false);
});
test('la page a perdu l’activité : elle revient du moteur', async () => {
  const { retrouvee, enPause } = await import('../src/activite.js'), a = retrouvee(await natif.gardeeMoteur(), { trail: ['Trail'], rando: ['Randonnée'] });
  assert.equal(a.debut, 17e11); assert.equal(a.libre, true); assert.equal(a.type, 'trail'); assert.deepEqual(a.pauses, [[17e11 + 1000, 17e11 + 2000], [17e11 + 3000, null]]); assert.equal(enPause(a), true); assert.equal(retrouvee('', {}), null);
});
test('une écoute lente à démarrer et un écran en panne ne perdent aucune mesure', async () => {
  const suivre = Moteur.suivre, recu = []; const debut = Date.now() - 1e5; Moteur.suivre = async () => { mesurer(); await calme(); mesurer(); return suivre(); };
  const avant = journal.length, stop = natif.suivreGps(p => { recu.push(p.n); if (recu.length === 1) throw new Error('écran en panne'); }, () => {}, undefined, { tout: true, depuis: debut }); await calme(); await calme(); mesurer(); await calme();
  Moteur.suivre = suivre; assert.deepEqual(recu, journal.filter(m => m.quand > debut).map(m => m.n)); assert.equal(journal.length, avant + 3); stop(); await calme();
});
