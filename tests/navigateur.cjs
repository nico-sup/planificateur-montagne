// Test de bout en bout avec services simulés : node tests/navigateur.cjs <trace.gpx> <dossier captures>
const { chromium, devices } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const [,, gpx, out] = process.argv, racine = path.join(__dirname, '../docs');
const pts = [...fs.readFileSync(gpx, 'utf8').matchAll(/<trkpt lat="([\d.]+)" lon="([\d.]+)"[^>]*>\s*<ele>([\d.]+)/g)].map(m => [+m[2], +m[1], +m[3]]);
const L = [['Bonne', 'parking', 7.058321, 45.619161], ['Rifugio Bezzi', 'alpine_hut', 7.01811, 45.54084], ['Rifugio Savoia', 'alpine_hut', 7.1435, 45.48581], ['Rifugio Vittorio Emanuele', 'alpine_hut', 7.22953, 45.5127], ['Pravieux', 'parking', 7.21028, 45.53975], ['Col Rosset', 'saddle', 7.12569, 45.51065]];
const overpass = { elements: L.map(([name, t, lon, lat], id) => ({ type: 'node', id, lon, lat, tags: { name, ...(t === 'parking' ? { amenity: t } : t === 'saddle' ? { natural: t } : { tourism: t, ele: '2500', capacity: '80' }) } })) };
const proche = p => pts.reduce((b, q, i) => { const d = Math.hypot((q[0] - p[0]) * .7, q[1] - p[1]); return d < b[0] ? [d, i] : b; }, [9, 0])[1];
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
const fiche = { resume: 'Résumé rédigé par l’IA.', etapes: Array(4).fill({ terrain: 'Sentier de montagne.', pause: 'Au col.', repli: 'À préparer sur la carte.' }), materiel: [{ nom: 'Sac', objets: ['<img src=x onerror=window.PIRATE=1>'] }], budget: [{ poste: 'Refuges', montant: 190, base: '3 nuits', estime: false, url: 'https://exemple.fr/prix' }, { poste: 'Route', montant: 82, base: 'à 6', estime: false, url: 'https://invente.fr' }], risques: ['112'], verifier: ['Prix'], sources: [{ titre: 'Prix', url: 'https://exemple.fr/prix' }] };
const demandes = [];
function ia(req) {
  demandes.push(req); let c, stop = 'end_turn';
  if (req.output_config.format && req.system.includes('critères en posant')) c = [{ type: 'text', text: JSON.stringify({ message: 'Compris. Tu peux lancer la recherche.', complet: true, criteres: { zone: 'Valgrisenche', jours: 4, personnes: 6, mode: 'refuge', forme: 'traversee', budget: 500, date: null, depart: null, kmJour: 18, dplusJour: 1400, rythme: 5.5, sac: 3, eviterCables: false, eviterFerrata: true, eviterGlacier: null, rayonKm: 18, notes: null } }) }];
  else if (req.output_config.format) c = [{ type: 'text', text: JSON.stringify(fiche) }];
  else if (req.tools?.[0].name === 'web_search') c = [{ type: 'server_tool_use', id: 'srvtoolu_1', name: 'web_search', input: { query: 'x' } }, { type: 'web_search_tool_result', tool_use_id: 'srvtoolu_1', content: [{ type: 'web_search_result', url: 'https://exemple.fr/prix', title: 'Prix', encrypted_content: 'x', page_age: null }] }, { type: 'text', text: 'Bezzi 63 € 2026' }];
  else { stop = 'tool_use'; const id = n => req.messages[0].content.match(new RegExp(`^(\\S+)\\t\\S+\\t${n}\\t`, 'm'))[1]; const s = [['Bonne', 'Rifugio Bezzi'], ['Rifugio Bezzi', 'Col Rosset', 'Rifugio Savoia'], ['Rifugio Savoia', 'Rifugio Vittorio Emanuele'], ['Rifugio Vittorio Emanuele', 'Pravieux']].map(x => x.map(id));
    c = req.messages.length === 1 ? [{ type: 'tool_use', id: 'toolu_1', name: 'tracer_etapes', input: { etapes: s } }] : [{ type: 'tool_use', id: 'toolu_2', name: 'proposer', input: { itineraires: [{ nom: 'Ligne haute', accroche: 'Quatre vallées par les cols.', atouts: ['Peu de vallée'], limites: ['Navette'], etapes: s.map((points, i) => ({ titre: `Étape ${i + 1}`, points })) }] } }]; }
  const ev = (t, d) => `event: ${t}\ndata: ${JSON.stringify({ type: t, ...d })}\n\n`; let o = ev('message_start', { message: { id: 'msg_1', type: 'message', role: 'assistant', model: req.model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 1000, output_tokens: 1 } } });
  c.forEach((b, index) => { const vide = b.type === 'text' ? { type: 'text', text: '' } : 'input' in b ? { ...b, input: {} } : b; o += ev('content_block_start', { index, content_block: vide }); if (b.type === 'text') o += ev('content_block_delta', { index, delta: { type: 'text_delta', text: b.text } }); if ('input' in b) o += ev('content_block_delta', { index, delta: { type: 'input_json_delta', partial_json: JSON.stringify(b.input) } }); o += ev('content_block_stop', { index }); });
  return o + ev('message_delta', { delta: { stop_reason: stop, stop_sequence: null }, usage: { output_tokens: 500 } }) + ev('message_stop', {});
}
(async () => {
  const serveur = http.createServer((q, r) => { const f = path.join(racine, q.url === '/' ? 'index.html' : q.url.split('?')[0]); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' }[path.extname(f)] || 'text/plain' }); r.end(fs.readFileSync(f)); }).listen(0);
  const url = `http://localhost:${serveur.address().port}/`, nav = await chromium.launch(), erreurs = global.erreurs = [];
  async function ouvrir(opts) {
    const ctx = await nav.newContext({ ...opts, acceptDownloads: true }), p = await ctx.newPage();
    p.on('pageerror', e => erreurs.push(e.message)); p.on('console', m => /Content Security|Refused/.test(m.text()) && erreurs.push(m.text()));
    await p.route(/nominatim/, r => r.fulfill({ headers: cors, json: [{ display_name: 'Valgrisenche', lon: '7.10', lat: '45.55' }] }));
    await p.route(/overpass/, r => r.fulfill({ headers: cors, json: overpass })); await p.route(/refuges\.info/, r => r.fulfill({ headers: cors, status: 503, body: '' }));
    await p.route(/brouter/, r => { const [a, ...z] = new URL(r.request().url()).searchParams.get('lonlats').split('|').map(s => s.split(',').map(Number)); let i = proche(a), j = proche(z.at(-1)); let c = pts.slice(Math.min(i, j), Math.max(i, j) + 1); if (i > j) c.reverse(); r.fulfill({ headers: cors, json: { features: [{ properties: { messages: [['Distance', 'WayTags'], ['9000', 'highway=path sac_scale=mountain_hiking'], ['2000', 'highway=track'], ['3000', 'highway=path']] }, geometry: { coordinates: c } }] } }); });
    await p.route(/api\.anthropic\.com/, r => r.request().method() === 'OPTIONS' ? r.fulfill({ status: 204, headers: cors }) : r.fulfill({ headers: { ...cors, 'content-type': 'text/event-stream' }, body: ia(r.request().postDataJSON()) }));
    await p.route(/opentopomap|geopf|geo\.admin/, r => r.abort()); await p.goto(url); return p;
  }
  const large = p => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  // 1. iPhone, sans clé
  let p = await ouvrir(devices['iPhone 14']); assert.equal(await large(p), 0); await p.screenshot({ path: out + '/1-accueil.png' });
  await p.click('#chercher'); await p.waitForSelector('#erreur:not([hidden])');
  await p.fill('[name=zone]', 'Valgrisenche'); assert.equal(await p.getAttribute('[name=jours]', 'max'), '21'); await p.fill('[name=jours]', '3'); await p.check('[name=forme][value=traversee]', { force: true }); await p.click('#chercher');
  await p.waitForSelector('.proposition', { timeout: 30000 }); await p.screenshot({ path: out + '/2-choix.png' });
  assert.ok(await large(p) <= 0, 'débordement choix'); await p.click('.proposition .principal'); await p.waitForSelector('#vue-fiche:not([hidden])');
  for (let i = 0; i < 5; i++) { await p.click(`#o${i}`); await p.waitForTimeout(150); assert.ok(await large(p) <= 0, 'débordement onglet ' + i); await p.screenshot({ path: `${out}/3-fiche-${i}.png` }); }
  await p.click('#o1'); { const [j] = await Promise.all([p.waitForEvent('download'), p.locator('.jour button', { hasText: 'GPX du J2' }).click()]); assert.match(j.suggestedFilename(), /_j2\.gpx$/); await j.saveAs(out + '/j2.gpx'); assert.equal(fs.readFileSync(out + '/j2.gpx', 'utf8').match(/<trk>/g).length, 1); }
  await p.goBack(); await p.waitForSelector('#vue-choix:not([hidden])'); await p.goForward(); await p.waitForSelector('#vue-fiche:not([hidden])');
  let [d] = await Promise.all([p.waitForEvent('download'), p.click('#dl-kml')]); assert.match(d.suggestedFilename(), /\.kml$/); await d.saveAs(out + '/sans-ia.kml');
  await p.reload(); await p.click('#reprendre'); await p.waitForSelector('#vue-fiche:not([hidden])'); await p.click('#retour'); await p.locator('#carte').click({ position: { x: 100, y: 150 } }); assert.match(await p.inputValue('[name=zone]'), /^\d+\.\d{4}, \d+\.\d{4}$/);
  assert.equal(await p.isChecked('[name=eviterCables][value=true]'), true); await p.check('[name=eviterFerrata][value=false]', { force: true }); assert.equal(await p.isChecked('[name=eviterCables][value=true]'), true);
  // 2. Ordinateur, avec IA
  p = await ouvrir({ viewport: { width: 1360, height: 850 } }); await p.click('#ouvrir-reglages'); await p.fill('#cle', 'sk-ant-test'); await p.screenshot({ path: out + '/4-reglages.png' }); await p.click('#form-reglages .principal');
  await p.screenshot({ path: out + '/4-bureau-form.png' }); await p.fill('#message', '4 jours en refuge, traversée'); await p.click('#form-chat button'); await p.waitForFunction(() => document.querySelectorAll('.bulle').length === 3);
  assert.equal(await p.inputValue('[name=zone]'), 'Valgrisenche'); assert.equal(await p.inputValue('[name=rythme]'), '5.5'); assert.ok(await p.isChecked('[name=eviterCables][value=false]')); assert.ok(await p.isChecked('[name=eviterFerrata][value=true]'));
  await p.click('#chercher'); await p.waitForSelector('.proposition', { timeout: 30000 }); await p.click('.proposition .principal'); await p.waitForFunction(() => /rédigé par/.test(document.querySelector('#vue-fiche').textContent));
  await p.screenshot({ path: out + '/5-bureau.png' });
  assert.equal(await p.evaluate(() => window.PIRATE), undefined); assert.equal(await p.locator('a[href*="invente.fr"]').count(), 0); assert.ok(await p.locator('a[href="https://exemple.fr/prix"]').count());
  await p.locator('#pan0 .profil').hover(); assert.match(await p.textContent('#lecture'), /J\d, km/);
  [d] = await Promise.all([p.waitForEvent('download'), p.click('#dl-kml')]); await d.saveAs(out + '/avec-ia.kml'); [d] = await Promise.all([p.waitForEvent('download'), p.click('#dl-gpx')]); await d.saveAs(out + '/avec-ia.gpx');
  assert.equal(await p.evaluate(() => localStorage.getItem('pm-cle')), null, 'clé gardée sans accord');
  assert.ok(demandes.every(r => r.thinking.type === 'adaptive' && r.fallbacks === 'default')); assert.deepEqual(erreurs, []);
  console.log('Navigateur : tout passe,', demandes.length, 'appels IA simulés'); await nav.close(); serveur.close();
})().catch(e => { console.error('ÉCHEC', e.message.split('\n')[0], (e.stack||'').match(/navigateur.cjs:\d+:\d+/)?.[0], global.erreurs); process.exit(1); });
