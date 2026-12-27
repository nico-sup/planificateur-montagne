// Séjours gardés sur l'appareil (IndexedDB), avec repli en mémoire si le navigateur l'interdit.
import { oublierCarte } from './horsreseau.js';
import { enCours } from './sejour.js';
let base = null; const memoire = new Map();
const ouvrir = () => base ??= new Promise((ok, non) => { const r = indexedDB.open('sejours', 1); r.onupgradeneeded = () => r.result.createObjectStore('sejours', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => non(r.error); });
const faire = async (mode, f) => { const d = await ouvrir(); return new Promise((ok, non) => { const t = d.transaction('sejours', mode), r = f(t.objectStore('sejours')); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => non(t.error); }); };
const arrondi = v => Math.round(v * 1e5) / 1e5;
// Allégé : ni étiquettes de tronçon, ni décimales inutiles.
const allegerTrace = l => l.map(c => [arrondi(c[0]), arrondi(c[1]), Math.round(c[2])]);
export const alleger = p => ({ ...p, ...(p.planB ? { planB: p.planB.map(j => j.map(b => ({ ...b, coords: allegerTrace(b.coords) }))) } : {}), etapes: p.etapes.map(({ segments, chemin, ...e }) => ({ ...e, coords: allegerTrace(e.coords) })) });
export async function garder(s) { const x = { ...s, props: s.props.map(alleger) }; memoire.set(s.id, x); try { await faire('readwrite', o => o.put(x)); } catch { return false; } menage(); return true; }
export async function lister() { let l; try { l = await faire('readonly', o => o.getAll()); } catch { l = [...memoire.values()]; } return l.sort((a, b) => b.id - a.id); }
export async function lire(id) { try { return await faire('readonly', o => o.get(id)) || memoire.get(id) || null; } catch { return memoire.get(id) || null; } }
export async function oublier(id) { memoire.delete(id); oublierCarte(id); try { await faire('readwrite', o => o.delete(id)); } catch { /* déjà absent */ } }
export async function vider() { memoire.clear(); try { await faire('readwrite', o => o.clear()); } catch { /* rien à effacer */ } }
// Au-delà de 40 recherches, les plus anciennes s'effacent, jamais les favoris, les séjours réalisés, gardés hors ligne ou en cours.
async function menage() { const l = (await lister()).filter(s => !s.favori && !s.fait && !Object.keys(s.pret || {}).length && enCours()?.id !== s.id); for (const s of l.slice(40)) await oublier(s.id); }
