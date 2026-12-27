// Hors ligne : l'app elle-même reste ouverte sans réseau. Toujours la version en ligne d'abord, pour ne jamais rester bloqué sur une ancienne.
const CACHE = 'app-49b0a28824', frais = f => new Request(f, { cache: 'reload' });
// La version en cours d'abord, puis celle d'avant pour une page restée ouverte.
const garde = async q => (await (await caches.open(CACHE)).match(q, { ignoreSearch: true })) || caches.match(q, { ignoreSearch: true });
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(['./', 'app.js', 'app.css', 'icone.svg'].map(frais)).then(() => Promise.allSettled(["3d.css","Inter_400Regular.ttf","Inter_700Bold.ttf","almendra-latin-700-normal-3A4BWPC7.woff2","avant.js","carte3d-HH26V7ZR.js","carte3d-worker.js","chakra-petch-latin-700-normal-6WN4N5QM.woff2","chunk-2TRWUF5J.js","chunk-3VE3B4OY.js","chunk-5C5NPHSA.js","chunk-K32KEWW2.js","chunk-MOFUFYKP.js","chunk-O6YBMZQY.js","chunk-OB2RCL37.js","chunk-SQE76S5B.js","fondamento-latin-400-normal-EM7HQCE6.woff2","mona-sans-extra-wdth-normal-5S26E5TB.woff2","mona-sans-latin-ext-wdth-normal-3AFJZWOQ.woff2","mona-sans-latin-wdth-normal-2SOTQBGW.woff2","mona-sans-vietnamese-wdth-normal-NQGRTBNY.woff2","natif-outils-6YM3H7A7.js","node.browser-7YGE5CNS.js","node.browser-HG7C56HR.js","node.browser-TBUXPUO6.js","pdf-CB3H534Y.js","web-7UX6B6G3.js","web-KFYG4SLL.js","web-OFCR4IKJ.js"].map(f => c.add(frais(f))))))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith('app-') && k !== CACHE).slice(0, -1).map(k => caches.delete(k)))).then(() => self.clients.claim()))); // la version d'avant reste : une page encore ouverte y retrouve ses morceaux
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  // Morceaux de carte préparés pour un séjour : lus sur l'appareil d'abord, même avec un réseau qui traîne.
  if (u.hostname === 'data.geopf.fr' && u.search.includes('GetTile')) { e.respondWith(caches.match(e.request.url).then(r => r || fetch(e.request))); return; }
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // La page elle-même est toujours redemandée au serveur : sinon le navigateur peut resservir l'ancienne pendant dix minutes.
  const demande = e.request.mode === 'navigate' ? fetch(e.request.url, { cache: 'no-cache', redirect: 'manual' }) : fetch(e.request);
  e.respondWith(demande.then(async r => { if (r.status === 404) return (await garde(e.request)) || r; if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(CACHE).then(k => k.put(e.request, c))); } return r; }).catch(async () => (await garde(e.request)) || Response.error()));
});
