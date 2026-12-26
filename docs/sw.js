// Hors ligne : l'app elle-même reste ouverte sans réseau. Toujours la version en ligne d'abord, pour ne jamais rester bloqué sur une ancienne.
const CACHE = 'app-d38aac1ba8';
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(['./', 'app.js', 'app.css', 'icone.svg']).then(() => Promise.allSettled(["3d.css","Inter_400Regular.ttf","Inter_700Bold.ttf","almendra-latin-700-normal-3A4BWPC7.woff2","avant.js","carte3d-SZ6BZOBD.js","carte3d-worker.js","chakra-petch-latin-700-normal-6WN4N5QM.woff2","chunk-5C5NPHSA.js","chunk-7HE4AAP2.js","chunk-7WQYG7K2.js","chunk-I77VC4GI.js","chunk-O6YBMZQY.js","chunk-SQE76S5B.js","fondamento-latin-400-normal-EM7HQCE6.woff2","mona-sans-extra-wdth-normal-5S26E5TB.woff2","mona-sans-latin-ext-wdth-normal-3AFJZWOQ.woff2","mona-sans-latin-wdth-normal-2SOTQBGW.woff2","mona-sans-vietnamese-wdth-normal-NQGRTBNY.woff2","node.browser-7YGE5CNS.js","node.browser-HG7C56HR.js","node.browser-TBUXPUO6.js","pdf-NSIMHVU6.js"].map(f => c.add(f)))))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith('app-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  // Morceaux de carte préparés pour un séjour : lus sur l'appareil d'abord, même avec un réseau qui traîne.
  if (u.hostname === 'data.geopf.fr' && u.search.includes('GetTile')) { e.respondWith(caches.match(e.request.url).then(r => r || fetch(e.request))); return; }
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(CACHE).then(k => k.put(e.request, c))); } return r; }).catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || Response.error()));
});
