// Un seul barème pour choisir un séjour à la place de la personne : il sert à mesurer les massifs (scripts/mesurer-massifs.mjs) et à désigner « notre choix » dans l'app.
// Sur 100 : la beauté du parcours d'abord, puis la hauteur gardée, le calme et la qualité des refuges. Une alerte grave coûte cher, revenir sur ses pas aussi.
import { surSesPas } from './redites.js';
export const POIDS_CHOIX = { beaute: .4, hauteur: .22, calme: .2, refuges: .18 };
const borne = v => Math.min(100, Math.max(0, v));
export function coupDeCoeur(p) {
  const P = POIDS_CHOIX, graves = p.bilan?.graves?.length || 0;
  return Math.round(borne(P.beaute * (p.beaute ?? 50) + P.hauteur * 100 * (p.bilan?.partHaute ?? 0) + P.calme * (p.calme ?? 50) + P.refuges * 10 * (p.refuges ?? 5) - surSesPas(p.bilan || {}) / 2 - 6 * Math.min(4, graves) - (p.variante ? 12 : 0)));
}
