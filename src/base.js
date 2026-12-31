// Une petite base du téléphone (IndexedDB) qui se relève toute seule.
// Sur iPhone, une app restée longtemps en arrière-plan peut perdre le lien avec sa base : tout échoue alors jusqu'à la fermeture de l'app. Ici, un échec rouvre la base et recommence une fois. Une base qui ne répond pas compte comme un échec.
const borner = (p, ms) => { let m; return Promise.race([p, new Promise((_, non) => { m = setTimeout(() => non(new Error('timeout')), ms); })]).finally(() => clearTimeout(m)); };
export function ouvrirBase(nom, magasin, { cle = null, attente = 6000 } = {}) {
  let base = null;
  const ouvrir = () => base ??= new Promise((ok, non) => { const r = indexedDB.open(nom, 1); r.onupgradeneeded = () => r.result.createObjectStore(magasin, cle ? { keyPath: cle } : undefined); r.onsuccess = () => { const d = r.result; d.onclose = () => { base = null; }; ok(d); }; r.onerror = () => non(r.error); });
  const essai = async (mode, f) => { const d = await ouvrir(); return new Promise((ok, non) => { const t = d.transaction(magasin, mode), r = f(t.objectStore(magasin)); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => non(t.error); }); };
  return async (mode, f) => { if (!globalThis.indexedDB) throw new Error('indexedDB'); try { return await borner(essai(mode, f), attente); } catch { const d = base; base = null; d?.then(x => x.close()).catch(() => {}); return borner(essai(mode, f), attente); } };
}
