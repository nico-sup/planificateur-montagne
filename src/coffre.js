// Chiffrement de bout en bout du groupe. La clé naît sur le téléphone de la personne qui crée le groupe et ne voyage que dans les liens,
// après le « # » : ni le serveur, ni le site ne la reçoivent. Le serveur ne garde que des octets illisibles.
import { ecrire, lireStock } from './stockage.js';
const clair = t => Object.assign(new Error(t), { clair: true }), subtil = () => { const s = globalThis.crypto?.subtle; if (!s) throw clair('Ce navigateur ne sait pas chiffrer. Mets-le à jour, ou ouvre l’app en https.'); return s; };
export const vers64 = o => { let s = ''; for (let i = 0; i < o.length; i += 8192) s += String.fromCharCode(...o.subarray(i, i + 8192)); return btoa(s); };
export const depuis64url = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
export const estCle = c => /^[\w-]{22}$/.test(c || '');
const importees = new Map(), importer = cle => { if (!estCle(cle)) throw clair('Il manque la clé du groupe. Rouvre le lien d’invitation sur cet appareil.'); if (!importees.has(cle)) importees.set(cle, subtil().importKey('raw', depuis64url(cle), 'AES-GCM', false, ['encrypt', 'decrypt'])); return importees.get(cle); };
const lieu = c => new TextEncoder().encode(c);
// `contexte` lie le contenu à sa place : une position ne peut pas être recopiée sous le nom d'une autre personne.
export async function fermer(cle, contexte, octets) { const k = await importer(cle), iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await subtil().encrypt({ name: 'AES-GCM', iv, additionalData: lieu(contexte) }, k, octets)), o = new Uint8Array(12 + c.length); o.set(iv); o.set(c, 12); return o; }
export async function ouvrir(cle, contexte, octets) { const k = await importer(cle); try { return new Uint8Array(await subtil().decrypt({ name: 'AES-GCM', iv: octets.subarray(0, 12), additionalData: lieu(contexte) }, k, octets.subarray(12))); } catch { throw clair('Ce contenu ne s’ouvre pas avec ta clé. Demande un nouveau lien.'); } }
export const fermerJson = (cle, contexte, x) => fermer(cle, contexte, new TextEncoder().encode(JSON.stringify(x)));
export const ouvrirJson = async (cle, contexte, o) => JSON.parse(new TextDecoder().decode(await ouvrir(cle, contexte, o)));
// Les clés de mes groupes, sur cet appareil seulement. `durable: false` : la clé d'un proche reste en mémoire, son lien la porte déjà.
export function trousseau(stock = globalThis.localStorage) {
  const vive = new Map(), lireTout = () => { try { return JSON.parse(lireStock(stock, 'pm-cles')) || {}; } catch { return {}; } }, garder = o => ecrire(stock, 'pm-cles', Object.keys(o).length ? JSON.stringify(o) : null);
  return { lire: id => vive.get(id) || lireTout()[id] || null, noter: (id, cle, durable = true) => { if (!estCle(cle)) return; vive.set(id, cle); if (durable) garder({ ...lireTout(), [id]: cle }); }, oublier: id => { vive.delete(id); const o = lireTout(); delete o[id]; garder(o); } };
}
