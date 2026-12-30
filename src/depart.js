// Au moment de partir : quel séjour, quel itinéraire et quel jour proposer. Calculs purs.
import { dureeSejour, etapeDuJour } from './calendrier.js';
import { enregistres } from './enregistrer.js';
const jours = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
// L'itinéraire retenu dans une recherche qui en propose plusieurs. -1 : rien ne le dit, la personne choisit.
export function tracePrevue(s, ec = null) {
  const n = s.props.length, bon = i => Number.isInteger(i) && i >= 0 && i < n, par = nom => s.props.findIndex(t => t.nom === nom);
  if (s.groupe?.vote) return -1; if (ec?.id === s.id && bon(ec.i)) return ec.i; if (n === 1) return 0; if (bon(s.groupe?.i)) return s.groupe.i; const g = enregistres(s); if (g.length === 1) return g[0];
  for (const nom of [s.ouverte, ...Object.keys(s.activites || {}), ...Object.keys(s.marche || {})]) { const i = nom == null ? -1 : par(nom); if (i >= 0) return i; }
  const lues = Object.keys(s.fiches || {}).map(Number).filter(bon); return lues.length === 1 ? lues[0] : -1;
}
// Le jour que donne le calendrier : celui du séjour en cours, sinon celui de la date de départ. null : pas aujourd'hui.
export function jourDuCalendrier(s, t, jour, ec = null) {
  const n = ec?.id === s.id ? Math.min(ec.jours, Math.max(1, jours(ec.debut, jour) + 1)) - 1 : s.criteres.date ? jours(s.criteres.date, jour) : -1, j = n < 0 ? -1 : etapeDuJour(t, n); return j < 0 ? null : j;
}
// Sans date, le premier jour pas encore enregistré.
export function jourPropose(s, t, jour, ec = null) { const j = jourDuCalendrier(s, t, jour, ec); if (j != null) return j; const faits = new Set((s.activites?.[t.nom] || []).map(x => x.j)), libre = t.etapes.findIndex((_, k) => !faits.has(k)); return Math.max(0, libre); }
// Dans l'ordre où l'on part : le séjour en cours, celui dont c'est la date, ceux déjà commencés, les prochains départs, puis les plus récents.
export function ordonner(l, jour, ec = null) {
  const rang = s => {
    if (ec?.id === s.id) return [0, 0]; const d = s.criteres.date ? jours(jour, s.criteres.date) : null, i = tracePrevue(s, ec), t = s.props[Math.max(0, i)], duree = dureeSejour(t);
    if (d != null && d <= 0 && d > -duree) return [1, -d]; const act = i >= 0 ? s.activites?.[t.nom] : null; if (act?.length && new Set(act.map(x => x.j)).size < t.etapes.length) return [2, -Math.max(...act.map(x => x.debut || 0))];
    if (d > 0 && i >= 0) return [3, d]; return [i >= 0 ? 4 : 5, -s.id];
  };
  return l.map(s => [s, rang(s)]).sort(([, a], [, b]) => a[0] - b[0] || a[1] - b[1]).map(([s]) => s);
}
