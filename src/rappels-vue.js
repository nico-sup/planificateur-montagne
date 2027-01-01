// « Notifications » : les rappels de ce téléphone, puis ceux des amis. L'autorisation n'est demandée que sur un appui.
import { avecDefi } from './choix-defi.js';
import { cadre, monProfil } from './compte-vue.js';
import { annee, lireDefi } from './defi.js';
import { lireGouts } from './gouts.js';
import { dit } from './langue.js';
import { locales, ouvrirReglages } from './natif.js';
import { blocNotifs, notifsPossibles } from './notifs-vue.js';
import { lireRappels, noterRappels, prevoir, rythme } from './rappels.js';
import { $, dire, el } from './ui.js';
let liens = {}, file = Promise.resolve(), pose = null, permis = null, redire = () => {};
export const rappelsPossibles = () => !!locales, reglerPossible = () => rappelsPossibles() || notifsPossibles();
// Tout est recalculé à chaque ouverture, après chaque activité, et quand on quitte l'app. Rien ne change : le téléphone n'est pas dérangé.
export const tenirRappels = () => (rappelsPossibles() ? file = file.then(async () => {
  const rappels = lireRappels(), veut = rappels.idee || rappels.defi; permis = await locales.permis(); let l = [];
  if (veut && permis === 'granted') { const activites = await liens.activites(), d = lireDefi(), r = avecDefi(annee(activites)); l = prevoir({ rappels, defi: { depuis: d.depuis, choix: r.choix, v: r.v, but: r.but }, sport: monProfil()?.sport, gouts: lireGouts(), activites, enRoute: !!liens.enRoute() }).map(x => ({ ...x, titre: dit(x.titre), texte: dit(x.texte) })); }
  const s = JSON.stringify(l); if (s !== pose) { await locales.poser(l); pose = s; } redire();
}).catch(e => { pose = null; console.error(e); }) : Promise.resolve());
// Le compte s'en va : ses rappels aussi, avant que ses réglages ne soient rangés.
export const quitterRappels = () => (rappelsPossibles() ? file = file.then(async () => { await locales.poser([]); pose = '[]'; }).catch(() => { pose = null; }) : Promise.resolve());
export function brancherRappels(l) { liens = l; if (!rappelsPossibles()) return; locales.ecouter(x => l.toucher(x)); document.addEventListener('visibilitychange', () => tenirRappels()); }

const souvent = () => { const d = lireDefi(), n = rythme(d.depuis ? d.choix : '', monProfil()?.sport); return n < 1 ? 'Une semaine sur deux, si elle est calme' : n === 1 ? 'Une fois par semaine, si elle est calme' : n === 2 ? 'Jusqu’à deux fois par semaine, si elle est calme' : 'Jusqu’à trois fois par semaine, si elle est calme'; };
function blocRappels() {
  const boite = el('div', { class: 'bloc', id: 'mes-rappels' });
  const choisir = k => async ev => { const c = ev.target, oui = c.checked; c.disabled = true; if (oui && permis !== 'granted') permis = await locales.demander().catch(() => 'denied'); if (!oui || permis === 'granted') { const x = lireRappels(), vrai = { ...x, ...(permis === 'granted' ? {} : { idee: false, defi: false }), [k]: oui }; noterRappels(vrai); await tenirRappels(); dire('Rappels enregistrés'); } dessiner(); };
  const dessiner = () => {
    const x = lireRappels(), ok = permis === 'granted', defi = !!lireDefi().depuis, ligne = (k, titre, aide, libre = true) => el('label', { class: 'case' }, el('input', { type: 'checkbox', value: k, checked: ok && libre && x[k], disabled: !libre, onchange: choisir(k) }), el('span', {}, titre, el('small', {}, aide)));
    boite.replaceChildren(...[el('h3', {}, 'Me motiver'), ...(permis === 'denied' ? [el('p', {}, 'Ton téléphone bloque les notifications de l’app. Autorise-les dans ses réglages, puis reviens ici.'), el('button', { type: 'button', class: 'second', id: 'rappels-reglages', onclick: () => ouvrirReglages() }, 'Ouvrir les réglages')] : [
      ligne('idee', 'Une idée d’activité', souvent()), ligne('defi', 'Le rappel de mon défi', defi ? 'Seulement si rien n’est fait ce jour-là' : 'Choisis d’abord un défi dans ton profil', defi),
      ok && (x.idee || (x.defi && defi)) ? el('label', { class: 'heure-rappel' }, 'À quelle heure ?', el('input', { type: 'time', id: 'heure-rappel', value: x.heure, onchange: async ev => { if (!ev.target.value) return; noterRappels({ ...lireRappels(), heure: ev.target.value }); await tenirRappels(); dire('Rappels enregistrés'); } })) : null,
      el('p', { class: 'note' }, 'Un seul rappel par jour, au plus. Ton téléphone les prépare avec tes goûts et tes activités, sans rien envoyer.')])].filter(Boolean));
  };
  redire = () => { if (boite.isConnected && document.activeElement?.id !== 'heure-rappel') dessiner(); }; dessiner(); return boite;
}
export async function ouvrirNotifications() {
  const d = $('amis'); if (rappelsPossibles()) permis = await locales.permis().catch(() => 'denied');
  cadre(d, 'Notifications', rappelsPossibles() ? blocRappels() : null, blocNotifs('Mes amis')); if (!d.open) d.showModal(); d.scrollTop = 0;
}
