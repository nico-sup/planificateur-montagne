// La carte souvenir d'un séjour marché : une affiche à garder ou à partager. Dessinée sur le téléphone, rien n'est envoyé.
import { journee } from './activite.js';
import { nomFichier, telecharger } from './export.js';
import montagne from './images/montagne.webp';
import { dit } from './langue.js';
import { MOT, NOM_DESSINE } from './logos.js';
import { NOM } from './nom.js';
import { natif } from './natif.js';
import { $, dire, el, km, nb, picto } from './ui.js';
const L = 1080, H = 1920, CREME = '#f7f0e2', JAUNE = '#ffd95e';
// Ce qui a vraiment été marché : l'activité enregistrée, sinon la montre, sinon les jours cochés.
export function bilanSouvenir(s, t) {
  const l = s.activites?.[t.nom] || [], a = s.fait?.[t.nom], dits = s.marche?.[t.nom]?.dits || []; let jours = [], x = { km: 0, dplus: 0 };
  if (l.length) { jours = [...new Set(l.map(y => y.j))]; x = journee(l); } else if (a?.jours?.length) { jours = a.jours.map(j => j - 1); x = a; } const plus = dits.filter(j => !jours.includes(j)); if (!jours.length && !plus.length) return null;
  x = plus.reduce((n, j) => ({ km: n.km + t.etapes[j].km, dplus: n.dplus + t.etapes[j].dplus }), { km: x.km, dplus: x.dplus }); jours = [...jours, ...plus]; const vu = new Set(jours);
  return { jours: vu.size, km: x.km, dplus: x.dplus, nuits: t.etapes.slice(0, -1).filter((_, j) => vu.has(j)).length, cols: (t.cols || []).filter(c => vu.has(c.jour - 1)).length, traces: t.etapes.filter((_, j) => vu.has(j)).map(e => e.coords) };
}
const charger = src => new Promise((ok, non) => { const i = new Image(); i.onload = () => ok(i); i.onerror = non; i.src = src; });
// Le relief en gris devient violet et rose : la teinte est posée avant de le coller sur le ciel.
function relief(i) {
  const c = document.createElement('canvas'), k = L * 1.5 / i.width; c.width = L; c.height = Math.round(i.height * k); const g = c.getContext('2d'), x = -L * .12;
  g.drawImage(i, x, 0, L * 1.5, c.height); g.globalCompositeOperation = 'multiply'; g.fillStyle = '#ffd9dc'; g.fillRect(0, 0, L, c.height); g.globalCompositeOperation = 'screen'; g.fillStyle = '#332a68'; g.fillRect(0, 0, L, c.height); g.globalCompositeOperation = 'destination-in'; g.drawImage(i, x, 0, L * 1.5, c.height); return c;
}
function tracer(g, traces, [x, y, l, h]) {
  const p = traces.flat(); if (p.length < 2) return; const c = Math.cos(p[0][1] * Math.PI / 180), b = p.reduce((a, q) => [Math.min(a[0], q[0] * c), Math.max(a[1], q[0] * c), Math.min(a[2], q[1]), Math.max(a[3], q[1])], [Infinity, -Infinity, Infinity, -Infinity]), k = Math.min(l / Math.max(b[1] - b[0], 1e-6), h / Math.max(b[3] - b[2], 1e-6)), dx = x + (l - (b[1] - b[0]) * k), dy = y + (h - (b[3] - b[2]) * k) / 2;
  g.strokeStyle = JAUNE; g.lineWidth = 11; g.lineJoin = g.lineCap = 'round'; for (const t of traces) { g.beginPath(); t.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](dx + (q[0] * c - b[0]) * k, dy + (b[3] - q[1]) * k)); g.stroke(); }
}
function signer(g) {
  const d = NOM === NOM_DESSINE && MOT.match(/viewBox="([^"]+)"[\s\S]*?\sd="([^"]+)"/); g.fillStyle = CREME;
  if (d) { const [x, y, w] = d[1].split(/\s+/).map(Number), k = 220 / w; g.save(); g.translate(L - 80 - 220, 70); g.scale(k, k); g.translate(-x, -y); g.fill(new Path2D(d[2]), 'evenodd'); g.restore(); } else { g.font = '800 64px Titres'; g.textAlign = 'right'; g.fillText(NOM, L - 80, 130); g.textAlign = 'left'; }
}
export async function affiche(b) {
  const [i] = await Promise.all([charger(montagne), document.fonts.load('800 90px Titres', 'jours 0'), document.fonts.load('90px Main', 'km 0')]), c = document.createElement('canvas'); c.width = L; c.height = H; const g = c.getContext('2d'), ciel = g.createLinearGradient(0, 0, 0, 1250);
  ciel.addColorStop(0, '#33306a'); ciel.addColorStop(.6, '#7d4a80'); ciel.addColorStop(1, '#d9718a'); g.fillStyle = ciel; g.fillRect(0, 0, L, H); const m = relief(i); g.drawImage(m, 0, 800); const nuit = g.createLinearGradient(0, 950, 0, 1550); nuit.addColorStop(0, '#26225a00'); nuit.addColorStop(1, '#26225af5'); g.fillStyle = nuit; g.fillRect(0, 950, L, H - 950);
  signer(g); g.fillStyle = CREME; g.font = '800 156px Titres'; g.fillText(dit(b.jours > 1 ? `${b.jours} jours` : 'Un jour'), 78, 370); g.fillText(dit('là-haut'), 78, 522); tracer(g, b.traces, [590, 270, 400, 520]);
  const lignes = [[km(b.km), 'km à pied', 90], Math.round(b.dplus) > 0 && [nb(b.dplus), 'm de montée', 210], b.nuits && [String(b.nuits), b.nuits > 1 ? 'nuits' : 'nuit', 100], b.cols && [String(b.cols), b.cols > 1 ? 'cols' : 'col', 330], ['0', 'raccourci', 190]].filter(Boolean); let y = 1300;
  for (const [n, mot, x] of lignes) { g.save(); g.translate(x, y); g.rotate(-.035); g.fillStyle = CREME; g.font = '138px Main'; const v = dit(n); g.fillText(v, 0, 0); const l = g.measureText(v).width; g.font = '72px Main'; g.fillText(dit(mot), l + 22, 0); g.restore(); y += 132; }
  return c;
}
export async function ouvrirSouvenir(s, t) {
  const b = bilanSouvenir(s, t); if (!b) return; const d = $('souvenir'); let c; try { c = await affiche(b); } catch (e) { console.error(e); return dire('La carte souvenir n’a pas pu se dessiner. Réessaie.'); }
  c.setAttribute('role', 'img'); c.setAttribute('aria-label', `${b.jours > 1 ? `${b.jours} jours` : 'Un jour'} là-haut : ${km(b.km)} km à pied, ${nb(b.dplus)} m de montée`); const image = () => new Promise(ok => c.toBlob(ok, 'image/png')), nom = `${nomFichier(t.nom)}_souvenir.png`, blob = await image(), f = new File([blob], nom, { type: 'image/png' }), partage = natif || navigator.canShare?.({ files: [f] });
  d.replaceChildren(el('div', { class: 'tete-feuille' }, el('h2', { id: 't-souvenir' }, 'Ta carte souvenir'), el('button', { type: 'button', class: 'rond', 'aria-label': 'Fermer', onclick: () => d.close() }, picto('fermer'))), c, el('div', { class: 'rang pleins' }, ...[partage ? el('button', { type: 'button', class: 'principal', id: 'partager-souvenir', onclick: () => (natif ? telecharger(nom, blob, 'image/png') : navigator.share({ files: [f] }).catch(() => {})) }, 'Partager') : null, natif ? null : el('button', { type: 'button', class: partage ? 'second' : 'principal', id: 'garder-souvenir', onclick: () => telecharger(nom, blob, 'image/png') }, 'Garder l’image')].filter(Boolean)), el('p', { class: 'note' }, 'La montagne est une image d’ambiance. Le tracé et les chiffres sont les tiens.'));
  if (!d.open) d.showModal();
}
