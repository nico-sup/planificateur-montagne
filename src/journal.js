// « Mes activités » : toutes les journées marchées, tous séjours confondus. Une activité vit dans son séjour, avec un double ici : ni un séjour supprimé, ni un séjour réécrit par une ancienne copie ne la fait perdre.
import { ouvrirBase } from './base.js';
import { uidGarde } from './mien.js';
import { cleActivite, retirerCopie, salir } from './sauvegarde.js';
import { ecrire, lireStock } from './stockage.js';
const memoire = new Map();
const faire = ouvrirBase('activites', 'activites', { cle: 'id' }), SECOURS = 'pm-journal-secours';
// Si la base refuse, l'activité attend dans le petit stockage, et rejoint la base dès qu'elle remarche : « Terminer » ne perd jamais une sortie.
const enAttente = () => { try { const l = JSON.parse(lireStock(globalThis.localStorage, SECOURS)); return Array.isArray(l) ? l : []; } catch { return []; } }, noterAttente = l => ecrire(globalThis.localStorage, SECOURS, l.length ? JSON.stringify(l) : null);
const ecrireBase = a => faire('readwrite', o => o.put(a)), sansAttente = id => { const l = enAttente(); if (l.some(a => a.id === id)) noterAttente(l.filter(a => a.id !== id)); };
const toutes = async () => {
  const attend = enAttente(); let l; try { l = await faire('readonly', o => o.getAll()); } catch { l = [...memoire.values()]; }
  for (const a of attend) { try { await ecrireBase(a); sansAttente(a.id); } catch { break; } }
  return attend.length ? [...l.filter(a => !attend.some(b => b.id === a.id)), ...attend] : l;
};
const aMoi = a => !a.compte || a.compte === uidGarde();
async function poser(a) { memoire.set(a.id, a); salir(cleActivite(a.id)); try { await ecrireBase(a); sansAttente(a.id); return true; } catch { return noterAttente([...enAttente().filter(b => b.id !== a.id), a]); } }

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
export async function retirer(id) { retirerCopie(cleActivite(id)); memoire.delete(id); sansAttente(id); try { await faire('readwrite', o => o.delete(id)); } catch { /* déjà absente */ } }
export async function viderJournal() { memoire.clear(); noterAttente([]); try { await faire('readwrite', o => o.clear()); } catch { /* rien à effacer */ } }
export async function effacerMiennes() { for (const a of await lireApart()) await retirer(a.id); }
export async function adopterJournal(uid) { for (const a of await toutes()) if (!a.compte) await poser({ ...a, compte: uid }); }
export async function rendreJournal(uid) { for (const a of await toutes()) if (a.compte === uid) await poser({ ...a, compte: undefined }); }
