// Le choix d'être prévenu, dans « Mes amis ». L'autorisation du téléphone n'est demandée que sur un appui.
import { langue } from './langue.js';
import { estInvite, pseudoGarde, uidGarde } from './mien.js';
import { alertes, ouvrirReglages } from './natif.js';
import { aRedire, choixNotifs, noterChoix, noterTelephone, SORTES, telephoneDit } from './notifs.js';
import { dispo, enClair, serveur } from './nuage.js';
import { dire, el } from './ui.js';
const clair = t => Object.assign(new Error(t), { clair: true }), pret = () => dispo && !estInvite() && !!pseudoGarde();
export const notifsPossibles = () => !!alertes && dispo;
let permis = null, file = Promise.resolve(), bords = new Set(), redire = () => { for (const f of bords) f(); };
// Une chose à la fois : deux appuis rapides ne se croisent pas.
const chacun = f => (file = file.catch(() => {}).then(f));
async function taire() { const t = telephoneDit(); await alertes.couper().catch(() => {}); if (t) { await (await serveur()).notifs.oublier(t.jeton); noterTelephone(null); } }
async function inscrire(choix) {
  const x = { jeton: (await alertes.inscrire()).toLowerCase(), uid: uidGarde(), langue: langue(), choix }, avant = telephoneDit(); if (!aRedire(avant, x)) return;
  const n = (await serveur()).notifs; if (!await n.noter(x.jeton, x)) throw clair('Choisis d’abord ton pseudo.'); noterTelephone({ ...x, le: Date.now() }); if (avant && avant.jeton !== x.jeton) n.oublier(avant.jeton).catch(() => {});
}
async function choisir(choix) {
  if (!choix.length) { await taire(); noterChoix([]); return; }
  permis = await alertes.permis(); if (permis === 'prompt') permis = await alertes.demander(); if (permis !== 'granted') return; await inscrire(choix); noterChoix(choix);
}
// À l'ouverture : le jeton a pu changer, l'autorisation être retirée, ou le compte partir.
export const tenirNotifs = () => (notifsPossibles() ? chacun(async () => {
  const choix = choixNotifs(); if (!pret()) { if (telephoneDit()) { await alertes.couper(); } return; } permis = await alertes.permis();
  if (choix.length && permis === 'granted') await inscrire(choix); else if (telephoneDit()) await taire(); redire();
}).catch(() => {}) : Promise.resolve());
// Avant de quitter le compte. Sans réseau, le téléphone se tait quand même : Apple ne lui remet plus rien.
export const quitterNotifs = () => (notifsPossibles() && telephoneDit() ? chacun(taire).catch(() => {}) : Promise.resolve());
export function blocNotifs(titre = 'Notifications') {
  if (!notifsPossibles() || !pret()) return null; const boite = el('div', { class: 'bloc', id: 'mes-notifs' }), souci = el('p', { class: 'alerte', role: 'alert', hidden: true });
  const agir = choix => async ev => { const b = ev.currentTarget; b.disabled = true; souci.hidden = true; try { await chacun(() => choisir(choix())); redire(); dessiner(); if (choixNotifs().length) dire('Notifications enregistrées'); } catch (e) { dessiner(); souci.textContent = enClair(e); souci.hidden = false; } b.disabled = false; };
  const dessiner = () => {
    const l = choixNotifs(), coche = l.length > 0 && permis !== 'denied';
    boite.replaceChildren(el(titre === 'Notifications' ? 'h2' : 'h3', {}, titre), ...(permis === 'denied' ? [el('p', {}, 'Ton téléphone bloque les notifications de l’app. Autorise-les dans ses réglages, puis reviens ici.'), el('button', { type: 'button', class: 'second', id: 'notifs-reglages', onclick: () => ouvrirReglages() }, 'Ouvrir les réglages')]
      : coche ? [el('fieldset', { class: 'choix-notifs' }, el('legend', {}, 'Me prévenir pour'), SORTES.map(([k, t]) => el('label', { class: 'case' }, el('input', { type: 'checkbox', value: k, checked: l.includes(k), onchange: agir(() => SORTES.map(([s]) => s).filter(s => boite.querySelector(`[value=${s}]`).checked)) }), t)))]
      : [el('p', {}, 'Ton téléphone te prévient, même app fermée, quand un ami t’invite, t’encourage ou te fait une demande. Le message ne dit ni qui, ni où.'), el('button', { type: 'button', class: 'second', id: 'activer-notifs', onclick: agir(() => SORTES.map(([k]) => k)) }, 'Activer les notifications')]), souci);
  };
  // Le même bloc peut être dans « Mes amis » et dans la fenêtre « Notifications ».
  bords.add(() => { if (boite.isConnected) dessiner(); }); dessiner(); return boite;
}
// `recu` : l'app est à l'écran, elle le montre elle-même. `touche` : la personne arrive par la notification.
export const ecouterNotifs = (recu, touche) => { if (notifsPossibles()) { alertes.ecouter(recu, touche); document.addEventListener('visibilitychange', () => { if (!document.hidden) tenirNotifs(); }); } };
