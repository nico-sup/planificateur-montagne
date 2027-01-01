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
// `tout` : veut chaque mesure, même en retard ; les autres n'ont que la dernière. `depuis` : l'heure à partir de laquelle rattraper ce que le téléphone a gardé sans la page. `fond: false` : n'a besoin de rien écran éteint, il rattrapera.
export const moteur = natif && !!globalThis.Capacitor?.isPluginAvailable?.('Moteur'); // le moteur Kotlin : il mesure, garde et envoie même page endormie
// Ce que le téléphone garde même si l'app est supprimée. iPhone seulement : Android efface tout avec l'app, et un navigateur n'a rien de tel.
export const coffreTel = moteur && pont === 'ios' ? async (nom, valeur) => (await outils()).coffre(nom, valeur) : null;
const ecoutes = new Set(); let source = null, derniere = null, refus = null, entendu = 0, veille = null;
export function suivreGps(recu, rate, muet = () => {}, { tout = false, depuis = null, fond = true } = {}) {
  const x = { recu, rate, muet, tout, fond, attend: moteur && depuis != null ? [] : null }; ecoutes.add(x); direFond(); if (refus) { source?.(); source = refus = null; } // permission redonnée entre-temps : on redemande
  if (!source) { derniere = null; entendu = Date.now(); source = brancherGps(); veille ??= setInterval(() => relancerGps(SILENCE), 6e4); }
  else if (derniere && Date.now() - derniere.timestamp < 6e4) { const p = derniere; queueMicrotask(() => { if (ecoutes.has(x)) x.recu(p); }); }
  // Lu une fois l'écoute en place : rien ne se perd entre les deux. Ce qui arrive pendant la lecture attend, sans doublon.
  if (x.attend) Promise.resolve(source.pret).then(() => mesuresDepuis(depuis)).catch(() => []).then(l => { const n = l.at(-1)?.n ?? 0, m = [...l, ...x.attend.filter(p => p.n > n)]; x.attend = null; if (ecoutes.has(x)) livrer(x, m); });
  return () => { if (!ecoutes.delete(x) || (direFond(), ecoutes.size)) return; source?.(); source = derniere = refus = null; clearInterval(veille); veille = null; };
}
// Un écran qui échoue ne prive pas les autres de la mesure : l'enregistrement passe avant le dessin.
const atous = f => { for (const y of [...ecoutes]) try { f(y); } catch (e) { console.error(e); } };
// Un paquet de mesures, de la plus ancienne à la plus récente. `retard` : une autre suit déjà, inutile de dessiner ou d'écrire celle-ci.
function livrer(x, l) { if (!l.length) return; const d = l.at(-1); const dire = p => { try { x.recu(p); } catch (e) { console.error(e); } }; if (x.tout) l.forEach(p => dire(p === d ? p : { ...p, retard: true })); else if (Date.now() - d.timestamp < 6e4) dire(d); }
function lot(l) { if (!l.length) return; derniere = l.at(-1); entendu = Date.now(); for (const x of [...ecoutes]) if (x.attend) x.attend.push(...l); else livrer(x, l); }
const direFond = () => { if (moteur) queueMicrotask(() => { const oui = [...ecoutes].some(x => x.fond); outils().then(o => o.fondMoteur(oui)).catch(() => {}); }); };
// Ce que le téléphone a mesuré après cette heure, page endormie ou fermée. Vide sans moteur.
export const mesuresDepuis = async quand => (moteur ? (await outils()).mesures(0, quand) : []);
// L'activité que le moteur garde, si la page a perdu la sienne. Vide : aucune.
export const gardeeMoteur = async () => (moteur ? (await (await outils()).etatMoteur()).gardee || '' : '');
// Avant de terminer : les mesures que la page n'a pas encore lues. Jamais plus de quatre secondes, terminer passe avant tout.
export const rattraperGps = () => (moteur && source?.rattraper ? Promise.race([source.rattraper(), new Promise(ok => setTimeout(ok, 4000))]).catch(() => {}) : Promise.resolve());
// L'activité, dite au moteur : il l'enregistre et la compte de son côté. `null` : elle est rangée, il efface tout.
export const activiteMoteur = (a, t) => { if (moteur) outils().then(o => o.activiteMoteur(a, t)).catch(e => console.error(e)); };
// Le guidage, dit au moteur : page cachée, c'est lui qui alerte. `textes` : ses phrases (terrain-vue.js). `null` : guidage fermé.
export const guiderMoteur = (t, jour, textes) => { if (moteur) outils().then(o => o.guiderMoteur(t, jour, textes)).catch(e => console.error(e)); };
// La page n'alerte que si elle est affichée, ou s'il n'y a pas de moteur.
export const notifierIci = (titre, texte) => { if (!moteur || !document.hidden) notifier(titre, texte); };
// Au démarrage, sans activité en cours : une page rechargée a pu laisser le GPS allumé pour personne.
export const rienEnCours = () => { if (moteur && !source) outils().then(async o => { if (source) return; await o.activiteMoteur(null); await o.arreterMoteur(); }).catch(() => {}); };
export const pauseMoteur = (oui, quand) => { if (moteur) outils().then(o => o.pauseMoteur(oui, quand)).catch(e => console.error(e)); };
// Le partage avec le groupe, tenu par le moteur. `couper` rend la main quand plus aucun envoi n'est en route.
export const partageMoteur = { tenir: async x => (await outils()).partagerMoteur(x), couper: async () => (await outils()).couperMoteur(), regarder: oui => outils().then(o => o.regarderMoteur(oui)).catch(() => {}), vus: q => outils().then(o => o.vusMoteur(q)).catch(() => {}), ecouter: f => outils().then(o => o.ecouterPartage(f)).catch(() => {}) };
const brancherGps = () => ouvrirGps(p => { derniere = p; entendu = Date.now(); atous(y => y.recu(p)); }, e => { if (e.code === 1) refus = e; atous(y => y.rate(e)); }, () => atous(y => y.muet()), lot);
// Le téléphone se tait à l'arrêt, mais aussi quand il a coupé la mesure sans le dire. Après un silence, on la redemande : au pire, une mesure de plus.
// La nouvelle écoute démarre avant que l'ancienne s'arrête, sinon l'iPhone endort l'app entre les deux.
const SILENCE = 18e4;
export const silenceGps = () => (source ? Date.now() - entendu : 0);
export function relancerGps(apres = 3e4) { if (moteur) { if (!refus) rattraperGps(); return false; } if (!source || refus || Date.now() - Math.max(entendu, relance) < apres) return false; relance = Date.now(); const avant = source; source = brancherGps(); setTimeout(avant, 2000); return true; }
let relance = 0; globalThis.document?.addEventListener?.('visibilitychange', () => { if (!document.hidden) relancerGps(); });
function ouvrirGps(recu, rate, muet, lot) {
  if (!natif) { const id = navigator.geolocation.watchPosition(recu, rate, { enableHighAccuracy: true, maximumAge: 5000, timeout: 30000 }); return () => navigator.geolocation.clearWatch(id); }
  let arret = null, fini = false;
  if (moteur) { const pret = outils().then(o => o.suivreMoteur(l => { if (!fini) lot(l); }, e => { if (!fini) rate(e); }, () => { if (!fini) muet(); })).then(a => { arret = a; if (fini) a(); return a; }, () => { if (!fini) rate({ code: 2 }); }); return Object.assign(() => { fini = true; arret?.(); }, { pret, rattraper: async () => (await pret)?.rattraper() }); }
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
// Les rappels que le téléphone prépare et fait sonner seul, iPhone et Android.
export const locales = (typeof __ESSAI__ !== 'undefined' && __ESSAI__ && globalThis.__rappels) || (natif ? { permis: async () => (await outils()).permisRappels(), demander: async () => (await outils()).demanderRappels(), poser: async l => (await outils()).poserRappels(l), ecouter: async f => (await outils()).ecouterRappels(f) } : null);
const faux = typeof __ESSAI__ !== 'undefined' && __ESSAI__ ? globalThis.__alertes : null;
export const alertes = faux || (pont === 'ios' ? { permis: async () => (await outils()).permisPush(), demander: async () => (await outils()).demanderPush(), inscrire: async () => (await outils()).inscrirePush(), couper: async () => (await outils()).couperPush(), ecouter: async (...x) => (await outils()).ecouterPush(...x) } : null);
