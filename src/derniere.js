// La dernière position mesurée, gardée sur l'appareil et nulle part ailleurs : c'est elle qu'on lit aux secours si le téléphone ne capte plus les satellites.
import { ecrire, lireStock } from './stockage.js';
const CLE = 'pm-fix', GARDE = 48 * 36e5, ecoutes = new Set(); let ecrite = 0, vive = null;
export function noterPosition(f, t = Date.now()) {
  if (!f?.p) return; vive = { p: f.p.slice(0, 2).map(v => +v.toFixed(5)), alt: f.alt == null ? null : Math.round(f.alt), precision: Math.round(f.precision || 0), quand: f.quand || t };
  for (const vu of ecoutes) vu(vive); if (t - ecrite >= 2e4) { ecrite = t; ecrire(localStorage, CLE, JSON.stringify(vive)); }
}
const saine = (f, t) => (f && Array.isArray(f.p) && f.p.length === 2 && f.p.every(Number.isFinite) && t - f.quand < GARDE && f.quand <= t + 6e4 ? f : null);
export function dernierePosition(t = Date.now()) { if (saine(vive, t)) return vive; try { return saine(JSON.parse(lireStock(localStorage, CLE)), t); } catch { return null; } }
export function ecouterPosition(vu) { ecoutes.add(vu); return () => ecoutes.delete(vu); }
