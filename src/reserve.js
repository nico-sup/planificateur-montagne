// Moins de réseau : ce qui a déjà été vu sur la carte, les photos et leurs légendes restent sur l'appareil, et servent quand ça ne capte plus.
// Rien n'est téléchargé d'avance ici : seulement ce que la personne a regardé, comme le demandent les serveurs de cartes gratuits.
// Jamais la météo ni les bulletins : ils vieillissent, et gardent leur propre heure de lecture avec le séjour.
export const VUES = 'vues-v1', PHOTOS = 'photos-v1', REPONSES = 'reponses-v1', JOUR = 864e5;
const MAX = { [VUES]: 1200, [PHOTOS]: 300, [REPONSES]: 200 }; // environ 50 Mo de cartes et 10 Mo de photos au plus
// ---- Le réseau est-il faible ? ----
// Safari ne le dit pas : on regarde ce que l'app vient de recevoir. Le plus rapide des derniers fichiers compte, pour ne pas confondre un serveur lent avec un réseau lent.
let mesures = [], echecs = []; const RECENT = 12e4, LENT = 15; // Ko par seconde
export function noterReseau(octets, ms, t = Date.now()) { echecs = []; if (octets >= 6000) mesures = [...mesures, { t, v: octets / Math.max(1, ms) }].slice(-5); }
// Un seul serveur en panne ne fait pas un réseau faible : il faut des échecs chez deux serveurs différents, sans rien reçu entre-temps.
export function noterPanne(u, t = Date.now()) { echecs = [...echecs, { t, chez: new URL(u).host }].slice(-6); }
export const horsLigne = () => globalThis.navigator?.onLine === false;
export function reseauFaible(t = Date.now()) {
  const c = globalThis.navigator?.connection; if (horsLigne() || c?.saveData || /2g|3g/.test(c?.effectiveType || '')) return true;
  const l = mesures.filter(x => t - x.t < RECENT); const e = echecs.filter(x => t - x.t < RECENT); return (e.length >= 3 && new Set(e.map(x => x.chez)).size > 1) || (l.length >= 3 && Math.max(...l.map(x => x.v)) < LENT);
}
globalThis.addEventListener?.('online', () => { mesures = []; echecs = []; });
// ---- Garder et relire ----
const ouvrir = async nom => { try { return await caches.open(nom); } catch { return null; } };
const comptes = new Map();
async function ranger(nom, u, corps, type) {
  const c = await ouvrir(nom); if (!c) return; try {
    await c.put(u, new Response(corps, { headers: { 'content-type': type || 'application/octet-stream', 'x-le': String(Date.now()) } }));
    // Les plus anciens partent d'abord. On compte de temps en temps seulement : lire toute la liste coûte cher.
    const n = (comptes.get(nom) ?? 24) + 1; comptes.set(nom, n % 25); if (n >= 25) { const l = await c.keys(); for (const k of l.slice(0, Math.max(0, l.length - MAX[nom]))) await c.delete(k); }
  } catch { /* plus de place : l'app marche sans cette réserve */ }
}
const pause = ms => new Promise(ok => setTimeout(ok, ms));
// Une demande qui abandonne au bout de `delai`, ou dès que `arret` est levé. Le corps est lu ici : c'est souvent lui qui traîne.
async function demander(u, lire, { delai, arret }) {
  const stop = new AbortController(), fin = () => stop.abort(), m = setTimeout(fin, delai), debut = Date.now(); if (arret?.aborted) fin(); arret?.addEventListener('abort', fin, { once: true });
  try { const r = await fetch(u, { signal: stop.signal }), x = await lire(r); if (r.ok) noterReseau(x.size ?? x.length ?? 0, Date.now() - debut); return { r, x }; }
  catch (e) { if (!arret?.aborted) noterPanne(u); throw e; } finally { clearTimeout(m); arret?.removeEventListener('abort', fin); }
}
// Une image, de l'appareil d'abord. Trop vieille, elle est redemandée ; sans réponse, l'ancienne sert encore. `prepare` : cherche aussi dans les cartes préparées pour un séjour.
export async function image(u, { nom = VUES, jours = 30, arret = null, prepare = false, essais = 2, delai = 25000 } = {}) {
  let g = null; try { g = await (prepare ? caches.match(u) : (await caches.open(nom)).match(u)); } catch { /* pas de réserve */ }
  const le = g && +g.headers.get('x-le'); if (g && (!le || Date.now() - le < jours * JOUR || reseauFaible())) return g.blob();
  for (let k = 1; ; k++) try {
    const { r, x } = await demander(u, q => q.blob(), { delai, arret }); if (!r.ok) throw Object.assign(new Error(`image : erreur ${r.status}`), { status: r.status }); ranger(nom, u, x, x.type); return x;
  } catch (e) { if (arret?.aborted) throw e; if (g) return g.blob(); if (k >= essais || horsLigne() || (e.status >= 400 && e.status < 500 && e.status !== 429)) throw e; await pause(1500 * k + Math.random() * 800); if (arret?.aborted) throw e; }
}
// Une réponse qui ne change presque jamais (légendes de photos, commune d'un lieu). `bonne` refuse ce qui ne doit pas être gardé : une panne n'entre jamais dans la réserve.
export async function reponse(u, { jours = 30, delai = 15000, bonne = () => true } = {}) {
  const a = String(u), c = await ouvrir(REPONSES), g = await c?.match(a).catch(() => null); if (g && (Date.now() - g.headers.get('x-le') < jours * JOUR || horsLigne())) return { ok: true, status: 200, j: await g.json() };
  try { const { r, x } = await demander(a, q => q.text(), { delai }); let j = null; try { j = JSON.parse(x); } catch { /* page d'erreur */ } if (r.ok && j && bonne(j)) ranger(REPONSES, a, x, 'application/json'); else if (g) return { ok: true, status: 200, j: await g.json() }; return { ok: r.ok && !!j, status: r.status, j }; }
  catch (e) { if (g) return { ok: true, status: 200, j: await g.json() }; throw e; }
}
// ---- Les photos à l'écran ----
// 330 points de large au lieu de 500 : moins de la moitié du poids. Les séjours déjà enregistrés ont l'ancienne adresse.
export const LARGEUR = 330, legere = u => String(u).replace(/\/500px-/, `/${LARGEUR}px-`);
const vues = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(l => { for (const x of l) if (x.isIntersecting) { vues.unobserve(x.target); x.target.charger?.(); } }, { rootMargin: '250px' });
export const quandVu = (e, f) => { e.charger = f; if (vues) vues.observe(e); else f(); return e; };
// Pose la photo quand elle approche de l'écran. `perdue` : ce qu'il faut faire quand elle ne vient pas.
export function photo(i, u, perdue = () => {}) {
  return quandVu(i, () => image(legere(u), { nom: PHOTOS, jours: 180, essais: 3 }).then(b => { const a = URL.createObjectURL(b); i.addEventListener('load', () => URL.revokeObjectURL(a), { once: true }); i.src = a; }, perdue));
}
