// L'application installée (iPhone, Android) et le site partagent le même code. Tout ce qui change dans l'application passe par ici ; sur le site, les modules natifs ne sont jamais chargés.
import { dit } from './langue.js';
const ou = globalThis.location, pont = globalThis.androidBridge && ou?.hostname === 'localhost' ? 'android' : globalThis.webkit?.messageHandlers?.bridge && ou?.protocol === 'capacitor:' ? 'ios' : '';
export const PLATEFORME = pont, natif = !!pont;
const outils = () => import('./natif-outils.js');

// Un texte à envoyer : feuille de partage du téléphone, sinon presse-papiers. Rend « partage », « copie », ou null si l'on a refermé la feuille.
export const partageTexte = () => natif || !!globalThis.navigator?.share;
// `tel` : un message pour les secours part exactement comme il est écrit.
export async function partagerTexte(texte, tel = false) {
  if (!tel) texte = dit(texte);
  if (natif) return (await outils()).partager({ text: texte });
  if (navigator.share) { try { await navigator.share({ text: texte }); return 'partage'; } catch (e) { if (e.name === 'AbortError') return null; throw e; } }
  await navigator.clipboard.writeText(texte); return 'copie';
}
export const partagerFichier = async (nom, contenu, type) => (await outils()).partagerFichier(nom, new Blob([contenu], { type }));

// Suivi de la position. Dans l'application, il continue écran éteint ; dans un navigateur, il s'arrête avec l'écran. Rend de quoi l'arrêter.
// Une seule écoute du téléphone pour tous ceux qui en ont besoin (guidage, activité du jour, urgence) : ils voient les mêmes points, et la batterie ne paie qu'une fois.
const ecoutes = new Set(); let source = null, derniere = null, refus = null, entendu = 0, veille = null;
export function suivreGps(recu, rate, muet = () => {}) {
  const x = { recu, rate, muet }; ecoutes.add(x); if (refus) { source?.(); source = refus = null; } // permission redonnée entre-temps : on redemande
  if (!source) { derniere = null; entendu = Date.now(); source = brancherGps(); veille ??= setInterval(() => relancerGps(SILENCE), 6e4); }
  else if (derniere && Date.now() - derniere.timestamp < 6e4) { const p = derniere; queueMicrotask(() => { if (ecoutes.has(x)) x.recu(p); }); }
  return () => { if (!ecoutes.delete(x) || ecoutes.size) return; source?.(); source = derniere = refus = null; clearInterval(veille); veille = null; };
}
// Un écran qui échoue ne prive pas les autres de la mesure : l'enregistrement passe avant le dessin.
const atous = f => { for (const y of [...ecoutes]) try { f(y); } catch (e) { console.error(e); } };
const brancherGps = () => ouvrirGps(p => { derniere = p; entendu = Date.now(); atous(y => y.recu(p)); }, e => { if (e.code === 1) refus = e; atous(y => y.rate(e)); }, () => atous(y => y.muet()));
// Le téléphone se tait à l'arrêt, mais aussi quand il a coupé la mesure sans le dire. Après un silence, on la redemande : au pire, une mesure de plus.
// La nouvelle écoute démarre avant que l'ancienne s'arrête, sinon l'iPhone endort l'app entre les deux.
const SILENCE = 18e4;
export const silenceGps = () => (source ? Date.now() - entendu : 0);
export function relancerGps(apres = 3e4) { if (!source || refus || Date.now() - Math.max(entendu, relance) < apres) return false; relance = Date.now(); const avant = source; source = brancherGps(); setTimeout(avant, 2000); return true; }
let relance = 0; globalThis.document?.addEventListener?.('visibilitychange', () => { if (!document.hidden) relancerGps(); });
function ouvrirGps(recu, rate, muet) {
  if (!natif) { const id = navigator.geolocation.watchPosition(recu, rate, { enableHighAccuracy: true, maximumAge: 5000, timeout: 30000 }); return () => navigator.geolocation.clearWatch(id); }
  let arret = null, fini = false;
  outils().then(o => o.suivreGps(p => { if (!fini) recu(p); }, e => { if (!fini) rate(e); }, () => { if (!fini) muet(); })).then(a => { arret = a; if (fini) a(); }, () => { if (!fini) rate({ code: 2 }); });
  return () => { fini = true; arret?.(); };
}
export const gpsPossible = () => natif || !!globalThis.navigator?.geolocation;
export const ouvrirReglages = () => outils().then(o => o.ouvrirReglages()).catch(() => {});
// Sonnerie et message sur l'écran verrouillé. Sans effet sur le site.
export const notifier = (titre, texte) => { if (natif) outils().then(o => o.notifier(dit(titre), dit(texte))).catch(() => {}); };

// Écrire sur le serveur du groupe. Dans l'application, c'est le téléphone qui envoie : Android ralentit le réseau de la page après 5 minutes écran éteint.
export const posterNatif = async (url, corps, entetes) => (await outils()).poster(url, corps, entetes);
// Prévenu app fermée : iPhone seulement. Une version d'essai peut poser un faux téléphone.
const faux = typeof __ESSAI__ !== 'undefined' && __ESSAI__ ? globalThis.__alertes : null;
export const alertes = faux || (pont === 'ios' ? { permis: async () => (await outils()).permisPush(), demander: async () => (await outils()).demanderPush(), inscrire: async () => (await outils()).inscrirePush(), couper: async () => (await outils()).couperPush(), ecouter: async (...x) => (await outils()).ecouterPush(...x) } : null);
