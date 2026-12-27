// Ajouté seulement à la version d'essai fabriquée sur GitHub, jamais à celle qu'on installe. Il ouvre un séjour inventé, lance le suivi et note ce qui se passe, écran allumé puis app en arrière-plan.
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import sejour from './sejour.json';
const vu = { quand: new Date().toISOString(), adresse: location.href, sur: isSecureContext, outils: { caches: !!globalThis.caches, indexedDB: !!globalThis.indexedDB, partage: !!navigator.share, ecranAllume: !!navigator.wakeLock, relais: !!navigator.serviceWorker }, erreurs: [], etats: [] };
const ecrire = () => Filesystem.writeFile({ path: 'essai.json', data: JSON.stringify(vu), directory: Directory.Data, encoding: Encoding.UTF8 }).catch(e => { vu.erreurs.push(`écriture : ${e.message}`); });
addEventListener('error', e => { vu.erreurs.push(`${e.message} ${e.filename || ''}`); }); addEventListener('unhandledrejection', e => { vu.erreurs.push(`promesse : ${e.reason?.message || e.reason}`); });
addEventListener('securitypolicyviolation', e => { vu.erreurs.push(`règle de sécurité : ${e.violatedDirective} ${e.blockedURI}`); });
const attendre = ms => new Promise(ok => setTimeout(ok, ms));
async function reserve() { // La réserve hors réseau marche-t-elle dans l'application ?
  try { const u = 'https://exemple.invalid/essai.png', c = await caches.open('essai'); await c.put(u, new Response(new Blob([new Uint8Array(9)]))); vu.reserve = (await (await caches.match(u)).blob()).size === 9; await caches.delete('essai'); } catch (e) { vu.reserve = `${e.name} : ${e.message}`; }
}
const garder = () => new Promise((ok, non) => { const r = indexedDB.open('sejours', 1); r.onupgradeneeded = () => r.result.createObjectStore('sejours', { keyPath: 'id' }); r.onerror = () => non(r.error); r.onsuccess = () => { const t = r.result.transaction('sejours', 'readwrite'); t.objectStore('sejours').put(sejour); t.oncomplete = ok; t.onerror = () => non(t.error); }; });
async function aller() {
  await reserve(); vu.police = document.fonts.check('16px "Mona Sans Variable"'); vu.titre = document.querySelector('h1')?.textContent; await ecrire();
  if (!localStorage.getItem('essai')) { await attendre(9000); await garder(); localStorage.setItem('essai', '1'); localStorage.setItem('pm-criteres', JSON.stringify(sejour.criteres)); localStorage.setItem('pm-ou', JSON.stringify({ vue: 'fiche', id: sejour.id, i: 0 })); location.reload(); return; }
  await attendre(5000); document.querySelector('#ma-position').click(); let avant = '';
  // Chaque changement affiché est noté, avec l'état de l'écran à ce moment-là : c'est la preuve que le suivi continue en arrière-plan.
  const noter = () => { const e = document.querySelector('.etat')?.textContent || ''; if (e === avant) return; avant = e; vu.etats.push({ h: new Date().toISOString().slice(11, 19), cache: document.hidden, etat: e, message: document.querySelector('#toast')?.textContent || '' }); ecrire(); };
  new MutationObserver(noter).observe(document.querySelector('#terrain'), { childList: true, subtree: true, characterData: true }); noter();
}
aller().catch(e => { vu.erreurs.push(`essai : ${e.message}`); ecrire(); });
