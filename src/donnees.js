// Ce que l'app garde sur cet appareil : le télécharger, ou tout effacer. Jamais de clé ni de lien secret dans le fichier exporté.
import { lister, vider } from './stock.js';
import { ecrire, lireStock } from './stockage.js';
const SECRETS = ['pm-cle', 'pm-ign', 'pm-cles', 'pm-partage', 'pm-invitation', 'pm-range', 'pm-moi'];
const cles = s => { try { return Object.keys(s).filter(k => k.startsWith('pm-')); } catch { return []; } };
export async function mesDonnees() {
  const reglages = Object.fromEntries(cles(localStorage).filter(k => !SECRETS.includes(k)).map(k => { const v = lireStock(localStorage, k); try { return [k.slice(3), JSON.parse(v)]; } catch { return [k.slice(3), v]; } }));
  return JSON.stringify({ fait: new Date().toISOString(), reglages, sejours: (await lister()).map(({ groupe, compte, ...s }) => ({ ...s, ...(groupe ? { groupe: { nom: groupe.nom } } : {}) })) }, null, 1);
}
// Les fichiers de l'app elle-même restent : elle doit s'ouvrir encore, même sans réseau.
export async function toutEffacer() {
  await vider(); for (const s of [localStorage, sessionStorage]) for (const k of cles(s)) ecrire(s, k, null);
  if (globalThis.caches) for (const k of await caches.keys().catch(() => [])) if (!k.startsWith('app-')) await caches.delete(k).catch(() => {});
}
