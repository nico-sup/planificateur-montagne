// Modules du téléphone, chargés seulement dans l'application.
import { NOM } from './nom.js';
import { dit } from './langue.js';
import { Capacitor, CapacitorHttp, registerPlugin } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { LocalNotifications } from '@capacitor/local-notifications';
import { PushNotifications } from '@capacitor/push-notifications';
import { Share } from '@capacitor/share';
import { ecrire, lireStock } from './stockage.js';
const Gps = registerPlugin('BackgroundGeolocation'), Moteur = registerPlugin('Moteur'), android = Capacitor.getPlatform() === 'android', CANAL = 'ecart', ECOUTE = 'pm-gps';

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

// ---- Le moteur Kotlin (moteur/) ----
// Le téléphone numérote et garde chaque mesure. La page en rate quand elle dort : au numéro qui manque, ou au réveil, elle demande la suite.
const lireLigne = t => { const [n, quand, lon, lat, precision, alt, baro] = t.split(';'); return { n: +n, coords: { longitude: +lon, latitude: +lat, accuracy: +precision, altitude: alt === '' ? null : +alt }, baro: baro === '1', timestamp: +quand }; };
export async function mesures(apres, depuis = 0) { const o = []; for (;;) { const l = (await Moteur.lire({ apres, depuis })).lignes.split('\n').filter(Boolean).map(lireLigne); o.push(...l); if (l.length < 1000) return o; apres = l.at(-1).n; } }
export async function suivreMoteur(lot, rate, muet) {
  let vu = null, demande = android, suite = Promise.resolve(), occupe = 0; const attente = [];
  const notifications = () => demander().then(ok => { if (!ok) muet(); }); if (android) await notifications();
  const rattraper = () => { if (occupe > 1) return suite; occupe++; return suite = suite.then(async () => { if (vu == null) return; const l = (await mesures(vu)).filter(m => m.n > vu); if (l.length) { vu = l.at(-1).n; lot(l); } }).catch(e => console.error(e)).finally(() => { occupe--; }); };
  const recue = m => { if (!demande) { demande = true; notifications(); } if (m.n <= vu) return; if (m.n === vu + 1 && !occupe) { vu = m.n; lot([m]); } else rattraper(); };
  const l = await Promise.all([Moteur.addListener('mesure', x => { const m = lireLigne(x.ligne); if (vu == null) attente.push(m); else recue(m); }), Moteur.addListener('refus', x => rate({ code: x.code }))]);
  const { jeton, n } = await Moteur.suivre({ titre: dit('Suivi de ta trace'), texte: dit(`${NOM} te prévient si tu t’en éloignes. Arrête le suivi en arrivant.`), canal: dit('Suivi de la trace') });
  vu = n; attente.forEach(recue); // `n` : la dernière déjà prise quand l'écoute commence
  return Object.assign(() => { l.forEach(x => x.remove()); return Moteur.arreter({ jeton }).catch(() => {}); }, { rattraper });
}
export const etatMoteur = () => Moteur.etat();
export const fondMoteur = oui => Moteur.fond({ oui });
// L'itinéraire voyage en texte, une étape par barre : le moteur y place chaque mesure comme le fait activite.js.
const enTexte = t => (t ? t.etapes.map(e => e.coords.map(([x, y, z]) => `${x},${y},${z ?? ''}`).join(' ')).join('|') : '');
export const activiteMoteur = (a, t) => (a ? Moteur.activite({ debut: a.debut, type: a.type === 'skifond' ? 'skirando' : a.type, // les vitesses du ski, que le moteur ne connaît que sous ce nom
  libre: !!a.libre, j: a.j, pauses: a.pauses.map(([x, y]) => `${x},${y ?? 0}`).join(' '), trace: enTexte(t), arrivee: t ? [dit('Tu es arrivé'), dit(`Fin du jour ${a.j + 1}. Pense à terminer ton activité.`)].join('\n') : '' }) : Moteur.finActivite());
export const guiderMoteur = (t, jour, textes) => Moteur.guider({ trace: enTexte(t), jour: jour ?? -1, textes: textes || '' }), arreterMoteur = () => Moteur.arreter({ jeton: 0 });
export const pauseMoteur = (oui, quand) => Moteur.pause({ oui, quand }), partagerMoteur = x => Moteur.partager(x), couperMoteur = () => Moteur.couper(), regarderMoteur = oui => Moteur.regarder({ oui }), vusMoteur = jusqua => Moteur.vus({ jusqua });
export const ecouterPartage = f => Moteur.addListener('partage', x => { const e = JSON.parse(x.etat); if (e) f(e); });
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
// Le trousseau de l'iPhone (MoteurPlugin.swift). Rend ce qu'il garde vraiment après l'écriture.
export const coffre = async (nom, valeur) => (await Moteur.coffre({ nom, ...(valeur == null ? {} : { valeur }) })).valeur || '';
// Les rappels : un numéro par jour à venir, de 1000 à 1013. L'alerte d'écart garde le sien. Les anciens partent toujours avant les nouveaux.
const RAPPEL = 'rappels', NUMEROS = [...Array(14)].map((_, i) => ({ id: 1000 + i }));
export const permisRappels = async () => (await LocalNotifications.checkPermissions()).display.replace('prompt-with-rationale', 'prompt'), demanderRappels = async () => (await LocalNotifications.requestPermissions()).display;
export async function poserRappels(l) {
  await LocalNotifications.cancel({ notifications: NUMEROS }); if (!l.length) return; if (android) await LocalNotifications.createChannel({ id: RAPPEL, name: dit('Rappels'), importance: 3, visibility: 0 });
  await LocalNotifications.schedule({ notifications: l.map(x => ({ id: 1000 + x.i, title: x.titre, body: x.texte, schedule: { at: new Date(x.quand) }, extra: { sorte: x.sorte, type: x.type || '' }, ...(android ? { channelId: RAPPEL, isExactNotification: false } : { sound: 'default' }) })) });
}
export const ecouterRappels = f => { LocalNotifications.addListener('localNotificationActionPerformed', x => { if (x.notification.extra?.sorte) f(x.notification.extra); }); };
