// Trier et filtrer les séjours proposés : ce que chaque choix mesure, et comment il se dit. Aucun affichage ici.
import { heures } from './geo.js';
import { DEPART, partSoleil } from './ensoleillement.js';
const BEAUX = { lac: ['lac', 'lacs'], cascade: ['cascade', 'cascades'], 'point de vue': ['point de vue', 'points de vue'], sommet: ['sommet tout près', 'sommets tout près'] };
const nb = n => Math.round(n).toLocaleString('fr-FR'), km = v => (v < .95 ? `${Math.max(50, Math.round(v * 20) * 50)} m` : `${v.toFixed(1).replace('.', ',')} km`), pc = v => `${Math.round(v * 100)} %`;
export const parJour = p => p.bilan.heures / p.etapes.length;
export function beauxSpots(p) { const n = {}; for (const s of p.spots || []) if (BEAUX[s.type]) n[s.type] = (n[s.type] || 0) + 1; return { total: Object.values(n).reduce((a, b) => a + b, 0), n }; }
// Mètres difficiles (T3, câbles, versant raide) et très difficiles (T4 et plus, via ferrata, échelles, glacier). Les seconds comptent triple, et T5 encore plus.
export function technicite(p) {
  const s = p.etapes.flatMap(e => e.sections || []), d = p.bilan.difficulte || {}, m = s.length ? [2, 3].map(k => s.reduce((a, x) => a + (x.parts?.[k] || 0), 0)) : [d.T3 || 0, (d.T4 || 0) + (d.T5 || 0) + (d.T6 || 0) + (d['T4 et plus'] || 0)];
  return { dur: m[0], tres: m[1], note: m[0] + 3 * m[1] + 3 * ((d.T5 || 0) + (d.T6 || 0)) };
}
const jourMois = c => (c.date ? `le ${new Date(`${c.date}T12:00:00Z`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', timeZone: 'UTC' })}` : `à la mi-${c.saison === 'hiver' ? 'janvier' : 'juillet'}`);
const direSoleil = c => `Calculé avec le relief, à l’heure où tu passes, en partant à ${DEPART} h ${jourMois(c)}. Les arbres et les nuages ne sont pas comptés.`;
// nom : ce qu'on touche. val : la mesure. monte : du plus petit au plus grand tant qu'on n'a rien choisi, sinon l'inverse. dit : la mesure, écrite sur chaque séjour. note : sur quoi elle repose.
export const TRIS = {
  toi: { nom: 'Pour toi' },
  beaute: { nom: 'Beauté', val: p => p.beaute, dit: p => (p.beaute == null ? null : `Beauté ${p.beaute} sur 100`), note: () => 'Note calculée d’après la carte : lacs, cascades, points de vue, sommets et cols sur le chemin, et part du parcours en altitude. Ce n’est pas un avis.' },
  spots: { nom: 'Beaux spots', val: p => beauxSpots(p).total, dit: p => { const { total, n } = beauxSpots(p); return total ? Object.entries(BEAUX).filter(([t]) => n[t]).map(([t, x]) => `${n[t]} ${x[+(n[t] > 1)]}`).join(', ') : 'Aucun spot repéré sur la carte'; }, note: () => 'Nombre de lacs, cascades, points de vue et sommets que la carte place près du chemin.' },
  soleil: { nom: 'Soleil', soleil: true, val: partSoleil, dit: (p, c) => { const s = partSoleil(p, c); return s == null ? null : `Au soleil ${pc(s)} du temps`; }, note: direSoleil },
  technique: { nom: 'Difficulté', val: p => technicite(p).note, dit: p => { const { dur, tres } = technicite(p); return [tres >= 15 && `${km(tres / 1000)} très difficiles`, dur >= 60 && `${km(dur / 1000)} difficiles`].filter(Boolean).join(', ') || 'Aucun passage difficile'; }, note: () => 'Longueur des passages difficiles (T3, câbles) et très difficiles (T4 et plus, échelles, via ferrata). Avant de partir, renseigne-toi auprès d’un professionnel : guide, gardien ou office de montagne.' },
  court: { nom: 'Distance', monte: true, val: p => p.bilan.km, dit: p => `${km(p.bilan.km)} en tout`, note: () => 'Distance de tout le séjour.' },
  doux: { nom: 'Montée', monte: true, val: p => p.bilan.dplus, dit: p => `${nb(p.bilan.dplus)} m de montée en tout`, note: () => 'Dénivelé montant de tout le séjour.' },
  duree: { nom: 'Durée de marche', monte: true, val: parJour, dit: p => `${heures(parJour(p))} de marche par jour`, note: () => 'Temps de marche moyen par jour à ton rythme, sans les pauses.' },
  calme: { nom: 'Tranquillité', val: p => p.calme, dit: p => (p.calme == null ? null : `Calme ${p.calme} sur 100`), note: () => 'Estimé d’après la carte : grands itinéraires, routes, parkings et grands refuges attirent du monde.' },
  refuges: { nom: 'Note des refuges', val: p => p.refuges || null, dit: p => (p.refuges ? `Refuges ${p.refuges.toFixed(1).replace('.', ',')} sur 10` : null), note: () => 'Moyenne des notes des refuges où tu dors, d’après la carte.' },
  haut: { nom: 'Altitude', val: p => p.bilan.max, dit: p => `Point haut ${nb(p.bilan.max)} m`, note: () => 'Altitude du point le plus haut.' },
};
// Le sens : celui qu'on a choisi, sinon le plus utile pour cette mesure.
export const sensDe = (tri, sens) => (['croissant', 'decroissant'].includes(sens) ? sens : TRIS[tri]?.monte ? 'croissant' : 'decroissant');
// Rend [séjour, numéro], le premier d'abord. À égalité, l'ordre proposé. Sans mesure : à la fin, dans les deux sens.
export function classer(props, tri, c, sens) { const l = props.map((p, i) => [p, i]), f = TRIS[tri]?.val; if (!f) return l; const v = props.map(p => f(p, c) ?? null), k = sensDe(tri, sens) === 'croissant' ? 1 : -1; return l.sort(([, a], [, b]) => (v[a] === v[b] ? a - b : v[a] === null ? 1 : v[b] === null ? -1 : k * (v[a] - v[b]))); }

// ---- Filtres : une fourchette par mesure, bornée par les séjours trouvés ----
export const FILTRES = {
  km: { nom: 'Distance totale', pas: 1, val: p => p.bilan.km, lire: (a, b) => `${nb(a)} à ${nb(b)}\u00a0km` },
  dplus: { nom: 'Montée totale', pas: 100, val: p => p.bilan.dplus, lire: (a, b) => `${nb(a)} à ${nb(b)}\u00a0m` },
  duree: { nom: 'Marche moyenne par jour', pas: .25, val: parJour, lire: (a, b) => `${heures(a)} à ${heures(b)}`.replace(/(\d) h(?: (\d))?/g, (_, x, y) => `${x}\u00a0h${y ? `\u00a0${y}` : ''}`) },
  soleil: { nom: 'Part du temps au soleil', pas: 1, val: (p, c) => { const s = partSoleil(p, c); return s == null ? null : s * 100; }, lire: (a, b) => `${nb(a)} à ${nb(b)}\u00a0%`, note: direSoleil },
};
// Les deux bouts possibles, arrondis vers l'extérieur. Null : trop peu d'écart pour que choisir ait un sens, ou mesure inconnue.
export function bornes(k, props, c) { const { pas, val } = FILTRES[k], v = props.map(p => val(p, c)); if (!v.length || v.some(x => x == null)) return null; const a = Math.floor(Math.min(...v) / pas) * pas, b = Math.ceil(Math.max(...v) / pas) * pas; return Math.round((b - a) / pas) >= 2 ? [a, b] : null; }
// Une fourchette laissée à un bout ne filtre pas de ce côté : null.
export const passe = (p, filtres, c) => Object.entries(filtres || {}).every(([k, f]) => { const v = FILTRES[k]?.val(p, c); return v == null || !f || ((f[0] == null || v >= f[0]) && (f[1] == null || v <= f[1])); });
export const filtreActif = f => Object.values(f || {}).some(x => x && (x[0] != null || x[1] != null));
