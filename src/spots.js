// Beaux spots le long de la trace, et photos libres de Wikimedia Commons prises sur place.
import { LARGEUR, reponse } from './reserve.js';
import { abrite } from './toit.js';
import { cumul, distance, distanceLigne, echantillon } from './geo.js';
const RAYON = { lac: 400, cascade: 400, 'point de vue': 400, sommet: 600, eau: 120 };
// Beaucoup de points de vue et de cascades n'ont pas de vrai nom sur la carte : « Point de vue », « Viewpoint »...
const BANAL = /^(?:le |la |les |l['’]|il )?(?:point de vue|view ?point|panorama|punto panoramico|aussichtspunkt|aussicht|mirador|belv[ée]d[èe]re|cascade|cascata|waterfall|wasserfall|table d['’]orientation|eau potable)$/i;
export const banal = s => BANAL.test(s.nom.trim());
// On leur donne le lieu connu le plus proche, dans le nom affiché et dans la recherche d'images. Un spot nommé garde son nom, précisé par le secteur.
export function situerSpots(t, lieux = []) {
  const reperes = [...lieux.filter(l => ['col', 'refuge', 'cabane', 'sommet', 'village'].includes(l.type)), ...(t.cols || []), ...t.etapes.flatMap(e => e.points), ...(t.autour || []), ...(t.spots || []).filter(s => s.type !== 'eau' && !s.situe && !banal(s))].filter(l => l.nom && l.coord && l.type !== 'parking' && !banal(l));
  for (const s of t.spots || []) {
    if (s.situe || s.type === 'eau') continue; s.situe = true;
    const pres = (l, max) => { let m = null; for (const x of l) { const d = distance(x.coord, s.coord); if (x.nom !== s.nom && d < max && (!m || d < m.d)) m = { nom: x.nom, d }; } return m?.nom; }, vague = banal(s), ici = vague ? pres(reperes, 6000) : pres(reperes.filter(x => x.type === 'village'), 15000) || pres(reperes, 6000);
    s.images = vague ? ici && `${ici} ${s.type === 'cascade' ? 'cascade' : 'panorama'}` : [s.nom, ici].filter(Boolean).join(' '); if (vague && ici) s.nom = `${s.nom} (${ici})`;
  }
  return t;
}
export function spotsSurTrace(etapes, spots) {
  const vus = new Set(), out = [];
  etapes.forEach((e, jour) => {
    const l = e.coords.map(c => c.slice(0, 2)), b = [Math.min(...l.map(p => p[0])) - .01, Math.min(...l.map(p => p[1])) - .01, Math.max(...l.map(p => p[0])) + .01, Math.max(...l.map(p => p[1])) + .01];
    const j = []; for (const s of spots) { const [x, y] = s.coord; if (vus.has(s) || x < b[0] || x > b[2] || y < b[1] || y > b[3]) continue; const d = distanceLigne(s.coord, l); if (d > RAYON[s.type]) continue; vus.add(s); j.push({ ...s, jour: jour + 1, ecart: Math.round(d) }); }
    const rang = { lac: 0, cascade: 1, 'point de vue': 2, sommet: 3 }, beaux = j.filter(s => s.type !== 'eau').sort((a, b) => rang[a.type] - rang[b.type] || a.ecart - b.ecart).filter((s, i, l) => (banal(s) ? !l.slice(0, i).some(x => x.type === s.type && distance(x.coord, s.coord) < 400) : l.findIndex(x => x.nom === s.nom) === i) && !out.some(x => x.nom === s.nom && x.type !== 'cascade' && x.type !== 'point de vue')).slice(0, 8);
    out.push(...beaux, ...j.filter(s => s.type === 'eau').slice(0, 6));
  });
  return out;
}
const texte = h => String(h || '').replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&[a-z#0-9]+;/g, ' ').replace(/\s+/g, ' ').trim();
// `complet` : aussi les sujets, la forme et les distinctions, pour choisir la meilleure image d'un lieu.
export function lirePhotos(json, complet = false) {
  return Object.values(json.query?.pages || {}).map(p => { const i = p.imageinfo?.[0], m = i?.extmetadata || {}, c = p.coordinates?.[0]; if ((!c && complet !== 'nommees') || !i || !/jpe?g|webp/.test(i.mime || '') || i.width < 800) return null;
    const ok = u => (/^https:\/\/(upload|thumb|commons)\.wikimedia\.org\//.test(u || '') ? u : null);
    return ok(i.thumburl) && ok(i.descriptionurl) ? { nom: p.title.replace(/^File:/, '').replace(/\.\w+$/, '').replace(/_/g, ' '), coord: c ? [c.lon, c.lat] : null, vignette: i.thumburl, page: i.descriptionurl, auteur: texte(m.Artist?.value).slice(0, 60) || 'Auteur sur la page', licence: texte(m.LicenseShortName?.value) || 'voir la page', ...(complet ? { sujets: `${texte(m.ImageDescription?.value).slice(0, 300)} ${String(m.Categories?.value || '').replace(/\|/g, ' ')}`, large: i.width, haut: i.height, prime: /quality|featured|valued/i.test(m.Assessments?.value || '') } : {}) } : null; }).filter(Boolean);
}
const demanderPhotos = async (p, rayon, limite, complet = false) => {
  const u = new URL('https://commons.wikimedia.org/w/api.php'); u.search = new URLSearchParams({ action: 'query', format: 'json', origin: '*', generator: 'geosearch', ggscoord: `${p[1].toFixed(5)}|${p[0].toFixed(5)}`, ggsradius: String(rayon), ggslimit: String(limite), ggsnamespace: '6', prop: 'imageinfo|coordinates', colimit: '50', iiprop: 'url|mime|size|extmetadata', iiextmetadatafilter: `Artist|LicenseShortName${complet ? '|ImageDescription|Categories|Assessments' : ''}`, iiurlwidth: String(LARGEUR) });
  const r = await reponse(u, { bonne: x => !x.error }), j = r.ok ? r.j : null; if (!j || j.error) throw Object.assign(new Error('Photos indisponibles'), { occupe: r.status === 429 || !!j?.error }); return lirePhotos(j, complet); // un service saturé répond parfois « 200 » avec une erreur dedans
};
// Un service occupé a droit à une seconde demande, un peu plus tard.
const insister = async lire => { try { return await lire(); } catch (e) { if (!e.occupe) throw e; await new Promise(r => setTimeout(r, 1800)); return lire(); } };
// Des images dont on connaît déjà le fichier : seulement leur auteur et leur licence, sans recherche.
export const photosNommees = noms => insister(async () => {
  const u = new URL('https://commons.wikimedia.org/w/api.php'); u.search = new URLSearchParams({ action: 'query', format: 'json', origin: '*', titles: noms.map(n => `File:${n}`).join('|'), prop: 'imageinfo', iiprop: 'url|mime|size|extmetadata', iiextmetadatafilter: 'Artist|LicenseShortName', iiurlwidth: String(LARGEUR) });
  const r = await reponse(u, { bonne: x => !x.error }), j = r.ok ? r.j : null; if (!j || j.error) throw Object.assign(new Error('Photos indisponibles'), { occupe: r.status === 429 || !!j?.error }); const de = Object.fromEntries((j.query?.normalized || []).map(x => [x.to, x.from]));
  return Object.values(j.query?.pages || {}).flatMap(p => lirePhotos({ query: { pages: [p] } }, 'nommees').map(f => ({ ...f, fichier: (de[p.title] || p.title).replace(/^File:/, '') })));
});
export const photosAutour = (coord, rayon, limite = 50) => insister(() => demanderPhotos(coord, rayon, limite, true));
// Photos prises à l'endroit même d'un spot, de la plus proche à la plus lointaine.
const parSpot = new Map();
export async function photosSpot(s, max = 6) {
  const cle = s.coord.map(v => v.toFixed(4)).join(); if (parSpot.has(cle)) return parSpot.get(cle);
  let l = await insister(() => demanderPhotos(s.coord, 1500, 50));
  l = l.map(x => ({ ...x, ecart: Math.round(distance(x.coord, s.coord)) })).filter(x => x.ecart <= 1600).sort((a, b) => a.ecart - b.ecart).slice(0, max); parSpot.set(cle, l); return l;
}
export async function photosJour(e, max = 6) {
  const d = cumul(e.coords), total = d.at(-1), pts = []; for (let m = Math.min(1500, total / 2); m < total; m += 4000) pts.push(e.coords[d.findIndex(x => x >= m)]);
  const trouvees = new Map();
  for (const p of pts.slice(0, 6)) {
    try { for (const x of await demanderPhotos(p, 2200, 40)) trouvees.set(x.page, x); } catch (e) { if (e.occupe) break; /* photos facultatives */ }
  }
  const ligne = echantillon(e.coords.map(c => c.slice(0, 2)), 120), l = [...trouvees.values()].map(x => ({ ...x, ecart: Math.min(...ligne.map(q => distance(q, x.coord))) })).filter(x => x.ecart < 700).sort((a, b) => a.ecart - b.ecart), out = [];
  for (const x of l) { if (out.some(y => distance(x.coord, y.coord) < 700)) continue; out.push(x); if (out.length === max) break; }
  return out;
}
// Sans nom ni lieu connu autour, pas de lien : une recherche « point de vue » ne montrerait pas le bon endroit.
export const imagesEnLigne = s => (s.images ? `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(s.images)}` : null);
// Refuges et cabanes proches du chemin : autant de solutions de repli.
export function refugesAutour(t, lieux) {
  const pris = new Set(t.etapes.flatMap(e => e.points.map(p => p.id))), out = [];
  t.etapes.forEach((e, i) => {
    const l = e.coords.map(c => c.slice(0, 2)), b = [Math.min(...l.map(p => p[0])) - .035, Math.min(...l.map(p => p[1])) - .025, Math.max(...l.map(p => p[0])) + .035, Math.max(...l.map(p => p[1])) + .025];
    out.push(...lieux.filter(p => ['refuge', 'cabane', 'gite'].includes(p.type) && abrite(p) && !pris.has(p.id) && p.coord[0] > b[0] && p.coord[0] < b[2] && p.coord[1] > b[1] && p.coord[1] < b[3]).map(p => ({ ...p, jour: i + 1, ecart: Math.round(distanceLigne(p.coord, l)) })).filter(p => p.ecart < 2500).sort((a, b2) => a.ecart - b2.ecart).slice(0, 4).filter(p => { pris.add(p.id); return true; }));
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
