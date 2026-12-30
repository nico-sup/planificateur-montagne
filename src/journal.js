// « Mes activités » : toutes les journées marchées, tous séjours confondus. Une activité vit dans son séjour, avec un double ici : ni un séjour supprimé, ni un séjour réécrit par une ancienne copie ne la fait perdre.
import { uidGarde } from './mien.js';
let base = null; const memoire = new Map();
const ouvrir = () => base ??= new Promise((ok, non) => { const r = indexedDB.open('activites', 1); r.onupgradeneeded = () => r.result.createObjectStore('activites', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => non(r.error); });
const faire = async (mode, f) => { const d = await ouvrir(); return new Promise((ok, non) => { const t = d.transaction('activites', mode), r = f(t.objectStore('activites')); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => non(t.error); }); };
const toutes = async () => { try { return await faire('readonly', o => o.getAll()); } catch { return [...memoire.values()]; } };
const aMoi = a => !a.compte || a.compte === uidGarde();
async function poser(a) { memoire.set(a.id, a); try { await faire('readwrite', o => o.put(a)); return true; } catch { return false; } }

// Une activité avec de quoi la relire sans son séjour. `id` : l'instant du départ.
export const fiche = (s, nom, x) => { const t = s.props?.find(p => p.nom === nom), e = t?.etapes[x.j]; return { id: x.id, sejour: s.id, nom, jours: t?.etapes.length || 1, titre: e?.titre || '', prevu: e ? { km: e.km, dplus: e.dplus } : null, x }; };
export const duSejour = s => Object.entries(s.activites || {}).flatMap(([nom, l]) => l.map(x => fiche(s, nom, x)));
// Celles des séjours, puis celles gardées à part, sans doublon, la plus récente en premier.
export function rassembler(sejours, apart = []) {
  const vues = new Map(); for (const a of sejours.flatMap(duSejour)) vues.set(a.id, { ...a, present: true }); for (const a of apart) if (!vues.has(a.id)) vues.set(a.id, { ...a, present: false });
  return [...vues.values()].sort((a, b) => b.x.debut - a.x.debut);
}
export const saine = a => Number.isFinite(a?.id) && typeof a.nom === 'string' && Number.isFinite(a.x?.debut) && Number.isFinite(a.x.km) && Number.isFinite(a.x.j) && Array.isArray(a.x.pts) && a.x.pts.every(p => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]));
export const garderApart = a => poser({ ...a, present: undefined, compte: uidGarde() });
// Le séjour va disparaître : ses activités restent. Rend faux si le téléphone refuse d'écrire.
export async function detacher(s) { let ok = true; for (const a of duSejour(s)) ok = await poser({ ...a, compte: s.compte ?? uidGarde() }) && ok; return ok; }
// Les activités d'avant ce double en reçoivent un.
export async function doubler(sejours) { const ici = new Set((await lireApart()).map(a => a.id)); for (const a of sejours.flatMap(duSejour)) if (!ici.has(a.id)) await garderApart(a); }
export const lireApart = async () => (await toutes()).filter(aMoi);
export async function retirer(id) { memoire.delete(id); try { await faire('readwrite', o => o.delete(id)); } catch { /* déjà absente */ } }
export async function viderJournal() { memoire.clear(); try { await faire('readwrite', o => o.clear()); } catch { /* rien à effacer */ } }
export async function effacerMiennes() { for (const a of await lireApart()) await retirer(a.id); }
export async function adopterJournal(uid) { for (const a of await toutes()) if (!a.compte) await poser({ ...a, compte: uid }); }
export async function rendreJournal(uid) { for (const a of await toutes()) if (a.compte === uid) await poser({ ...a, compte: undefined }); }
