// Chiffrement des conversations de prêt, d'un téléphone à l'autre. Rien n'est inventé : P-256, HKDF et AES-GCM du système, comme dans coffre.js.
// La clé privée naît sur le téléphone, ne peut pas en être extraite et ne part jamais. Changer de téléphone, c'est donc perdre ses conversations.
// Limite connue : une clé volée sur un téléphone ouvre les messages encore gardés avec elle. C'est pourquoi ils s'effacent au bout de 30 jours.
const clair = t => Object.assign(new Error(t), { clair: true }), s = () => { const x = globalThis.crypto?.subtle; if (!x) throw clair('Ce téléphone ne sait pas chiffrer. Mets-le à jour.'); return x; };
const EC = { name: 'ECDH', namedCurve: 'P-256' }, enc = t => new TextEncoder().encode(t), coller = (...l) => { const o = new Uint8Array(l.reduce((a, x) => a + x.length, 0)); let i = 0; for (const x of l) { o.set(x, i); i += x.length; } return o; };
export async function nouvellePaire() { const p = await s().generateKey(EC, false, ['deriveBits']); return { privee: p.privateKey, publique: new Uint8Array(await s().exportKey('raw', p.publicKey)) }; }
// La clé d'une conversation dépend des deux téléphones et de la conversation : elle ne s'ouvre nulle part ailleurs.
export async function cleCommune(privee, autre, moi, contexte) {
  if (!(autre instanceof Uint8Array) || autre.length !== 65) throw clair('La clé de cette personne est illisible.');
  let pub; try { pub = await s().importKey('raw', autre, EC, false, []); } catch { throw clair('La clé de cette personne est illisible.'); }
  const brut = await s().deriveBits({ name: 'ECDH', public: pub }, privee, 256), hk = await s().importKey('raw', brut, 'HKDF', false, ['deriveKey']), [x, y] = ordre(moi, autre);
  return s().deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: enc(contexte), info: coller(enc('pret-v1|'), x, y) }, hk, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
const ordre = (a, b) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] < b[i] ? [a, b] : [b, a]; return [a, b]; };
// Rempli jusqu'au multiple de 256 : la taille ne trahit pas un « oui » ou un « non ».
export async function fermerTexte(cle, contexte, x) { const t = enc(JSON.stringify(x)), plein = new Uint8Array(Math.ceil((t.length + 2) / 256) * 256); new DataView(plein.buffer).setUint16(0, t.length); plein.set(t, 2); const iv = crypto.getRandomValues(new Uint8Array(12)); return coller(iv, new Uint8Array(await s().encrypt({ name: 'AES-GCM', iv, additionalData: enc(contexte) }, cle, plein))); }
export async function ouvrirTexte(cle, contexte, o) { try { const p = new Uint8Array(await s().decrypt({ name: 'AES-GCM', iv: o.subarray(0, 12), additionalData: enc(contexte) }, cle, o.subarray(12))); return JSON.parse(new TextDecoder().decode(p.subarray(2, 2 + new DataView(p.buffer).getUint16(0)))); } catch { throw clair('Ce message ne s’ouvre pas sur ce téléphone.'); } }
// Un signalement n'est lisible que par la personne qui modère : une clé jetable, puis la clé publique de la modération.
export async function sceller(moderation, contexte, x) { const p = await nouvellePaire(); return coller(p.publique, await fermerTexte(await cleCommune(p.privee, moderation, p.publique, contexte), contexte, x)); }
export async function desceller(privee, publique, contexte, o) { return ouvrirTexte(await cleCommune(privee, o.slice(0, 65), publique, contexte), contexte, o.subarray(65)); }
// Douze chiffres identiques sur les deux téléphones : lus de vive voix à la remise, ils prouvent que personne ne s'est glissé au milieu.
export async function codeCommun(a, b) { const h = new Uint8Array(await s().digest('SHA-256', coller(enc('pret-code|'), ...ordre(a, b)))); return [0, 4, 8].map(i => String(new DataView(h.buffer).getUint32(i) % 10000).padStart(4, '0')).join(' '); }
// Les clés de ce téléphone. IndexedDB garde une clé sans jamais en montrer le contenu.
export function trousseauPret(nom = 'pm-pret') {
  if (!globalThis.indexedDB) { const m = new Map(); return { lire: async k => m.get(k) ?? null, garder: async (k, v) => { m.set(k, v); }, oublier: async k => { m.delete(k); }, vider: async () => m.clear() }; }
  let base; const ouvrir = () => (base ??= new Promise((ok, non) => { const r = indexedDB.open(nom, 1); r.onupgradeneeded = () => r.result.createObjectStore('cles'); r.onsuccess = () => ok(r.result); r.onerror = () => { base = null; non(r.error); }; }));
  const faire = async (mode, f) => { const b = await ouvrir(); return new Promise((ok, non) => { const t = b.transaction('cles', mode), r = f(t.objectStore('cles')); t.oncomplete = () => ok(r.result ?? null); t.onabort = t.onerror = () => non(t.error); }); };
  return { lire: k => faire('readonly', o => o.get(k)), garder: (k, v) => faire('readwrite', o => o.put(v, k)), oublier: k => faire('readwrite', o => o.delete(k)), vider: () => faire('readwrite', o => o.clear()) };
}
