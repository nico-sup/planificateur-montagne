// Hors ligne : l'app elle-même reste ouverte sans réseau. Toujours la version en ligne d'abord, pour ne jamais rester bloqué sur une ancienne.
// Exception : pendant un séjour, la version du départ sert jusqu'au retour, sans attendre le réseau. On ne change rien à l'app de quelqu'un qui marche.
const MARQUE = '16ab480643', CACHE = 'app-' + MARQUE, SOCLE = ['./', 'app.js', 'app.css', 'icone.svg'], FICHIERS = ["3d.css","Inter_400Regular.ttf","Inter_700Bold.ttf","almendra-latin-700-normal-3A4BWPC7.woff2","avant.js","carte3d-7BIZ5OSA.js","carte3d-worker.js","chakra-petch-latin-700-normal-6WN4N5QM.woff2","chunk-35Q7I2TE.js","chunk-3NWQ4GQX.js","chunk-3VE3B4OY.js","chunk-5C5NPHSA.js","chunk-6B26TJSV.js","chunk-6HXZMYQU.js","chunk-6MR6H7IX.js","chunk-K32KEWW2.js","chunk-NRU3GF4Q.js","chunk-O6YBMZQY.js","chunk-OSQMPWQN.js","chunk-PBOENICS.js","chunk-RIZBG5PO.js","chunk-SD4GTP72.js","chunk-SQE76S5B.js","fondamento-latin-400-normal-EM7HQCE6.woff2","massifs-avalanche-4ROWG57B.js","mona-sans-extra-wdth-normal-5S26E5TB.woff2","mona-sans-latin-ext-wdth-normal-3AFJZWOQ.woff2","mona-sans-latin-wdth-normal-2SOTQBGW.woff2","mona-sans-vietnamese-wdth-normal-NQGRTBNY.woff2","natif-outils-6YM3H7A7.js","node.browser-7YGE5CNS.js","node.browser-HG7C56HR.js","node.browser-TBUXPUO6.js","panorama-vue-Q2DXQGZL.js","pdf-AVIB4HTK.js","sdk-CACL37HU.js","serveur-2AOCLKLY.js","topos-textes-3V7JHZK4.js","web-7UX6B6G3.js","web-KFYG4SLL.js","web-OFCR4IKJ.js"], SIGNES = {"3d.css":"9d3560824f","Inter_400Regular.ttf":"b061e38839","Inter_700Bold.ttf":"c07faf4e6b","almendra-latin-700-normal-3A4BWPC7.woff2":"aba0c79c81","avant.js":"63747426a0","carte3d-7BIZ5OSA.js":"ea0686a028","carte3d-worker.js":"4c12b21398","chakra-petch-latin-700-normal-6WN4N5QM.woff2":"801890f66d","chunk-35Q7I2TE.js":"b58496b732","chunk-3NWQ4GQX.js":"ed6b8e9fa9","chunk-3VE3B4OY.js":"0bdf6ec7fc","chunk-5C5NPHSA.js":"c3f0807323","chunk-6B26TJSV.js":"94991c40cd","chunk-6HXZMYQU.js":"e82a74e8b1","chunk-6MR6H7IX.js":"9491ffb017","chunk-K32KEWW2.js":"b7114529fe","chunk-NRU3GF4Q.js":"5b187cc041","chunk-O6YBMZQY.js":"eae06b53e2","chunk-OSQMPWQN.js":"467a03d2d9","chunk-PBOENICS.js":"0147069079","chunk-RIZBG5PO.js":"d255f3557b","chunk-SD4GTP72.js":"039926ab82","chunk-SQE76S5B.js":"0d0ad8309a","fondamento-latin-400-normal-EM7HQCE6.woff2":"b27b7476ef","massifs-avalanche-4ROWG57B.js":"626ab837aa","mona-sans-extra-wdth-normal-5S26E5TB.woff2":"1138d2e42a","mona-sans-latin-ext-wdth-normal-3AFJZWOQ.woff2":"a2abe2935e","mona-sans-latin-wdth-normal-2SOTQBGW.woff2":"8321c92c84","mona-sans-vietnamese-wdth-normal-NQGRTBNY.woff2":"bac87c84d5","natif-outils-6YM3H7A7.js":"11e881ba55","node.browser-7YGE5CNS.js":"5c6092bd09","node.browser-HG7C56HR.js":"8f58c1cb0d","node.browser-TBUXPUO6.js":"9aa1d30c31","panorama-vue-Q2DXQGZL.js":"2f7d8a4e5f","pdf-AVIB4HTK.js":"a6884d2402","sdk-CACL37HU.js":"265285d8cb","serveur-2AOCLKLY.js":"5d2a90d6ea","topos-textes-3V7JHZK4.js":"7c2e22299d","web-7UX6B6G3.js":"55941339ff","web-KFYG4SLL.js":"5d818d39db","web-OFCR4IKJ.js":"0449f8ad8c"}, frais = f => new Request(f, { cache: 'reload' });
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
let vu = 0, dedans = false;
async function enSejour() { if (Date.now() - vu < 3e4) return dedans; try { const r = await (await caches.open('sejour-v1')).match('https://sejour.invalid/etat'); dedans = !!r && (await r.json()).fin > Date.now(); } catch { dedans = false; } vu = Date.now(); return dedans; }
self.addEventListener('install', e => e.waitUntil((async () => {
  if (await enSejour()) throw new Error('séjour en cours : la mise à jour attendra le retour');
  const c = await caches.open(CACHE); await c.addAll(SOCLE.map(frais)); await reprendre(c); await Promise.allSettled(FICHIERS.map(async f => { if (!(await c.match(f))) await c.add(frais(f)); })); await self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith('app-') && k !== CACHE).slice(0, -1).map(k => caches.delete(k)))).then(() => self.clients.claim()))); // la version d'avant reste : une page encore ouverte y retrouve ses morceaux
self.addEventListener('message', e => {
  if (e.data?.quoi === 'sejour') { vu = 0; e.waitUntil?.(enSejour()); }
  if (e.data?.quoi === 'verifier') e.waitUntil((async () => { const c = await caches.open(CACHE); let manque = 0; await Promise.all([...SOCLE, ...FICHIERS].map(async f => { if (await c.match(f, { ignoreSearch: true })) return; try { await c.add(frais(f)); } catch { manque++; } })); e.ports[0]?.postMessage({ ok: !manque, manque }); })());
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
