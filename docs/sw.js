// Hors ligne : l'app elle-même reste ouverte sans réseau. Toujours la version en ligne d'abord, pour ne jamais rester bloqué sur une ancienne.
// Exception : pendant un séjour, la version du départ sert jusqu'au retour, sans attendre le réseau. On ne change rien à l'app de quelqu'un qui marche.
const MARQUE = '7a08c57fed', CACHE = 'app-' + MARQUE, SOCLE = ['./', 'app.js', 'app.css', 'icone.svg'], FICHIERS = ["3d.css","Inter_400Regular.ttf","Inter_700Bold.ttf","avant.js","carte3d-7KH5XMSQ.js","carte3d-vue-ITYKPZHC.js","carte3d-worker.js","chunk-3VE3B4OY.js","chunk-44CESUWH.js","chunk-5C5NPHSA.js","chunk-7TFJFMUF.js","chunk-BC6QHFQ5.js","chunk-FTXEEVJM.js","chunk-HDE3LFA6.js","chunk-ISD2IR4B.js","chunk-J7UR6PSN.js","chunk-JQFAMDAI.js","chunk-K32KEWW2.js","chunk-KHSKSJAZ.js","chunk-LXHYW2G2.js","chunk-NGMUBRP7.js","chunk-O6YBMZQY.js","chunk-SQE76S5B.js","chunk-UQIEPCLV.js","chunk-UW5LJUR2.js","chunk-XMZLWHYV.js","chunk-YNSRIVPG.js","chunk-Z3HZCWSB.js","gaube-MFO2OIK6.webp","main-SLZPQI4P.woff2","massifs-avalanche-4ROWG57B.js","meije-REZBOM6R.webp","montagne-WF2KTKJZ.webp","natif-outils-Y2BIXH2P.js","node.browser-7YGE5CNS.js","node.browser-HG7C56HR.js","node.browser-TBUXPUO6.js","panorama-vue-GRVY2HC3.js","pdf-H4DPNOKZ.js","red-hat-text-extra-wght-normal-ORT22TT7.woff2","red-hat-text-latin-ext-wght-normal-IKVCSG5H.woff2","red-hat-text-latin-wght-normal-JPXLT2R5.woff2","sdk-CACL37HU.js","serveur-INRLJTRY.js","souvenir-TLQ4LMKU.js","titres-R3J6YPVO.woff2","topos-textes-3V7JHZK4.js","web-7UX6B6G3.js","web-KFYG4SLL.js","web-OFCR4IKJ.js"], SIGNES = {"3d.css":"b6ca1fb7af","Inter_400Regular.ttf":"b061e38839","Inter_700Bold.ttf":"c07faf4e6b","avant.js":"53bbd08848","carte3d-7KH5XMSQ.js":"0c05cb6c51","carte3d-vue-ITYKPZHC.js":"fc5ded73d3","carte3d-worker.js":"4c12b21398","chunk-3VE3B4OY.js":"0bdf6ec7fc","chunk-44CESUWH.js":"55c0adf163","chunk-5C5NPHSA.js":"c3f0807323","chunk-7TFJFMUF.js":"48fe2afec8","chunk-BC6QHFQ5.js":"78cafdcb1c","chunk-FTXEEVJM.js":"aa4002099f","chunk-HDE3LFA6.js":"f925c8f72c","chunk-ISD2IR4B.js":"66085f55ff","chunk-J7UR6PSN.js":"e53985e702","chunk-JQFAMDAI.js":"438a367c4c","chunk-K32KEWW2.js":"b7114529fe","chunk-KHSKSJAZ.js":"5a80a83899","chunk-LXHYW2G2.js":"4eba4f19c0","chunk-NGMUBRP7.js":"60c15250c9","chunk-O6YBMZQY.js":"eae06b53e2","chunk-SQE76S5B.js":"0d0ad8309a","chunk-UQIEPCLV.js":"3c6d9d5913","chunk-UW5LJUR2.js":"643d426d99","chunk-XMZLWHYV.js":"fd67fbfc1e","chunk-YNSRIVPG.js":"012fa5e285","chunk-Z3HZCWSB.js":"5414bdd1c7","gaube-MFO2OIK6.webp":"da645a06b4","main-SLZPQI4P.woff2":"ff3671891b","massifs-avalanche-4ROWG57B.js":"626ab837aa","meije-REZBOM6R.webp":"7ece3921d2","montagne-WF2KTKJZ.webp":"68c6673819","natif-outils-Y2BIXH2P.js":"3bc8f001b2","node.browser-7YGE5CNS.js":"5c6092bd09","node.browser-HG7C56HR.js":"8f58c1cb0d","node.browser-TBUXPUO6.js":"9aa1d30c31","panorama-vue-GRVY2HC3.js":"2cfc1001a0","pdf-H4DPNOKZ.js":"1fa595a534","red-hat-text-extra-wght-normal-ORT22TT7.woff2":"509c4c11b5","red-hat-text-latin-ext-wght-normal-IKVCSG5H.woff2":"cdacccc6af","red-hat-text-latin-wght-normal-JPXLT2R5.woff2":"37c0bfdb57","sdk-CACL37HU.js":"265285d8cb","serveur-INRLJTRY.js":"260a023a35","souvenir-TLQ4LMKU.js":"051e4dd346","titres-R3J6YPVO.woff2":"d808573c91","topos-textes-3V7JHZK4.js":"7c2e22299d","web-7UX6B6G3.js":"55941339ff","web-KFYG4SLL.js":"5d818d39db","web-OFCR4IKJ.js":"0449f8ad8c"}, frais = f => new Request(f, { cache: 'reload' });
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
