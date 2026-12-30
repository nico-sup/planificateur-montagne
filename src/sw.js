// Hors ligne : l'app elle-même reste ouverte sans réseau. Toujours la version en ligne d'abord, pour ne jamais rester bloqué sur une ancienne.
// Exception : pendant un séjour, la version du départ sert jusqu'au retour, sans attendre le réseau. On ne change rien à l'app de quelqu'un qui marche.
const MARQUE = '__MARQUE__', CACHE = 'app-' + MARQUE, SOCLE = ['./', 'app.js', 'app.css', 'icone.svg'], FICHIERS = ['__FICHIERS__'], SIGNES = '__SIGNES__', frais = f => new Request(f, { cache: 'reload' });
// La version en cours d'abord, puis celle d'avant pour une page restée ouverte. L'adresse exacte d'abord : deux versions ne se mélangent pas.
const garde = async q => { const c = await caches.open(CACHE); return (await c.match(q)) || (await c.match(q, { ignoreSearch: true })) || caches.match(q, { ignoreSearch: true }); };
// Un fichier qui n'a pas changé depuis la version d'avant est repris sur l'appareil : une petite mise à jour ne retélécharge pas toute l'app. SIGNES donne l'empreinte de chaque fichier.
async function reprendre(c) {
  try {
    const avant = {}; for (const k of (await caches.keys()).filter(k => k.startsWith('app-') && k !== CACHE)) { const a = await caches.open(k), s = await (await a.match('signes.json'))?.json(); if (s) for (const f of FICHIERS) if (s[f] && s[f] === SIGNES[f]) avant[f] = a; }
    for (const [f, a] of Object.entries(avant)) { const r = await a.match(f); if (r) await c.put(f, r); }
  } catch { /* tout sera téléchargé */ }
  await c.put('signes.json', new Response(JSON.stringify(SIGNES))).catch(() => {});
}
// Les textes anglais ne sont gardés que pour qui les a déjà lus une fois : la réserve d'une version à l'autre s'en souvient.
const fichiers = async () => ((await caches.match('en.js', { ignoreSearch: true })) ? [...FICHIERS, 'en.js'] : FICHIERS);
let vu = 0, dedans = false;
async function enSejour() { if (Date.now() - vu < 3e4) return dedans; try { const r = await (await caches.open('sejour-v1')).match('https://sejour.invalid/etat'); dedans = !!r && (await r.json()).fin > Date.now(); } catch { dedans = false; } vu = Date.now(); return dedans; }
self.addEventListener('install', e => e.waitUntil((async () => {
  if (await enSejour()) throw new Error('séjour en cours : la mise à jour attendra le retour');
  const c = await caches.open(CACHE); await c.addAll(SOCLE.map(frais)); await reprendre(c); await Promise.allSettled((await fichiers()).map(async f => { if (!(await c.match(f))) await c.add(frais(f)); })); await self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith('app-') && k !== CACHE).slice(0, -1).map(k => caches.delete(k)))).then(() => self.clients.claim()))); // la version d'avant reste : une page encore ouverte y retrouve ses morceaux
self.addEventListener('message', e => {
  if (e.data?.quoi === 'sejour') { vu = 0; e.waitUntil?.(enSejour()); }
  if (e.data?.quoi === 'verifier') e.waitUntil((async () => { const c = await caches.open(CACHE); let manque = 0; await Promise.all([...SOCLE, ...await fichiers()].map(async f => { if (await c.match(f, { ignoreSearch: true })) return; try { await c.add(frais(f)); } catch { manque++; } })); e.ports[0]?.postMessage({ ok: !manque, manque }); })());
});
// Un réseau qui traîne ne doit pas bloquer l'ouverture : au bout de quatre secondes, la page gardée s'affiche.
const patienter = (demande, secours, ms) => new Promise((ok, non) => { const m = setTimeout(async () => { const r = await secours(); if (r) ok(r); }, ms); demande.then(r => { clearTimeout(m); ok(r); }, x => { clearTimeout(m); non(x); }); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  // Morceaux de carte préparés pour un séjour : lus sur l'appareil d'abord, même avec un réseau qui traîne.
  if (u.hostname === 'data.geopf.fr' && u.search.includes('GetTile')) { e.respondWith(caches.match(e.request.url).then(r => (r && !r.headers.get('x-le') ? r : fetch(e.request)))); return; }
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const page = e.request.mode === 'navigate', marque = u.searchParams.get('v'), fixe = marque === MARQUE || /-[A-Z0-9]{8}\.(js|css|woff2)$/.test(u.pathname); // un fichier qui porte sa marque ne change jamais
  e.respondWith((async () => {
    if (fixe || await enSejour()) { const r = fixe ? await (await caches.open(CACHE)).match(e.request, { ignoreSearch: true }) : await garde(e.request); if (r) return r; }
    // La page elle-même est toujours redemandée au serveur : sinon le navigateur peut resservir l'ancienne pendant dix minutes.
    const demande = (page ? fetch(e.request.url, { cache: 'no-cache', redirect: 'manual' }) : fetch(e.request)).then(async r => {
      if (r.status === 404) return (await garde(e.request)) || r;
      // Une page plus récente que ce relais n'entre pas dans sa réserve : la version suivante apportera la sienne, complète.
      if (r.ok && (!marque || marque === MARQUE)) { const c = r.clone(); e.waitUntil((async () => { if (page && !(await c.clone().text()).includes(`app.js?v=${MARQUE}`)) return; await (await caches.open(CACHE)).put(e.request, c); })().catch(() => {})); }
      return r;
    });
    try { return await (page ? patienter(demande, () => garde(e.request), 4000) : demande); } catch { return (await garde(e.request)) || Response.error(); }
  })());
});
