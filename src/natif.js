// L'application installée (iPhone, Android) et le site partagent le même code. Tout ce qui change dans l'application passe par ici ; sur le site, les modules natifs ne sont jamais chargés.
const ou = globalThis.location, pont = globalThis.androidBridge && ou?.hostname === 'localhost' ? 'android' : globalThis.webkit?.messageHandlers?.bridge && ou?.protocol === 'capacitor:' ? 'ios' : '';
export const PLATEFORME = pont, natif = !!pont;
const outils = () => import('./natif-outils.js');

// Un texte à envoyer : feuille de partage du téléphone, sinon presse-papiers. Rend « partage », « copie », ou null si l'on a refermé la feuille.
export const partageTexte = () => natif || !!globalThis.navigator?.share;
export async function partagerTexte(texte) {
  if (natif) return (await outils()).partager({ text: texte });
  if (navigator.share) { try { await navigator.share({ text: texte }); return 'partage'; } catch (e) { if (e.name === 'AbortError') return null; throw e; } }
  await navigator.clipboard.writeText(texte); return 'copie';
}
export const partagerFichier = async (nom, contenu, type) => (await outils()).partagerFichier(nom, new Blob([contenu], { type }));

// Suivi de la position. Dans l'application, il continue écran éteint ; dans un navigateur, il s'arrête avec l'écran. Rend de quoi l'arrêter.
export function suivreGps(recu, rate, muet = () => {}) {
  if (!natif) { const id = navigator.geolocation.watchPosition(recu, rate, { enableHighAccuracy: true, maximumAge: 5000, timeout: 30000 }); return () => navigator.geolocation.clearWatch(id); }
  let arret = null, fini = false;
  outils().then(o => o.suivreGps(p => { if (!fini) recu(p); }, e => { if (!fini) rate(e); }, () => { if (!fini) muet(); })).then(a => { arret = a; if (fini) a(); }, () => { if (!fini) rate({ code: 2 }); });
  return () => { fini = true; arret?.(); };
}
export const gpsPossible = () => natif || !!globalThis.navigator?.geolocation;
export const ouvrirReglages = () => outils().then(o => o.ouvrirReglages()).catch(() => {});
// Sonnerie et message sur l'écran verrouillé. Sans effet sur le site.
export const notifier = (titre, texte) => { if (natif) outils().then(o => o.notifier(titre, texte)).catch(() => {}); };

// Écrire sur le serveur du groupe. Dans l'application, c'est le téléphone qui envoie : Android ralentit le réseau de la page après 5 minutes écran éteint.
export const posterNatif = async (url, corps, entetes) => (await outils()).poster(url, corps, entetes);

// Une image de carte gardée pour le hors réseau. Sur le site c'est le relais (sw.js) qui la rend ; l'application n'en a pas, elle lit donc sa réserve elle-même.
export async function imageGardee(adresse) { try { const r = await caches.match(adresse); return r ? await r.blob() : null; } catch { return null; } }
