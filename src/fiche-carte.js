// La fiche d'un élément de la carte. Sur un téléphone, elle monte du bas de l'écran, au-dessus de toutes les commandes : une bulle accrochée au point passait dessous, et sa croix ne se touchait plus.
// Sur grand écran, la bulle reste près du point, entre les commandes. Leaflet garde le reste : une seule fiche à la fois, ouverte et fermée au même endroit du code.
import L from 'leaflet';
import { $ } from './ui.js';
const large = matchMedia('(min-width:960px)'), P = L.Popup.prototype, { getPane, onAdd, onRemove, _updateLayout, _updatePosition, _adjustPan, _animateZoom, _initLayout } = P;
const enBas = p => p._container?.parentNode === $('fiche-carte');
// Ce que les commandes du haut et de droite couvrent déjà, en pixels de carte.
function pris(carte) {
  const c = carte.getContainer().getBoundingClientRect(), vus = s => [...document.querySelectorAll(s)].filter(e => e.checkVisibility()).map(e => e.getBoundingClientRect()).filter(r => r.height);
  return { c, haut: Math.max(0, ...vus('.carte-haut,.calques,#ouvrir-calques').map(r => r.bottom - c.top)), droite: Math.max(0, ...vus('.cadre-carte .calque,.outils-carte button').filter(r => r.left > c.left + c.width / 2).map(r => c.right - r.left)), gauche: Math.max(0, ...vus('.carte-haut,.jours-carte').map(r => r.bottom - c.top)) };
}
L.Popup.include({
  getPane(n) { return n || large.matches ? getPane.call(this, n) : $('fiche-carte'); },
  _initLayout() { _initLayout.call(this); const b = this._closeButton; if (b) { b.setAttribute('aria-label', 'Fermer'); b.removeAttribute('href'); b.tabIndex = 0; b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.close(); } }); } },
  onAdd(m) { onAdd.call(this, m); if (enBas(this)) this._container.style.opacity = ''; },
  // Leaflet garde l'ancienne bulle un instant, invisible : dans la fiche du bas, elle prendrait la place de la suivante.
  onRemove(m) { const bas = enBas(this); onRemove.call(this, m); if (bas) this._container.remove(); },
  _updateLayout() { if (!enBas(this)) return _updateLayout.call(this); this._contentNode.removeAttribute('style'); },
  _updatePosition() { if (!enBas(this)) return _updatePosition.call(this); const s = this._container.style; s.transform = s.left = s.bottom = s.margin = ''; },
  _animateZoom(e) { if (!enBas(this)) _animateZoom.call(this, e); },
  // Le point touché reste visible entre les commandes du haut et la fiche.
  _adjustPan() {
    const m = this._map; if (!m || !this.options.autoPan) return;
    if (!enBas(this)) { const { droite, gauche } = pris(m); this.options.autoPanPaddingTopLeft = [24, Math.max(24, gauche + 12)]; this.options.autoPanPaddingBottomRight = [Math.max(24, droite + 12), 96]; return _adjustPan.call(this); }
    m._panAnim?.stop(); const { c, haut } = pris(m), q = m.latLngToContainerPoint(this._latlng), a = haut + 34, b = Math.min(c.height, this._container.getBoundingClientRect().top - c.top) - 30, dy = b < a ? q.y - Math.max(20, b) : q.y < a ? q.y - a : q.y > b ? q.y - (a + b) / 2 : 0, dx = q.x < 30 ? q.x - 30 : q.x > c.width - 80 ? q.x - c.width + 80 : 0;
    if (dx || dy) m.panBy([dx, dy]);
  },
});
let vientDeFermer = false;
// Un appui à côté de la fiche la ferme, et rien d'autre.
export const appuiFerme = () => vientDeFermer;
export function brancherFiche(carte, ouvre) {
  carte.on('popupopen', e => ouvre(e.popup._source)); addEventListener('keydown', e => { if (e.key === 'Escape' && !document.querySelector('dialog[open]')) carte.closePopup(); });
  // « preclick » passe avant que Leaflet ne ferme la fiche, « click » après.
  carte._container.addEventListener('click', () => { vientDeFermer = !!carte._popup?.isOpen(); }, true); large.addEventListener('change', () => carte.closePopup());
}
