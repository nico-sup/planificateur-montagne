// La position en direct, juste et sobre. Calculs purs.
// Ce qui vide la batterie, c'est de réveiller l'antenne à chaque envoi. On envoie donc la position AVEC la vitesse : l'autre téléphone fait avancer le point tout seul, et le mien ne reparle que si ce point se trompe.
// Et seulement si quelqu'un regarde : écran de l'autre éteint, un envoi de temps en temps suffit.
import { distance } from './geo.js';
import { doitEnvoyer } from './groupe.js';
const HORIZON = 20, ECART = 12, MINI = 5e3; // secondes devinées au plus, mètres d'erreur admis, millisecondes entre deux envois
export const REGARD = 9e4; // un regard annoncé vaut une minute et demie
// Où est quelqu'un `s` secondes après avoir été en `p`, à la vitesse `v` (mètres par seconde vers l'est et le nord).
export const avance = ([x, y], v, s) => [x + v[0] * s / (111320 * Math.cos(y * Math.PI / 180)), y + v[1] * s / 111320];
const bouge = v => !!v && Math.hypot(v[0], v[1]) >= .6;
// Vitesse mesurée sur les dernières secondes. `l` : { p, quand }, du plus ancien au plus récent. Sans nouvelle mesure alors qu'on aurait dû faire 25 m, on est arrêté.
export function vitesse(l, maintenant = Date.now()) {
  const b = l.at(-1), a = l.find(x => b.quand - x.quand <= 2e4); if (!a || b.quand - a.quand < 5e3) return null; const s = (b.quand - a.quand) / 1000, v = [(b.p[0] - a.p[0]) * 111320 * Math.cos(b.p[1] * Math.PI / 180) / s, (b.p[1] - a.p[1]) * 111320 / s], n = Math.hypot(...v);
  if (n < .6 || maintenant - b.quand > Math.max(8e3, 25e3 / n)) return [0, 0]; const k = Math.min(1, 9 / n); return v.map(x => Math.round(x * k * 10) / 10);
}
// Le point à montrer. Passé l'horizon sans nouvelle, on revient à la dernière position vraiment mesurée : on ne devine pas longtemps.
export function pointVu(x, maintenant = Date.now()) { const s = (maintenant - x.quand) / 1000; return x.etat === 'arrive' || !bouge(x.v) || s < 0 || s > HORIZON + 5 ? x.p : avance(x.p, x.v, Math.min(s, HORIZON)); }
// Faut-il envoyer ? `d` : le dernier envoi { t, quand, p, v, regarde }. `x` : ma position { p, v }. `vu` : quelqu'un regarde. `yeux` : je regarde moi-même, et les autres doivent le savoir. `course` : à plusieurs sans itinéraire.
export function doitPartir(d, x, maintenant = Date.now(), { vu = false, yeux = false, course = false } = {}) {
  if (!d) return true; const age = maintenant - d.t; if (age < MINI) return false; if (yeux && (d.regarde || 0) < maintenant + 2e4) return true;
  if (vu) { const s = Math.min(HORIZON, Math.max(0, (Math.max(x.quand, bouge(x.v) ? 0 : maintenant) - (d.quand ?? d.t)) / 1000)); return distance(bouge(d.v) ? avance(d.p, d.v, s) : d.p, x.p) >= ECART || (bouge(x.v) ? age >= 18e3 : age >= 6e4); }
  return course ? age >= 9e4 || (age >= 3e4 && distance(d.p, x.p) >= 25) : doitEnvoyer(d, x.p, maintenant);
}
