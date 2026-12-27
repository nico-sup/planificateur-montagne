// « Sommets » : la caméra montre le paysage, l'app écrit le nom de ce qui se voit vraiment. L'image reste sur le téléphone, rien n'est enregistré ni envoyé.
import geomagnetism from 'geomagnetism';
import { dernierePosition, noterPosition } from './derniere.js';
import { distance } from './geo.js';
import { gpsPossible, suivreGps } from './natif.js';
import { lienWiki, lieuxAutour, terrainAutour } from './panorama-donnees.js';
import { Ancrage } from './ancrage.js';
import { accrocher, capDe, cap, crete, ecartCap, focale, hauteurDe, horizon, PAS_CAP, poids, projeter, regard, rose, surParcours, voir } from './panorama.js';
import { gris } from './vision.js';
import { photosSpot } from './spots.js';
import { galerie } from './spot-vue.js';
import { $, dire, ecrire, el, lireStock, nb, picto, web } from './ui.js';
const court = n => n.split(' / ')[0].replace(/\s*\([^)]*\)$/, ''), km = d => (d < 950 ? `${Math.round(d / 10) * 10} m` : `${nb1(d / 1000)} km`), nb1 = v => v.toLocaleString('fr-FR', { maximumFractionDigits: v < 10 ? 1 : 0 });
const GENRE = { sommet: 'Sommet', col: 'Col', refuge: 'Refuge' }, FONDS_PLANS = ['#2c3a63', '#41527f', '#64779f', '#8d9dbf', '#b6c1d8'];
let v = null;
const attendre = ms => new Promise(ok => setTimeout(ok, ms));
export function fermerPanorama() { if (!v) return; const x = v; v = null; x.gps?.(); couperCamera(x); cancelAnimationFrame(x.image); for (const f of x.sourds) f(); $('panorama').replaceChildren(); }
function couperCamera(x) { x.flux?.getTracks().forEach(p => p.stop()); x.flux = null; x.photo = null; if (x.video) { x.video.cancelVideoFrameCallback?.(x.rappel); x.video.srcObject = null; x.video.hidden = true; } }
// `t` : le séjour ouvert, s'il y en a un. `carte(l)` montre un lieu sur la carte, `passer(l)` l'ajoute au parcours.
export function ouvrirPanorama({ t = null, carte = null, passer = null } = {}) {
  fermerPanorama(); const d = $('panorama'), moi = v = { t, carte, passer, sourds: [], ancre: new Ancrage(), rangs: new Map(), az: 180, el: 4, lieux: [], vus: [], places: new Map(), capteur: false, source: 'moi', p: null, liste: false };
  const lieuxT = t ? [...new Map([...(t.cols || []), ...t.etapes.flatMap(e => e.points)].filter(x => x?.nom && x.coord && !['parking', 'gare'].includes(x.type)).map(x => [x.nom, x])).values()] : []; moi.depuis = lieuxT;
  moi.video = el('video', { muted: true, playsinline: true, autoplay: true, hidden: true, 'aria-hidden': 'true' }); moi.video.muted = true; moi.toile = el('canvas', { 'aria-hidden': 'true' }); moi.noms = el('div', { class: 'noms-panorama' }); moi.etat = el('p', { class: 'etat-panorama', role: 'status' }); moi.rose = el('b', { class: 'rose' }); moi.fiche = el('section', { class: 'fiche-panorama', hidden: true, 'aria-live': 'polite' });
  moi.choix = el('select', { 'aria-label': 'Voir depuis', onchange: () => { moi.source = moi.choix.value; if (moi.source !== 'moi') couperCamera(moi); placerIci(); } }, el('option', { value: 'moi' }, 'Ma position'), lieuxT.map((x, i) => el('option', { value: String(i) }, x.nom)));
  moi.boutonCamera = el('button', { type: 'button', class: 'rond', 'aria-label': 'Caméra', 'aria-pressed': 'false', onclick: () => (moi.flux ? (couperCamera(moi), majBouton()) : camera()) }, picto('camera')); moi.boutonListe = el('button', { type: 'button', class: 'rond', 'aria-label': 'Liste des noms', 'aria-pressed': 'false', onclick: () => montrerListe(!moi.liste) }, picto('liste'));
  moi.entree = el('div', { class: 'entree-panorama' }, picto('sommets', 44), el('h2', { id: 't-panorama' }, 'Le nom des sommets'), el('p', {}, 'Vise l’horizon : l’app écrit le nom des sommets, des cols et des refuges qui se voient. Touche un nom pour en savoir plus.'), el('div', { class: 'rang pleins' }, el('button', { type: 'button', class: 'principal', id: 'avec-camera', onclick: () => { moi.source = moi.choix.value = 'moi'; entrer(true); } }, 'Ouvrir la caméra'), el('button', { type: 'button', class: 'second', id: 'sans-camera', onclick: () => entrer(false) }, 'Vue dessinée')), el('p', { class: 'note' }, 'L’image reste sur ton téléphone. Arrête-toi avant de regarder l’écran.'));
  d.replaceChildren(moi.video, moi.toile, moi.noms, el('div', { class: 'haut-panorama' }, el('label', {}, picto('position', 18), moi.choix), moi.rose, el('button', { type: 'button', class: 'rond', 'aria-label': 'Fermer', onclick: () => d.close() }, picto('fermer'))), el('div', { class: 'bas-panorama' }, moi.etat, el('div', { class: 'rang' }, moi.boutonListe, moi.boutonCamera)), moi.fiche, moi.entree);
  if (!d.open) d.showModal(); d.classList.remove('avec-camera'); glisser(moi);
  const fige = dernierePosition(), pres = q => !lieuxT.length || lieuxT.some(x => distance(x.coord, q) < 30000); if (fige && pres(fige.p)) moi.ici = fige.p; else if (lieuxT.length) { const i = lieuxT.findIndex(x => x.type === 'col'); moi.source = moi.choix.value = String(Math.max(0, i)); }
  if (gpsPossible()) moi.gps = suivreGps(q => { if (v !== moi) return; const p = [q.coords.longitude, q.coords.latitude], avant = moi.ici; noterPosition({ p, alt: q.coords.altitude, precision: q.coords.accuracy, quand: Date.now() }); moi.ici = p; if (moi.source === 'moi' && (!avant || distance(moi.p || avant, p) > 120)) placerIci(); }, e => { if (v === moi && !moi.ici) { moi.refus = e.code === 1; if (moi.source === 'moi') placerIci(); } }); else moi.refus = true;
  const cache = () => { if (document.hidden && moi.flux) { couperCamera(moi); majBouton(); } }; document.addEventListener('visibilitychange', cache); moi.sourds.push(() => document.removeEventListener('visibilitychange', cache)); placerIci(); boucle();
}
// Le doigt posé sur le bouton ouvre droit aux capteurs : les deux demandes partent tout de suite, sans rien attendre avant.
function entrer(avec) { const moi = v; moi.entree.remove(); moi.pret = true; if (avec) { boussole(); camera(); } else { moi.choix.focus(); } majEtat(); }
async function camera() {
  const moi = v; if (!moi.capteur) boussole(); if (moi.source !== 'moi') { moi.source = moi.choix.value = 'moi'; placerIci(); }
  try { const flux = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } }); if (v !== moi) return flux.getTracks().forEach(p => p.stop()); moi.flux = flux; moi.video.srcObject = flux; moi.video.hidden = false; await moi.video.play().catch(() => {}); suivreImages(moi); }
  catch (e) { if (v === moi) dire(e?.name === 'NotAllowedError' ? 'Caméra refusée : voici la vue dessinée. Tu peux l’autoriser dans les réglages du téléphone' : 'Pas de caméra ici : voici la vue dessinée'); }
  if (v === moi) { majBouton(); majEtat(); }
}
const majBouton = () => { v.boutonCamera.setAttribute('aria-pressed', String(!!v.flux)); $('panorama').classList.toggle('avec-camera', !!v.flux); majEtat(); };
async function boussole() {
  const moi = v, D = globalThis.DeviceOrientationEvent; if (!D || moi.ecoute) return; try { if (D.requestPermission && await D.requestPermission() !== 'granted') return; } catch { return; } if (v !== moi) return; moi.ecoute = true;
  const recu = e => { if (v !== moi) return; const t = Math.abs(e.timeStamp - performance.now()) < 1000 ? e.timeStamp : performance.now(); moi.ancre.capteur(e, t, globalThis.screen?.orientation?.angle ?? globalThis.orientation ?? 0); if (!moi.capteur && moi.ancre.pret) { moi.capteur = true; majEtat(); } };
  for (const t of ['deviceorientationabsolute', 'deviceorientation']) { addEventListener(t, recu); moi.sourds.push(() => removeEventListener(t, recu)); }
}
async function placerIci() {
  const moi = v, p = moi.source === 'moi' ? moi.ici : moi.depuis[+moi.source]?.coord.slice(0, 2), jeton = moi.jeton = {}; if (!p) { moi.p = null; moi.vus = []; moi.hor = null; majNoms(); return majEtat(); } moi.p = p; moi.travail = 'Lecture du relief…'; majEtat();
  try { moi.ancre.decl = geomagnetism.model(new Date(), { allowOutOfBoundsModel: true }).point([p[1], p[0]]).decl; } catch { moi.ancre.decl = 0; }
  const encore = () => v === moi && moi.jeton === jeton, suite = async l => { // par paquets : l'écran reste fluide même avec deux mille noms
    const vus = []; for (let i = 0; i < l.length; i += 250) { for (const x of l.slice(i, i + 250)) { const q = voir(moi.sol, p, moi.h0, x); if (!q) continue; q.parcours = moi.t ? surParcours(moi.t, q) : null; q.poids = poids(q, moi.h0); vus.push(q); } await attendre(0); if (!encore()) return; } moi.lieux = l; moi.vus = vus; };
  // Le séjour connaît déjà ses propres cols, refuges et sommets : de quoi démarrer si le service de cartes ne répond pas.
  const connus = moi.t ? [...moi.depuis.map(x => ({ nom: x.nom, type: x.type === 'col' ? 'col' : 'refuge', coord: x.coord.slice(0, 2), alt: x.alt || x.coord[2] || 0 })).filter(x => x.type !== 'refuge' || /refuge|cabane|rifugio|h[uü]t|bivou?ac/i.test(x.nom)), ...(moi.t.spots || []).filter(s => s.type === 'sommet').map(s => ({ nom: s.nom, type: 'sommet', coord: s.coord, alt: s.alt || 0 }))] : [];
  let loin = null; const noms = lieuxAutour(p, () => {}, l => { loin = l; if (encore() && moi.hor) fusion(); }).catch(() => null), fusion = async () => { const deja = new Set(moi.lieux.map(x => `${x.nom}|${x.coord[0].toFixed(3)}`)); await suite([...moi.lieux, ...loin.filter(x => !deja.has(`${x.nom}|${x.coord[0].toFixed(3)}`))]); if (encore()) { majNoms(); majEtat(); } };
  const { sol, complet } = await terrainAutour(p, x => { if (encore()) { moi.travail = `Lecture du relief : ${Math.round(x * 100)} %`; majEtat(); } }); if (!encore()) return; moi.sol = sol; moi.complet = complet; const bas = sol.alt(p[0], p[1], 0), sommet = moi.source !== 'moi' ? moi.depuis[+moi.source].alt || 0 : 0;
  if (!(bas === bas)) { moi.travail = null; moi.vide = 'Relief indisponible sans réseau. Garde ton séjour hors ligne avant de partir.'; moi.hor = null; moi.vus = []; majNoms(); return majEtat(); }
  moi.vide = null; moi.h0 = Math.max(bas, sommet && Math.abs(sommet - bas) < 80 ? sommet : 0) + 2; moi.travail = 'Calcul de l’horizon…'; majEtat(); const h = await horizon(sol, p, moi.h0, () => attendre(0)); if (!encore()) return; moi.hor = h; moi.ancre.horizon(moi.source === 'moi' ? h.haut : null); moi.travail = 'Recherche des noms…'; if (connus.length) { await suite(connus); majNoms(); } majEtat();
  if (!moi.regarde) { moi.regarde = true; let k = 0; h.haut.forEach((x, i) => { if (x > h.haut[k]) k = i; }); moi.az = k * PAS_CAP; moi.el = Math.max(2, Math.min(12, h.haut[k] * .5)); }
  const l = await noms; if (!encore()) return; moi.travail = null; moi.panne = !l; await suite(l || connus); if (loin && encore()) await fusion(); const beau = moi.vus.filter(x => x.type === 'sommet').sort((a, b) => b.poids - a.poids)[0]; if (beau && !moi.touche && !moi.capteur) { moi.az = beau.az; moi.el = Math.max(2, Math.min(14, beau.el * .6)); } majNoms(); majEtat();
}
function majEtat() {
  if (!v) return; const m = v, n = m.vus.length; m.etat.textContent = !m.p ? (m.refus ? `Autorise la position dans les réglages du téléphone${m.depuis.length ? ', ou choisis un lieu du séjour en haut' : ''}.` : 'Recherche de ta position…') : m.travail || m.vide || (!n ? 'Aucun nom connu ne se voit d’ici.' : `${n} nom${n > 1 ? 's' : ''} en vue. ${m.panne ? 'Le service de cartes ne répond pas : seuls les lieux du séjour sont nommés. ' : ''}${m.flux ? (m.ancre.verrou ? 'Calés sur la crête.' : m.capteur && m.ancre.oriente ? 'Balaye lentement l’horizon : ils se calent tout seuls. Ou glisse la ligne sur la crête.' : 'Pas de boussole ici : glisse pour poser la ligne sur la crête.') : m.capteur ? 'Tourne-toi, ou glisse.' : 'Glisse pour regarder autour.'}`);
  if (m.liste) montrerListe(true);
}
// Glisser recale le cap quand le téléphone sait s'orienter ; sinon, c'est le regard lui-même qui tourne.
function glisser(moi) {
  let a = null; const zone = moi.toile, bouge = e => { if (!a || v !== moi) return; const f = foc(), dx = (e.clientX - a[0]) / f / Math.PI * 180, dy = (e.clientY - a[1]) / f / Math.PI * 180; a = [e.clientX, e.clientY]; moi.touche = true; if (moi.capteur) moi.ancre.doigt(performance.now(), -dx, moi.flux ? dy : 0); else { moi.az = (moi.az - dx + 360) % 360; moi.el = Math.max(-35, Math.min(60, moi.el + dy)); } };
  zone.addEventListener('pointerdown', e => { a = [e.clientX, e.clientY]; zone.setPointerCapture?.(e.pointerId); fermerFiche(); }); zone.addEventListener('pointermove', bouge); for (const t of ['pointerup', 'pointercancel']) zone.addEventListener(t, () => { a = null; });
  const touche = e => { const k = { ArrowLeft: -8, ArrowRight: 8 }[e.key]; if (!k || e.target.closest?.('select')) return; moi.touche = true; if (moi.capteur) moi.ancre.doigt(performance.now(), k, 0); else moi.az = (moi.az + k + 360) % 360; }; $('panorama').addEventListener('keydown', touche); moi.sourds.push(() => $('panorama').removeEventListener('keydown', touche));
}
const foc = () => { const f = focale(v.toile.clientWidth, v.toile.clientHeight, v.flux && v.video.videoWidth ? [v.video.videoWidth, v.video.videoHeight] : null); return v.flux && v.zoom ? f * v.zoom : f; };
// --- Dessin
// Avec la caméra, on ne dessine qu'à l'arrivée d'une image : elle et les noms sont peints ensemble, avec l'orientation de l'instant où elle a été prise.
function boucle() { if (!v) return; v.image = requestAnimationFrame(boucle); if (v.flux && v.photo && performance.now() - v.photo.vu < 400) return; dessiner(); }
function suivreImages(m) {
  const V = m.video, vignette = document.createElement('canvas'), g = vignette.getContext('2d', { willReadFrequently: true }), cle = () => `pm-objectif-${V.videoWidth}x${V.videoHeight}`; let lu = null, garde = 0, vue = -1;
  // L'heure d'arrivée d'une image tremble de plusieurs millisecondes, son horodatage non : on garde le second, recalé sur l'horloge des capteurs.
  const ecarts = [], heure = (now, meta) => { const p = meta?.captureTime; if (p > 0 && now - p >= 0 && now - p < 400) return p; if (!(meta?.mediaTime > 0)) return now; const e = now - meta.mediaTime * 1000; if (ecarts.length && Math.abs(e - ecarts.at(-1)) > 1000) ecarts.length = 0; ecarts.push(e); if (ecarts.length > 90) ecarts.shift(); return meta.mediaTime * 1000 + [...ecarts].sort((a, b) => a - b)[ecarts.length >> 1]; };
  const image = (now, meta) => {
    if (v !== m || !m.flux) return; suite(); const L = m.toile.clientWidth, H = m.toile.clientHeight; if (!L || !V.videoWidth || V.readyState < 2) return; const t = heure(now, meta); m.photo = { t, vu: performance.now() };
    const k = 256 / Math.max(L, H), w = Math.round(L * k), h = Math.round(H * k), z = Math.max(L / V.videoWidth, H / V.videoHeight); if (vignette.width !== w || vignette.height !== h) { vignette.width = w; vignette.height = h; }
    // Lire l'image coûte un peu : si le téléphone peine, une sur deux suffit.
    if (m.capteur && !(m.lent && (m.pair = !m.pair))) {
      const t0 = performance.now(), f0 = focale(L, H, [V.videoWidth, V.videoHeight]) * k, cale = !!m.ancre.verrou; g.drawImage(V, (w - V.videoWidth * z * k) / 2, (h - V.videoHeight * z * k) / 2, V.videoWidth * z * k, V.videoHeight * z * k);
      if (lu === null) { try { lu = JSON.parse(lireStock(localStorage, cle())) || false; } catch { lu = false; } if (!(lu.f > .5 && lu.f < 2 && lu.retard > -50 && lu.retard < 260)) lu = false; }
      m.ancre.image(t, gris(g.getImageData(0, 0, w, h).data, w, h), w, h, f0, lu || null); const o = m.ancre.objectif; if (o) { m.zoom = o.f / f0; if ((o.mesure || m.ancre.net > 6) && now - garde > 5000) { garde = now; ecrire(localStorage, cle(), JSON.stringify({ f: +m.zoom.toFixed(4), retard: Math.round(o.retard) })); } }
      if (cale !== !!m.ancre.verrou) majEtat(); const d = performance.now() - t0; m.cout = (m.cout ?? d) * .9 + d * .1; m.lent = m.cout > 18;
    }
    dessiner(true);
  };
  const suite = () => { m.rappel = V.requestVideoFrameCallback ? V.requestVideoFrameCallback(image) : requestAnimationFrame(n => { if (V.currentTime === vue) return suite(); vue = V.currentTime; image(n); }); }; suite();
}
function dessiner(neuve = false) {
  const m = v, c = m.toile, L = c.clientWidth, H = c.clientHeight; if (!L) return; const r = Math.min(2, devicePixelRatio || 1), t = performance.now(); if (c.width !== Math.round(L * r) || c.height !== Math.round(H * r)) { c.width = Math.round(L * r); c.height = Math.round(H * r); m.trace = ''; }
  m.ancre.avancer(t); m.vue = m.capteur && m.ancre.pret ? m.ancre.vue(m.flux && m.photo ? m.photo.t - (m.ancre.objectif?.retard ?? 75) : t - 40) : regard(m.az, m.el);
  const f = foc(), az = capDe(m.vue.axe), cle = [L, H, f | 0, ...m.vue.axe, ...m.vue.haut].map(x => x.toFixed(4)).join() + !!m.flux + (m.vus.length + (m.hor ? 1 : 0)); if (cle === m.trace && !neuve) return; m.trace = cle;
  m.rose.textContent = `${rose(az)} ${Math.round(az) % 360}°`; const g = c.getContext('2d'); g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, L, H); const sombre = document.documentElement.dataset.mode === 'sombre';
  if (m.flux && m.photo) { const V = m.video, z = Math.max(L / V.videoWidth, H / V.videoHeight); g.drawImage(V, (L - V.videoWidth * z) / 2, (H - V.videoHeight * z) / 2, V.videoWidth * z, V.videoHeight * z); }
  if (!m.flux) { const ciel = g.createLinearGradient(0, 0, 0, H * .7); ciel.addColorStop(0, sombre ? '#0b1330' : '#5d8fd6'); ciel.addColorStop(1, sombre ? '#33426f' : '#dfe9f8'); g.fillStyle = ciel; g.fillRect(0, 0, L, H); }
  if (m.hor) {
    const large = Math.min(80, Math.atan(Math.hypot(L, H) / 2 / f) * 180 / Math.PI + 4), pts = haut => { const l = []; for (let a = az - large; a <= az + large; a += PAS_CAP) { const h = crete(haut, a); l.push(h > -80 ? projeter(m.vue, f, L, H, a, h) : null); } return l; }, tracer = l => { g.beginPath(); let en = false; for (const p of l) { if (!p) { en = false; continue; } en ? g.lineTo(...p) : g.moveTo(...p); en = true; } };
    if (!m.flux) for (let b = m.hor.bandes.length - 1; b >= 0; b--) { const l = pts(m.hor.bandes[b]).filter(Boolean); if (l.length < 2) continue; g.beginPath(); g.moveTo(l[0][0], H + 400); for (const p of l) g.lineTo(...p); g.lineTo(l.at(-1)[0], H + 400); g.closePath(); g.fillStyle = FONDS_PLANS[b]; g.fill(); g.strokeStyle = '#ffffff40'; g.lineWidth = 1; g.stroke(); }
    else { const l = pts(m.hor.haut); g.globalAlpha = m.ancre.verrou ? .45 : 1; g.lineJoin = 'round'; tracer(l); g.strokeStyle = '#0009'; g.lineWidth = 4; g.stroke(); tracer(l); g.strokeStyle = '#ffd54a'; g.lineWidth = 1.75; g.stroke(); g.globalAlpha = 1; }
  }
  const pts = []; if (m.hor) for (const x of m.vus) { if (Math.abs(ecartCap(x.az, az)) > 75) continue; const p = projeter(m.vue, f, L, H, x.az, x.el); if (p && p[0] > 4 && p[0] < L - 4 && p[1] > 118 && p[1] < H - 90) pts.push({ x: p[0], y: p[1], yc: projeter(m.vue, f, L, H, x.az, crete(m.hor.haut, x.az))?.[1], poids: x.poids + (m.montre === x ? 50 : 0), l: x, w: largeur(x) }); }
  const l = accrocher(pts, L, m.rangs, { rangees: H < 420 ? 2 : 4, y0: H < 420 ? 64 : 74, max: L > 700 ? 20 : 12, serrer: !m.capteur }), garde = new Map(); m.rangs = new Map(l.map(q => [q.l, q.r])); g.lineWidth = 1.5;
  for (const q of l) { g.strokeStyle = m.flux ? '#fff' : '#fffc'; g.beginPath(); g.moveTo(q.x, q.y1 + 40); g.lineTo(q.x, q.y); g.stroke(); g.fillStyle = q.l.parcours ? '#e8372c' : '#fff'; g.beginPath(); g.arc(q.x, q.y, 4, 0, 7); g.fill(); g.strokeStyle = '#101a3c'; g.stroke(); garde.set(q.l, q); }
  for (const [x, b] of m.places) if (!garde.has(x)) { b.remove(); m.places.delete(x); }
  for (const [x, q] of garde) { let b = m.places.get(x); if (!b) { b = el('button', { type: 'button', class: `nom-panorama${x.parcours ? ' ici' : ''}`, onclick: () => ouvrirFiche(x) }, el('strong', {}, court(x.nom)), el('small', {}, `${nb(x.alt)} m, ${km(x.d)}`)); m.places.set(x, b); m.noms.append(b); } b.style.transform = `translate(${q.gauche.toFixed(1)}px,${q.y1.toFixed(1)}px)`; }
}
const tailles = new Map(); let regle = null;
function largeur(x) { const n = court(x.nom); if (!tailles.has(n)) { regle ||= document.createElement('canvas').getContext('2d'); regle.font = '700 14px Inter,system-ui,sans-serif'; const a = regle.measureText(n).width * 1.12; regle.font = '500 12px Inter,system-ui,sans-serif'; tailles.set(n, Math.min(190, Math.max(a, regle.measureText(`${nb(x.alt)} m, ${km(x.d)}`).width * 1.12) + 22)); } return tailles.get(n); }
const majNoms = () => { if (!v) return; for (const b of v.places.values()) b.remove(); v.places.clear(); v.rangs = new Map(); v.trace = ''; };
// --- Ce que l'on sait d'un lieu
function fermerFiche() { if (!v?.montre) return; v.montre = null; v.fiche.hidden = true; v.trace = ''; }
function ouvrirFiche(x) {
  const m = v; m.montre = x; m.trace = ''; if (m.liste) montrerListe(false); if (!m.capteur) { m.touche = true; m.az = x.az; } const dh = Math.round(x.alt - m.h0), photos = el('div', { class: 'photos-spot', 'aria-live': 'polite' }, el('span', {}, 'Recherche de photos prises là-haut…')), wiki = lienWiki(x.wiki), s = x.parcours;
  m.fiche.hidden = false; m.fiche.replaceChildren(...[el('div', { class: 'tete-feuille' }, el('h3', {}, x.nom), el('button', { type: 'button', class: 'rond', 'aria-label': 'Fermer la fiche', onclick: fermerFiche }, picto('fermer'))),
    el('p', {}, `${GENRE[x.type]}, ${nb(x.alt)} m. À ${km(x.d)} à vol d’oiseau, vers ${/^[eo]/.test(rose(x.az)) ? 'l’' : 'le '}${rose(x.az)}, ${Math.abs(dh) < 15 ? 'à ta hauteur' : `${nb(Math.abs(dh))} m ${dh > 0 ? 'plus haut' : 'plus bas'} que ${m.source === 'moi' ? 'toi' : 'ce point'}`}.`),
    s ? el('p', { class: 'sur-parcours' }, `Sur ton parcours : jour ${s.j + 1}, au kilomètre ${nb1(s.km)}.`) : null, photos,
    el('div', { class: 'rang' }, m.carte ? el('button', { type: 'button', class: 'second', onclick: () => { const f = m.carte; $('panorama').close(); f(x); } }, 'Voir sur la carte') : null, m.passer && !s && x.type !== 'sommet' ? el('button', { type: 'button', class: 'second', onclick: () => { const f = m.passer; $('panorama').close(); f(x); } }, 'Passer par là') : null, wiki ? web(wiki, 'Lire l’article') : null)].filter(Boolean));
  photosSpot({ ...x, situe: true }).then(l => photos.replaceChildren(l.length ? galerie(l) : el('span', {}, 'Aucune photo libre prise à cet endroit.')), () => photos.replaceChildren(el('span', {}, navigator.onLine ? 'Le service de photos ne répond pas.' : 'Photos indisponibles sans réseau.')));
}
// La même chose en liste, du nord au nord en passant par l'est : utile sans boussole, ou pour qui n'y voit pas bien.
function montrerListe(oui) {
  const m = v; m.liste = oui; m.boutonListe.setAttribute('aria-pressed', String(oui)); const vieux = $('panorama').querySelector('.liste-panorama'); if (!oui) return vieux?.remove(); fermerFiche();
  const l = el('section', { class: 'liste-panorama' }, el('div', { class: 'tete-feuille' }, el('h3', {}, 'Ce qui se voit d’ici'), el('button', { type: 'button', class: 'rond', 'aria-label': 'Fermer la liste', onclick: () => montrerListe(false) }, picto('fermer'))), m.vus.length ? el('ul', {}, [...m.vus].sort((a, b) => b.poids - a.poids).slice(0, 60).sort((a, b) => a.az - b.az).map(x => el('li', {}, el('button', { type: 'button', onclick: () => ouvrirFiche(x) }, el('strong', {}, x.nom), el('small', {}, `${rose(x.az)} ${Math.round(x.az)}°, ${nb(x.alt)} m, à ${km(x.d)}`))))) : el('p', {}, 'Rien à nommer pour l’instant.')); vieux ? vieux.replaceWith(l) : $('panorama').append(l);
}
$('panorama').addEventListener('close', fermerPanorama);
export const etatPanorama = () => v && { az: capDe((v.vue || regard(v.az, v.el)).axe), el: hauteurDe((v.vue || regard(v.az, v.el)).axe), vus: v.vus.length, noms: [...v.places.keys()].map(x => x.nom), camera: !!v.flux, capteur: v.capteur, cap };
