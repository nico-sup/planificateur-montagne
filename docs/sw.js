// Hors ligne : l'app elle-même reste ouverte sans réseau. Toujours la version en ligne d'abord, pour ne jamais rester bloqué sur une ancienne.
const CACHE = 'app-a5055ca68c';
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(['./', 'app.js', 'app.css', 'icone.svg']).then(() => Promise.allSettled(["3d.css","Inter_400Regular.ttf","Inter_700Bold.ttf","carte3d-C4OQQ4LE.js","carte3d-worker.js","chunk-34UU6YBQ.js","chunk-5C3EDE2M.js","chunk-5C5NPHSA.js","chunk-G3TQGJFM.js","chunk-O6YBMZQY.js","chunk-SQE76S5B.js","mona-sans-extra-wdth-normal-5S26E5TB.woff2","mona-sans-latin-ext-wdth-normal-3AFJZWOQ.woff2","mona-sans-latin-wdth-normal-2SOTQBGW.woff2","mona-sans-vietnamese-wdth-normal-NQGRTBNY.woff2","node.browser-7YGE5CNS.js","node.browser-HG7C56HR.js","node.browser-TBUXPUO6.js","pdf-OKZH5EGP.js"].map(f => c.add(f)))))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith('app-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(CACHE).then(k => k.put(e.request, c))); } return r; }).catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || Response.error()));
});
