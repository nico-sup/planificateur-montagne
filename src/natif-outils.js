// Modules du téléphone, chargés seulement dans l'application.
import { NOM } from './nom.js';
import { dit } from './langue.js';
import { Capacitor, CapacitorHttp, registerPlugin } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { LocalNotifications } from '@capacitor/local-notifications';
import { PushNotifications } from '@capacitor/push-notifications';
import { Share } from '@capacitor/share';
import { ecrire, lireStock } from './stockage.js';
const Gps = registerPlugin('BackgroundGeolocation'), android = Capacitor.getPlatform() === 'android', CANAL = 'ecart', ECOUTE = 'pm-gps';

export async function partager(quoi) { try { await Share.share(quoi); return 'partage'; } catch (e) { if (/cancel/i.test(e?.message || '')) return null; throw e; } }
const base64 = blob => new Promise((ok, non) => { const l = new FileReader(); l.onload = () => ok(l.result.slice(l.result.indexOf(',') + 1)); l.onerror = () => non(l.error); l.readAsDataURL(blob); });
export async function partagerFichier(nom, blob) { const { uri } = await Filesystem.writeFile({ path: nom, data: await base64(blob), directory: Directory.Cache }); return partager({ files: [uri] }); }

// Les notifications servent à l'alerte d'écart, et Android en exige une tant que le suivi tourne. Refusées, le suivi marche quand même, mais il faut le dire : l'alerte ne se verra pas écran éteint.
let permis = null;
const demander = () => (permis ??= (async () => { const { display } = await LocalNotifications.requestPermissions(); if (android) await LocalNotifications.createChannel({ id: CANAL, name: dit('Alerte hors trace'), importance: 5, visibility: 1, vibration: true }); if (display !== 'granted') permis = null; return display === 'granted'; })().catch(() => { permis = null; return false; }));
export async function notifier(titre, texte) {
  // Sans « isExactNotification: false », Android ouvre ses réglages d'alarmes au lieu d'afficher l'alerte.
  if (await demander()) await LocalNotifications.schedule({ notifications: [{ id: 1, title: titre, body: texte, ...(android ? { channelId: CANAL, isExactNotification: false } : { sound: 'default', interruptionLevel: 'timeSensitive' }) }] });
}

// Une mesure tous les 10 m : assez pour repérer un écart, sans vider la batterie pendant les pauses.
export async function suivreGps(recu, rate, muet) {
  // Android n'accepte qu'une question à la fois : les notifications d'abord. Sur iPhone la position part tout de suite, la question vient à la première mesure.
  const notifications = () => demander().then(ok => { if (!ok) muet(); }); let demande = android; if (android) await notifications();
  const id = await Gps.addWatcher({ backgroundTitle: dit('Suivi de ta trace'), backgroundMessage: dit(`${NOM} te prévient si tu t’en éloignes. Arrête le suivi en arrivant.`), requestPermissions: true, stale: false, distanceFilter: 10 }, (p, e) => {
    if (!demande) { demande = true; notifications(); }
    if (e) return rate({ code: e.code === 'NOT_AUTHORIZED' ? 1 : 2 }); if (!p || p.accuracy < 0) return; // précision négative : mesure à jeter
    recu({ coords: { longitude: p.longitude, latitude: p.latitude, accuracy: p.accuracy, altitude: p.altitude == null || p.altitudeAccuracy < 0 ? null : p.altitude }, timestamp: p.time });
  });
  // L'iPhone peut recharger la page en pleine marche. L'écoute d'avant tourne encore, sans personne au bout : on la ferme une fois la nouvelle en place.
  const avant = lireStock(localStorage, ECOUTE); ecrire(localStorage, ECOUTE, id); const couper = x => Gps.removeWatcher({ id: x }).catch(() => {}); if (avant && avant !== id) couper(avant);
  return () => { if (lireStock(localStorage, ECOUTE) === id) ecrire(localStorage, ECOUTE, null); return couper(id); };
}
export const ouvrirReglages = () => Gps.openSettings();
export async function poster(url, corps, entetes) { const { status, data } = await CapacitorHttp.post({ url, data: corps, headers: { 'content-type': 'application/json', ...entetes }, connectTimeout: 15000, readTimeout: 15000 }); return { status, data }; }
// Les notifications envoyées par le serveur, sur iPhone. Le jeton désigne ce téléphone chez Apple ; il peut changer, on le redemande à chaque ouverture.
let attente = null;
export const permisPush = async () => (await PushNotifications.checkPermissions()).receive, demanderPush = async () => (await PushNotifications.requestPermissions()).receive, couperPush = () => PushNotifications.unregister();
export const inscrirePush = () => (attente ??= (async () => {
  let l = []; try { return await new Promise((ok, non) => { const rate = () => non(Object.assign(new Error('Les notifications ne répondent pas. Réessaie plus tard.'), { clair: true })); setTimeout(rate, 15000); Promise.all([PushNotifications.addListener('registration', x => ok(x.value)), PushNotifications.addListener('registrationError', rate)]).then(x => { l = x; return PushNotifications.register(); }).catch(rate); }); }
  finally { l.forEach(x => x.remove()); attente = null; }
})());
export const ecouterPush = (recu, touche) => { PushNotifications.addListener('pushNotificationReceived', n => recu(n.data?.quoi)); PushNotifications.addListener('pushNotificationActionPerformed', x => touche(x.notification.data?.quoi)); };
