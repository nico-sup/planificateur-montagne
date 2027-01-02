// Tirer la page vers le bas, depuis tout en haut, pour la mettre à jour. Le doigt qui part sur la carte, un champ ou un carrousel garde son geste habituel.
import { $, el } from './ui.js';
const ASSEZ = 58, MAX = 84, SANS = '.cadre-carte,.maplibregl-map,input,textarea,select,.pages,#toast';
export function brancherTirer({ peut, rafraichir }) {
  const rond = el('div', { id: 'tirer', role: 'status', 'aria-label': 'Mise à jour', hidden: true }, el('i')); document.body.append(rond);
  let depart = null, pris = false, tire = 0, occupe = false;
  const enHaut = () => scrollY <= 0 && $('panneau').scrollTop <= 0, poser = y => { rond.hidden = !y; rond.style.setProperty('--tire', `${y}px`); rond.style.setProperty('--tour', `${y / ASSEZ * 300}deg`); rond.classList.toggle('assez', y >= ASSEZ); };
  const lacher = () => { depart = null; pris = false; tire = 0; document.removeEventListener('touchmove', bouger); };
  function bouger(ev) {
    if (!depart || ev.touches.length !== 1) { if (pris) poser(0); return lacher(); } const x = ev.touches[0].clientX - depart.x, y = ev.touches[0].clientY - depart.y;
    if (!pris) { if (y <= 0 || Math.abs(x) > y || !enHaut()) return lacher(); pris = true; }
    if (ev.cancelable) ev.preventDefault(); tire = Math.min(MAX, Math.max(0, y * .5)); poser(tire);
  }
  document.addEventListener('touchstart', ev => {
    lacher(); if (occupe || ev.touches.length !== 1 || !peut() || !enHaut() || ev.target.closest?.(SANS) || document.querySelector('dialog[open]')) return;
    depart = { x: ev.touches[0].clientX, y: ev.touches[0].clientY }; document.addEventListener('touchmove', bouger, { passive: false });
  }, { passive: true });
  const fin = async () => { if (!pris) return lacher(); const oui = tire >= ASSEZ; lacher(); if (!oui) return poser(0); occupe = true; poser(ASSEZ); rond.classList.add('tourne'); try { await Promise.all([rafraichir(), new Promise(ok => setTimeout(ok, 500))]); } finally { occupe = false; rond.classList.remove('tourne'); poser(0); } };
  document.addEventListener('touchend', fin); document.addEventListener('touchcancel', () => { if (pris) poser(0); lacher(); });
}
