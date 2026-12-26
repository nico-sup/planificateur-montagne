// Hors ligne : l'app elle-même reste ouverte sans réseau. Toujours la version en ligne d'abord, pour ne jamais rester bloqué sur une ancienne.
const CACHE = 'app-__MARQUE__';
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(['./', 'app.js', 'app.css', 'icone.svg']).then(() => Promise.allSettled(['__FICHIERS__'].map(f => c.add(f)))))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith('app-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  // Morceaux de carte préparés pour un séjour : lus sur l'appareil d'abord, même avec un réseau qui traîne.
  if (u.hostname === 'data.geopf.fr' && u.search.includes('GetTile')) { e.respondWith(caches.match(e.request.url).then(r => r || fetch(e.request))); return; }
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(CACHE).then(k => k.put(e.request, c))); } return r; }).catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || Response.error()));
});
