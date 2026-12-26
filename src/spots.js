// Beaux spots le long de la trace, et photos libres de Wikimedia Commons prises sur place.
import { cumul, distance, distanceLigne, echantillon } from './geo.js';
const RAYON = { lac: 400, cascade: 400, 'point de vue': 400, sommet: 600, eau: 120 };
export function spotsSurTrace(etapes, spots) {
  const vus = new Set(), out = [];
  etapes.forEach((e, jour) => {
    const l = e.coords.map(c => c.slice(0, 2)), b = [Math.min(...l.map(p => p[0])) - .01, Math.min(...l.map(p => p[1])) - .01, Math.max(...l.map(p => p[0])) + .01, Math.max(...l.map(p => p[1])) + .01];
    const j = []; for (const s of spots) { const [x, y] = s.coord; if (vus.has(s) || x < b[0] || x > b[2] || y < b[1] || y > b[3]) continue; const d = distanceLigne(s.coord, l); if (d > RAYON[s.type]) continue; vus.add(s); j.push({ ...s, jour: jour + 1, ecart: Math.round(d) }); }
    const rang = { lac: 0, cascade: 1, 'point de vue': 2, sommet: 3 }, beaux = j.filter(s => s.type !== 'eau').sort((a, b) => rang[a.type] - rang[b.type] || a.ecart - b.ecart).filter((s, i, l) => l.findIndex(x => x.nom === s.nom) === i && !out.some(x => x.nom === s.nom && x.type !== 'cascade' && x.type !== 'point de vue')).slice(0, 8);
    out.push(...beaux, ...j.filter(s => s.type === 'eau').slice(0, 6));
  });
  return out;
}
const texte = h => String(h || '').replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&[a-z#0-9]+;/g, ' ').replace(/\s+/g, ' ').trim();
export function lirePhotos(json) {
  return Object.values(json.query?.pages || {}).map(p => { const i = p.imageinfo?.[0], m = i?.extmetadata || {}, c = p.coordinates?.[0]; if (!c || !i || !/jpe?g|webp/.test(i.mime || '') || i.width < 800) return null;
    const ok = u => (/^https:\/\/(upload|commons)\.wikimedia\.org\//.test(u || '') ? u : null);
    return ok(i.thumburl) && ok(i.descriptionurl) ? { nom: p.title.replace(/^File:/, '').replace(/\.\w+$/, '').replace(/_/g, ' '), coord: [c.lon, c.lat], vignette: i.thumburl, page: i.descriptionurl, auteur: texte(m.Artist?.value).slice(0, 60) || 'Auteur sur la page', licence: texte(m.LicenseShortName?.value) || 'voir la page' } : null; }).filter(Boolean);
}
export async function photosJour(e, max = 6) {
  const d = cumul(e.coords), total = d.at(-1), pts = []; for (let m = Math.min(1500, total / 2); m < total; m += 4000) pts.push(e.coords[d.findIndex(x => x >= m)]);
  const trouvees = new Map();
  for (const p of pts.slice(0, 6)) {
    const u = new URL('https://commons.wikimedia.org/w/api.php'); u.search = new URLSearchParams({ action: 'query', format: 'json', origin: '*', generator: 'geosearch', ggscoord: `${p[1].toFixed(5)}|${p[0].toFixed(5)}`, ggsradius: '2200', ggslimit: '40', ggsnamespace: '6', prop: 'imageinfo|coordinates', colimit: '50', iiprop: 'url|mime|size|extmetadata', iiextmetadatafilter: 'Artist|LicenseShortName', iiurlwidth: '500' });
    try { const r = await fetch(u, { signal: AbortSignal.timeout(15000) }); if (r.status === 429) break; if (r.ok) for (const x of lirePhotos(await r.json())) trouvees.set(x.page, x); } catch { /* photos facultatives */ }
  }
  const ligne = echantillon(e.coords.map(c => c.slice(0, 2)), 120), l = [...trouvees.values()].map(x => ({ ...x, ecart: Math.min(...ligne.map(q => distance(q, x.coord))) })).filter(x => x.ecart < 700).sort((a, b) => a.ecart - b.ecart), out = [];
  for (const x of l) { if (out.some(y => distance(x.coord, y.coord) < 700)) continue; out.push(x); if (out.length === max) break; }
  return out;
}
export const imagesEnLigne = nom => `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(nom)}`;
// Refuges et cabanes proches du chemin : autant de solutions de repli.
export function refugesAutour(t, lieux) {
  const pris = new Set(t.etapes.flatMap(e => e.points.map(p => p.id))), out = [];
  t.etapes.forEach((e, i) => {
    const l = e.coords.map(c => c.slice(0, 2)), b = [Math.min(...l.map(p => p[0])) - .035, Math.min(...l.map(p => p[1])) - .025, Math.max(...l.map(p => p[0])) + .035, Math.max(...l.map(p => p[1])) + .025];
    out.push(...lieux.filter(p => ['refuge', 'cabane', 'gite'].includes(p.type) && !pris.has(p.id) && p.coord[0] > b[0] && p.coord[0] < b[2] && p.coord[1] > b[1] && p.coord[1] < b[3]).map(p => ({ ...p, jour: i + 1, ecart: Math.round(distanceLigne(p.coord, l)) })).filter(p => p.ecart < 2500).sort((a, b2) => a.ecart - b2.ecart).slice(0, 4).filter(p => { pris.add(p.id); return true; }));
  });
  return out;
}
// Cols vraiment franchis : le chemin passe à moins de 80 m, et le col est un point haut local de la trace.
export function colsFranchis(etapes, lieux) {
  const cols = lieux.filter(l => l.type === 'col'), out = [];
  etapes.forEach((e, i) => { const d = cumul(e.coords); for (const c of cols) { let k = -1, m = 80; e.coords.forEach((q, j) => { if (Math.abs(q[1] - c.coord[1]) > .001 || Math.abs(q[0] - c.coord[0]) > .0015) return; const x = distance(q, c.coord); if (x < m) { m = x; k = j; } }); if (k < 0 || out.some(x => x.nom === c.nom)) continue;
    const z = e.coords[k][2], autour = f => { let bas = z; for (let j = k; j >= 0 && j < d.length && Math.abs(d[j] - d[k]) < 1200; j += f) bas = Math.min(bas, e.coords[j][2]); return z - bas; }; if (autour(1) < 40 || autour(-1) < 40) continue;
    out.push({ id: c.id, type: 'col', nom: c.nom, alt: Math.round(z), coord: c.coord, jour: i + 1, km: Math.round(d[k] / 100) / 10 }); } });
  return out.sort((a, b) => a.jour - b.jour || a.km - b.km);
}
