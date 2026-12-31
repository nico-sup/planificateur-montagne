// Ajouté seulement à la version d'essai fabriquée sur GitHub, jamais à celle qu'on installe. Il ouvre un séjour inventé, lance le suivi et note ce qui se passe, écran allumé puis app en arrière-plan.
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { LocalNotifications } from '@capacitor/local-notifications';
import sejour from './sejour.json';
import { registerPlugin } from '@capacitor/core';
import { ouvrirJson } from '../../src/coffre.js';
const Moteur = registerPlugin('Moteur'), lireVu = () => { try { return JSON.parse(localStorage.getItem('essai-vu')); } catch { return null; } };
const vu = lireVu() || { quand: new Date().toISOString(), adresse: location.href, sur: isSecureContext, outils: { caches: !!globalThis.caches, indexedDB: !!globalThis.indexedDB, partage: !!navigator.share, ecranAllume: !!navigator.wakeLock, relais: !!navigator.serviceWorker }, erreurs: [], etats: [], alertes: [], cartes: { recues: 0, ratees: 0, exemple: '' } };
const ecrire = () => Filesystem.writeFile({ path: 'essai.json', data: JSON.stringify(vu), directory: Directory.Data, encoding: Encoding.UTF8 }).catch(e => { vu.erreurs.push(`écriture : ${e.message}`); });
addEventListener('error', e => { vu.erreurs.push(`${e.message} ${e.filename || ''}`); }); addEventListener('unhandledrejection', e => { vu.erreurs.push(`promesse : ${e.reason?.message || e.reason}`); });
addEventListener('securitypolicyviolation', e => { vu.erreurs.push(`règle de sécurité : ${e.violatedDirective} ${e.blockedURI}`); });
// Images de carte reçues ou ratées.
addEventListener('error', e => { if (e.target.tagName === 'IMG') { vu.cartes.ratees++; vu.cartes.exemple ||= e.target.src; } }, true); // « load » s'arrête au document, il n'atteint jamais la fenêtre.
document.addEventListener('load', e => { if (e.target.tagName === 'IMG' && /opentopomap|geopf|geo\.admin/.test(e.target.src)) vu.cartes.recues++; }, true);
// Ce que le téléphone affiche vraiment, pas ce que l'app croit avoir envoyé.
const releverAlertes = async () => { const { notifications } = await LocalNotifications.getDeliveredNotifications(); for (const n of notifications) if (/éloignes/.test(n.title || '') && !vu.alertes.length) { vu.alertes.push({ h: new Date().toISOString().slice(11, 19), cache: document.hidden, titre: n.title, texte: n.body }); await ecrire(); } };
const attendre = ms => new Promise(ok => setTimeout(ok, ms));
async function reserve() { // La réserve hors réseau marche-t-elle dans l'application ?
  try { const u = 'https://exemple.invalid/essai.png', c = await caches.open('essai'); await c.put(u, new Response(new Blob([new Uint8Array(9)]))); vu.reserve = (await (await caches.match(u)).blob()).size === 9; await caches.delete('essai'); } catch (e) { vu.reserve = `${e.name} : ${e.message}`; }
}
const garder = () => new Promise((ok, non) => { const r = indexedDB.open('sejours', 1); r.onupgradeneeded = () => r.result.createObjectStore('sejours', { keyPath: 'id' }); r.onerror = () => non(r.error); r.onsuccess = () => { const t = r.result.transaction('sejours', 'readwrite'); t.objectStore('sejours').put(sejour); t.oncomplete = ok; t.onerror = () => non(t.error); }; });
// App rouverte : terminer l'activité, puis comparer ce qui est rangé à ce que le moteur avait compté.
function suivreFin() {
  const finir = async () => { if (document.hidden) return; document.removeEventListener('visibilitychange', finir); try {
    { const { notifications } = await LocalNotifications.getDeliveredNotifications(), n = notifications.find(n => /éloignes/.test(n.title || '')); if (n && !vu.alertes.length) vu.alertes.push({ h: 'au retour', cache: true, titre: n.title, texte: n.body }); } // la page dormait : seul le moteur a pu l'afficher
    await attendre(4000); const m = await Moteur.etat(), l = (await Moteur.lire({ apres: 0, depuis: 0 })).lignes.trim().split('\n').map(x => x.split(';').map(Number)); vu.moteur = { km: m.km, n: m.n, lignes: l.length, trous: l.slice(1).map((x, i) => [new Date(l[i][1]).toISOString().slice(11, 19), (x[1] - l[i][1]) / 1000, l[i][1] >= vu.cacheeA ? 'cachée' : 'affichée']).sort((a, b) => b[1] - a[1]).slice(0, 5), mesuresCachee: l.filter(x => x[1] >= vu.cacheeA).length, activite: m.activite };
    document.querySelector('#fin-activite').click(); await attendre(300); document.querySelector('#oui-terminer').click(); await attendre(4000);
    vu.fin = { km: await new Promise((ok, non) => { const r = indexedDB.open('sejours'); r.onerror = () => non(r.error); r.onsuccess = () => { const b = r.result, q = b.transaction('sejours').objectStore('sejours').getAll(); q.onsuccess = () => ok(q.result.flatMap(s => Object.values(s.activites || {}).flat()).at(-1)?.km ?? null); }; }), encore: (await Moteur.etat()).activite, reste: localStorage.getItem('pm-activite') };
  } catch (e) { vu.erreurs.push(`fin : ${e.message}`); } await ecrire(); };
  document.addEventListener('visibilitychange', finir); finir();
}
async function aller() {
  await reserve(); await document.fonts.ready; vu.police = [...document.fonts].some(f => /Red Hat Text Variable/.test(f.family) && f.status === 'loaded'); vu.titre = document.querySelector('h1')?.textContent; await ecrire();
  if (!localStorage.getItem('essai')) { await attendre(9000); await garder(); localStorage.setItem('essai', '1'); localStorage.setItem('pm-criteres', JSON.stringify(sejour.criteres)); const jour = n => new Date(Date.now() + n * 864e5).toLocaleDateString('sv-SE'); /* un séjour en cours s'ouvre sans compte ni réseau */ localStorage.setItem('pm-sejour', JSON.stringify({ id: sejour.id, i: 0, nom: 'Essai', debut: jour(0), fin: jour(2), jours: 3 })); location.reload(); return; }
  const deux = localStorage.getItem('essai') === '2'; if (deux) { vu.rechargee = { h: new Date().toISOString().slice(11, 19), cache: document.hidden }; const m = await Moteur.etat(); vu.rechargee.km = Math.round(m.km * 1000) / 1000; vu.rechargee.n = m.n; await ecrire(); suivreFin(); }
  const cle = 'AAECAwQFBgcICQoLDA0ODw', { corps } = await Moteur.essai({ cle, contexte: 'g|position|u', texte: '{"ici":"é"}' }); vu.chiffre = (await ouvrirJson(cle, 'g|position|u', Uint8Array.from(atob(corps), c => c.charCodeAt(0)))).ici === 'é';
  // En pleine marche, app cachée, la page est rechargée : c'est ce que fait l'iPhone quand il manque de mémoire. Le moteur ne doit rien perdre.
  let caches = 0; if (!deux) { document.addEventListener('visibilitychange', () => { if (document.hidden) vu.cacheeA ||= Date.now(); }); const recharger = setInterval(() => { if (!document.hidden) return; if (++caches === 12) { clearInterval(recharger); localStorage.setItem('essai', '2'); localStorage.setItem('essai-vu', JSON.stringify(vu)); location.reload(); } }, 1000); }
  await attendre(5000); document.querySelector('#ma-position').click(); let avant = '';
  if (!deux) document.querySelector('#demarrer-activite').click();
  // Chaque changement affiché est noté, avec l'état de l'écran à ce moment-là : c'est la preuve que le suivi continue en arrière-plan.
  const noter = () => { const e = document.querySelector('.etat')?.textContent || ''; if (e === avant) return; avant = e; releverAlertes().catch(x => { vu.erreurs.push(`alertes : ${x.message}`); }); vu.etats.push({ h: new Date().toISOString().slice(11, 19), cache: document.hidden, etat: e, message: document.querySelector('#toast')?.textContent || '' }); ecrire(); };
  new MutationObserver(noter).observe(document.querySelector('#terrain'), { childList: true, subtree: true, characterData: true }); noter();
}
aller().catch(e => { vu.erreurs.push(`essai : ${e.message}`); ecrire(); });
