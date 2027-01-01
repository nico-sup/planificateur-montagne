// Ce que l'app garde sur cet appareil : le télécharger, ou tout effacer. Jamais de clé ni de lien secret dans le fichier exporté.
import { garder, idsGardes, lister, vider } from './stock.js';
import { lireCarnet } from './collection.js';
import { garderApart, lireApart, saine } from './journal.js';
import { ecrire, lireStock } from './stockage.js';
const SECRETS = ['pm-cle', 'pm-ign', 'pm-cles', 'pm-partage', 'pm-partage-fin', 'pm-gens', 'pm-invitation', 'pm-range', 'pm-moi', 'pm-masques', 'pm-sauve'];
const cles = s => { try { return Object.keys(s).filter(k => k.startsWith('pm-')); } catch { return []; } };
export async function mesDonnees() {
  const reglages = Object.fromEntries(cles(localStorage).filter(k => !SECRETS.includes(k) && k !== 'pm-notifs-tel').map(k => { const v = lireStock(localStorage, k); try { return [k.slice(3), JSON.parse(v)]; } catch { return [k.slice(3), v]; } })); if (reglages.activite?.groupe) delete reglages.activite.groupe; // la clé de la course à plusieurs
  return JSON.stringify({ fait: new Date().toISOString(), reglages, sejours: (await lister()).map(({ groupe, compte, ...s }) => ({ ...s, ...(groupe ? { groupe: { nom: groupe.nom } } : {}) })), activites: (await lireApart()).map(({ compte, ...a }) => a) }, null, 1);
}
// Reprendre un fichier « mes données », par exemple dans une nouvelle installation. Rien de ce qui est déjà ici n'est remplacé ; le groupe et le compte ne suivent pas.
const REPRIS = ['theme', 'univers', 'mode', 'carte-vraie', 'aide', 'criteres', 'calques', 'cartes-vues', 'materiel', 'sejour'], objet = x => !!x && typeof x === 'object' && !Array.isArray(x);
const sain = s => objet(s) && Number.isFinite(s.id) && Array.isArray(s.props) && s.props.length > 0 && s.props.every(p => objet(p) && Array.isArray(p.etapes) && p.etapes.length > 0 && p.etapes.every(e => objet(e) && Array.isArray(e.coords) && e.coords.every(c => Array.isArray(c) && c.length >= 3 && c.every(Number.isFinite))));
export function lireFichier(texte) {
  let d; try { d = JSON.parse(texte); } catch { return null; }
  return objet(d) && Array.isArray(d.sejours) && objet(d.reglages) ? { sejours: d.sejours.filter(sain).map(({ groupe, compte, ...s }) => s), illisibles: d.sejours.filter(s => !sain(s)).length, activites: (Array.isArray(d.activites) ? d.activites : []).filter(saine).map(({ compte, ...a }) => a), reglages: d.reglages } : null;
}
export async function reprendreDonnees(texte) {
  const d = lireFichier(texte); if (!d) return null;
  const ici = await idsGardes(), r = { repris: 0, deja: 0, rates: d.illisibles };
  for (const s of d.sejours) { if (ici.has(s.id)) { r.deja++; continue; } ici.add(s.id); if (await garder(s)) r.repris++; else r.rates++; }
  const notees = new Set((await lireApart()).map(a => a.id)); for (const a of d.activites) if (!notees.has(a.id)) await garderApart(a);
  for (const k of REPRIS) { const v = d.reglages[k]; if (v == null || lireStock(localStorage, `pm-${k}`) != null) continue; if (k === 'sejour' && !ici.has(v.id)) continue; ecrire(localStorage, `pm-${k}`, typeof v === 'string' ? v : JSON.stringify(v)); }
  // Les cartes gagnées avec des séjours supprimés depuis.
  const vieux = Array.isArray(d.reglages.carnet) ? d.reglages.carnet.filter(objet) : [], miens = lireCarnet(), cle = x => `${x.sejour}|${x.debut}|${x.date}`, vus = new Set(miens.map(cle)), neufs = vieux.filter(x => !vus.has(cle(x)));
  if (neufs.length) ecrire(localStorage, 'pm-carnet', JSON.stringify([...miens, ...neufs]));
  return r;
}
// Les fichiers de l'app elle-même restent : elle doit s'ouvrir encore, même sans réseau.
export async function toutEffacer() {
  await vider(); for (const s of [localStorage, sessionStorage]) for (const k of cles(s)) ecrire(s, k, null);
  if (globalThis.caches) for (const k of await caches.keys().catch(() => [])) if (!k.startsWith('app-')) await caches.delete(k).catch(() => {});
}
