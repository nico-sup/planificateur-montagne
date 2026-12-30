// Séjours gardés sur l'appareil (IndexedDB), avec repli en mémoire si le navigateur l'interdit.
import { oublierCarte } from './horsreseau.js';
import { enCours } from './sejour.js';
import { uidGarde } from './mien.js';
import { plier } from './collection.js';
import { adopterJournal, detacher, rendreJournal, viderJournal } from './journal.js';
let base = null; const memoire = new Map();
const ouvrir = () => base ??= new Promise((ok, non) => { const r = indexedDB.open('sejours', 1); r.onupgradeneeded = () => r.result.createObjectStore('sejours', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => non(r.error); });
const faire = async (mode, f) => { const d = await ouvrir(); return new Promise((ok, non) => { const t = d.transaction('sejours', mode), r = f(t.objectStore('sejours')); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => non(t.error); }); };
const arrondi = v => Math.round(v * 1e5) / 1e5;
// Allégé : ni étiquettes de tronçon, ni décimales inutiles.
const allegerTrace = l => l.map(c => [arrondi(c[0]), arrondi(c[1]), Math.round(c[2])]);
export const alleger = p => ({ ...p, ...(p.planB ? { planB: p.planB.map(j => j.map(b => ({ ...b, coords: allegerTrace(b.coords) }))) } : {}), etapes: p.etapes.map(({ segments, chemin, ...e }) => ({ ...e, coords: allegerTrace(e.coords) })) });
// Un séjour sans compte a été créé avant la connexion : le premier compte ouvert ici le reprend.
const aMoi = s => !s?.compte || s.compte === uidGarde(), tous = async () => { try { return await faire('readonly', o => o.getAll()); } catch { return [...memoire.values()]; } };
export const idsGardes = async () => new Set((await tous()).map(s => s.id));
export const sansCompte = async () => (await tous()).filter(s => !s.compte).length;
export async function adopter(uid) { await adopterJournal(uid); for (const s of await tous()) if (!s.compte) { const x = { ...s, compte: uid }; memoire.set(s.id, x); try { await faire('readwrite', o => o.put(x)); } catch { /* gardé en mémoire */ } } }
// Un invité s'en va : ses séjours restent sur le téléphone sans propriétaire, détachés de leur groupe. Le prochain compte ouvert ici les reprend.
export async function rendre(uid) { if (!uid) return; await rendreJournal(uid); for (const s of await tous()) if (s.compte === uid) { const { compte, groupe, ...x } = s; memoire.set(s.id, x); try { await faire('readwrite', o => o.put(x)); } catch { /* gardé en mémoire */ } } }
export async function garder(s) { const x = { ...s, compte: uidGarde(), props: s.props.map(alleger) }; memoire.set(s.id, x); try { await faire('readwrite', o => o.put(x)); } catch { return false; } menage(); return true; }
export async function lister() { return (await tous()).filter(aMoi).sort((a, b) => b.id - a.id); }
export async function lire(id) { let s; try { s = await faire('readonly', o => o.get(id)); } catch { /* mémoire seule */ } s ||= memoire.get(id); return s && aMoi(s) ? s : null; }
// Ce qui a été marché reste dans la collection et dans « Mes activités », même sans le séjour.
export async function oublier(id) { const s = await lire(id); if (s) try { plier(s); } catch { /* séjour ancien ou abîmé : on l'efface quand même */ } if (s?.activites) await detacher(s); memoire.delete(id); oublierCarte(id); try { await faire('readwrite', o => o.delete(id)); } catch { /* déjà absent */ } }
export async function vider() { await viderJournal(); memoire.clear(); try { await faire('readwrite', o => o.clear()); } catch { /* rien à effacer */ } }
// Au-delà de 40 recherches, les plus anciennes s'effacent, jamais les favoris, les séjours réalisés, gardés hors ligne ou en cours.
async function menage() { const l = (await lister()).filter(s => !s.favori && !s.fait && !s.marche && !s.activites && !s.groupe && !Object.keys(s.pret || {}).length && enCours()?.id !== s.id); for (const s of l.slice(40)) await oublier(s.id); }
