// Le séjour en cours. Tant qu'il dure, l'app reste sur lui : ni mise à jour, ni déconnexion, ni ménage, et elle s'ouvre depuis le téléphone sans attendre le réseau.
import { dureeSejour } from './calendrier.js';
import { ecrire, lireStock } from './stockage.js';
import { natif } from './natif.js';
const CLE = 'pm-sejour', FINI = 'pm-sejour-fini', RELAIS = 'https://sejour.invalid/etat', JOUR = 864e5;
export const aujourdhui = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }; // le jour du téléphone, pas celui de Londres
export const ajouterJours = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * JOUR).toISOString().slice(0, 10);
const lire = k => { try { return JSON.parse(lireStock(localStorage, k)); } catch { return null; } };
// Un jour de marge après l'arrivée prévue : un retard ne coupe rien.
export const enCours = (jour = aujourdhui()) => { const x = lire(CLE); return x?.id && x.debut <= jour && jour <= ajouterJours(x.fin, 1) ? x : null; };
export const jourEnCours = (x, jour = aujourdhui()) => Math.min(x.jours, Math.max(1, Math.round((Date.parse(jour) - Date.parse(x.debut)) / JOUR) + 1));
export function commencer(s, i, jour = aujourdhui()) {
  const t = s.props[i], n = dureeSejour(t), prevu = s.criteres.date, debut = prevu && prevu <= jour && jour < ajouterJours(prevu, n) ? prevu : jour, x = { id: s.id, i, nom: t.nom, debut, fin: ajouterJours(debut, n - 1), jours: n };
  ecrire(localStorage, CLE, JSON.stringify(x)); ecrire(localStorage, FINI, null); prevenirRelais(x); return x;
}
export function terminer() { const x = lire(CLE); ecrire(localStorage, CLE, null); if (x) ecrire(localStorage, FINI, JSON.stringify(x.id)); guider(false); return prevenirRelais(null); }
// Un séjour préparé dont la date est arrivée commence tout seul, sauf si on l'a déjà terminé à la main.
export const aCommencer = (l, jour = aujourdhui()) => { const fini = lire(FINI); for (const s of l) { const d = s.criteres?.date; if (!d || s.id === fini || s.fait) continue; const i = s.props.findIndex(t => s.pret?.[t.nom]); if (i >= 0 && d <= jour && jour < ajouterJours(d, dureeSejour(s.props[i]))) return { s, i }; } return null; };
// Le guidage était ouvert : si le téléphone a fermé l'app, il reprend à la réouverture.
export const guider = oui => ecrire(localStorage, 'pm-guide', oui ? '1' : null);
export const guidait = () => lireStock(localStorage, 'pm-guide') === '1';
// Le relais hors réseau (sw.js) ne lit pas la mémoire de la page : il a sa propre copie.
async function prevenirRelais(x) {
  if (natif || !globalThis.caches) return; try { const c = await caches.open('sejour-v1'); if (x) await c.put(RELAIS, new Response(JSON.stringify({ fin: Date.parse(`${ajouterJours(x.fin, 2)}T00:00:00Z`) }))); else await c.delete(RELAIS); navigator.serviceWorker?.controller?.postMessage({ quoi: 'sejour' }); if (!x) (await navigator.serviceWorker?.getRegistration())?.update().catch(() => {}); } catch { /* sans relais, rien à prévenir */ }
}
// Tous les morceaux de l'app sont-ils bien sur l'appareil ? Le relais compte, et va chercher ce qui manque.
export async function verifierApp(delai = 30000) {
  if (natif) return { ok: true, manque: 0 }; if (!globalThis.navigator?.serviceWorker) return { ok: false, manque: -1 };
  const apres = ms => new Promise(ok => setTimeout(() => ok(null), ms)), r = await Promise.race([navigator.serviceWorker.ready, apres(6000)]); if (!r?.active) return { ok: false, manque: -1 };
  const canal = new MessageChannel(), rep = new Promise(ok => { canal.port1.onmessage = e => ok(e.data); }); r.active.postMessage({ quoi: 'verifier' }, [canal.port2]); return (await Promise.race([rep, apres(delai)])) || { ok: false, manque: -1 };
}
