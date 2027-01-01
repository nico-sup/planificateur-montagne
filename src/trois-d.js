// Le bouton « 3D » de toutes les cartes. La carte à plat reste celle qui compte ; src/carte3d-vue.js en pose une copie en relief par-dessus, au même endroit, avec les mêmes boutons.
// Un séjour proposé (« choix », « fiche ») garde sa grande vue en relief, avec le survol et les journées : src/carte3d.js.
import { carte } from './carte.js';
import { $, dire, ecrire, el, lireStock } from './ui.js';
const CLE = 'pm-carte-3d', corps = document.body;
// Le choix est retenu à part pour la marche : la 3D use plus de batterie, elle ne s'y ouvre que si on l'a demandée là.
const endroit = () => (corps.classList.contains('sur-terrain') || ['libre', 'suivi'].includes(corps.dataset.vue) ? 'marche' : ['choix', 'fiche'].includes(corps.dataset.vue) ? null : 'reste');
const choix = () => (lireStock(localStorage, CLE) || '').split(',').filter(Boolean);
let ouverte = null, cours = null, panne = false, voulue = false; // `panne` : pas de 3D possible pour l'instant, on ne réessaie pas tout seul
const bouton = el('button', { type: 'button', class: 'rond trois-d', id: 'carte-3d', 'aria-pressed': 'false', 'aria-label': 'Carte en 3D', onclick: () => { const e = endroit(); if (!e || cours) return; panne = false; const oui = !ouverte; ecrire(localStorage, CLE, [...choix().filter(x => x !== e), ...(oui ? [e] : [])].join()); maj(oui); } }, '3D');
const nord = el('button', { type: 'button', class: 'rond', id: 'nord-3d', 'aria-label': 'Remettre le nord en haut', hidden: true, onclick: () => ouverte?.nord() }, el('span', { class: 'boussole', 'aria-hidden': 'true' }, 'N'));
$('ouvrir-3d').after(nord, bouton);
function montrer() { bouton.hidden = !endroit(); bouton.textContent = ouverte ? '2D' : '3D'; bouton.setAttribute('aria-pressed', String(!!ouverte)); if (!ouverte) nord.hidden = true; }
function fermer() { ouverte?.fermer(); ouverte = null; }
// L'appareil ou le réseau ne suit pas : la carte à plat est toujours là, dessous.
function renoncer(texte) { panne = true; fermer(); montrer(); dire(texte); }
async function maj(demandee = false) {
  const e = endroit(); voulue = !!e && !panne && choix().includes(e) && $('carte').offsetWidth > 0;
  if (!voulue) { fermer(); return montrer(); } if (ouverte || cours) return montrer();
  if (document.hidden) { document.addEventListener('visibilitychange', () => maj(), { once: true }); return montrer(); } // app cachée : la 3D attend qu'on la regarde
  bouton.setAttribute('aria-busy', 'true');
  try {
    cours = import('./carte3d-vue.js').then(m => m.poser(carte, { tourne: a => { nord.hidden = Math.abs(a) < 1; nord.firstChild.style.rotate = `${-a}deg`; }, renoncer })); const v = await cours;
    if (voulue && !panne) { ouverte = v; if (demandee) dire(matchMedia('(pointer:coarse)').matches ? 'Deux doigts pour tourner et incliner la carte' : 'Clic droit et glisser pour tourner la carte'); } else v.fermer();
  } catch (x) { renoncer(/import|fetch|module|load/i.test(x.message) ? 'La 3D n’a pas pu se charger. La carte reste en 2D.' : 'Ce téléphone ne peut pas afficher la 3D. La carte reste en 2D.'); }
  cours = null; bouton.removeAttribute('aria-busy'); montrer();
}
let avant = ''; const voir = () => { const k = `${endroit()}|${$('carte').offsetWidth > 0}`; if (k !== avant) { avant = k; maj(); } };
new MutationObserver(voir).observe(corps, { attributes: true, attributeFilter: ['class', 'data-vue'] }); new ResizeObserver(voir).observe($('carte'));
addEventListener('online', () => { if (panne) { panne = false; maj(); } });
document.addEventListener('theme', () => { if (ouverte) { fermer(); maj(); } });
voir();
