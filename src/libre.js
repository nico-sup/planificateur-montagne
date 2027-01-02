// L'activité libre : partir sans itinéraire, en disant seulement ce que l'on fait. Elle s'enregistre comme les autres, avec `sejour: null`, `x.libre` et `x.type`. Calculs purs, tout reste sur l'appareil.
import { REPRISE } from './activite.js';
import { massifDe, saison } from './collection.js';
import { monde, Relief, tuile, Z } from './relief.js';
import { ecrire, lireStock } from './stockage.js';
// `true` : sans GPS. En salle ou sur un mur, la position ne dit rien et viderait la batterie : seul le temps compte.
export const TYPES = { rando: ['Randonnée', 'marche'], trail: ['Course à pied', 'course'], skirando: ['Ski de rando', 'ski'], skifond: ['Ski de fond', 'skifond'], raquettes: ['Raquettes', 'raquette'], ferrata: ['Via ferrata', 'mousqueton'], alpi: ['Alpinisme', 'haut'], escalade: ['Escalade', 'escalade', true], renfo: ['Renforcement', 'renfo', true], muscu: ['Musculation', 'muscu', true], yoga: ['Yoga, étirements', 'yoga', true], autre: ['Autre sport', 'chrono', true] };
// Le type corrigé après coup. Ce qui a été mesuré reste ; le nom ne suit que s'il était celui du type.
export const corrigerType = (a, type) => ({ ...a, nom: a.nom === TYPES[a.x.type]?.[0] ? TYPES[type][0] : a.nom, x: { ...a.x, type } });
export const sansGps = k => !!TYPES[k]?.[2];
const CLE = 'pm-type-libre'; export const dernierType = () => { const k = lireStock(localStorage, CLE); return TYPES[k] ? k : null; }, retenirType = k => ecrire(localStorage, CLE, k);
// En courant, on parle en minutes par kilomètre ; à pied, en kilomètres par heure.
export function allure(km, s, type) { if (!(s > 120) || !(km > .05)) return null; if (type !== 'trail') return `${(km / s * 3600).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} km/h`; const m = Math.round(s / km); return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')} /km`; }

// Sans trace prévue, l'altitude vient du téléphone. Tenue par son baromètre, elle est gardée telle quelle. Sur un sentier, celle du relief est plus régulière ; sur une paroi, quelques mètres d'écart la fausseraient : on garde celle du téléphone.
const PAROI = ['ferrata', 'alpi'];
// Une trace ajoutée après coup garde les altitudes de son fichier, s'il en a.
export const aRecaler = x => !!x.libre && !x.relief && !x.baro && !(x.dit && x.max != null) && x.pts.length > 1 && (!PAROI.includes(x.type) || x.pts.filter(p => p[2] != null).length < x.pts.length / 2);
// La même activité, avec les altitudes de `alt(lon, lat)`. null si une seule manque : un dénivelé à moitié corrigé serait faux.
export function recaler(x, alt) {
  let ref = null, plus = 0, moins = 0, max = -Infinity, i = 0; const pts = [], etapes = x.etapes?.map(e => ({ ...e, dplus: 0, dmoins: 0 }));
  for (const p of x.pts) { const e = etapes?.findLast(y => y.de <= i), a = plus, b = moins; i++; const z = alt(p[0], p[1]); if (!Number.isFinite(z)) return null; if (p[4] === REPRISE || ref == null) ref = z; else if (Math.abs(z - ref) >= 10) { if (z > ref) plus += z - ref; else moins += ref - z; ref = z; } if (e) { e.dplus += Math.round(plus - a); e.dmoins += Math.round(moins - b); } max = Math.max(max, z); pts.push([p[0], p[1], Math.round(z), p[3], p[4]]); }
  return { ...x, ...(etapes ? { etapes } : {}), pts, dplus: Math.round(plus), dmoins: Math.round(moins), max: Math.round(max), relief: true };
}
// Seulement les tuiles sous la trace, et les voisines quand elle passe au bord.
export async function avecRelief(x, lire = tuile) {
  const r = new Relief(), l = new Map(); for (const [lon, lat] of x.pts) { const [a, b] = monde(lon, lat, Z); for (const u of [-.5, .5]) for (const v of [-.5, .5]) { const i = Math.floor((a + u) / 256), j = Math.floor((b + v) / 256); l.set(i * 1e6 + j, [i, j]); } }
  if (l.size > 60) return null; try { await Promise.all([...l].map(async ([k, [i, j]]) => r.tuiles.set(k, await lire(Z, i, j)))); } catch { return null; } return recaler(x, (lon, lat) => r.alt(lon, lat));
}

// Ce qu'une activité libre apporte à la collection : distance, montée, saison, massif. Pas de col, faute de tracé pour les nommer.
// `guide` : un séjour était suivi en même temps, ses kilomètres y sont déjà comptés.
export function bilanLibre({ id, nom, x }) {
  if (!x.libre || x.salle || !(x.km > .5) || !x.pts.length) return null; const p = x.pts[x.pts.length >> 1], date = new Date(x.debut).toLocaleDateString('sv-SE');
  return { cle: `libre|${id}`, sejour: id, nom, date, dates: x.etapes ? [...new Set(x.etapes.map(e => new Date(e.debut).toLocaleDateString('sv-SE')))] : [date], km: x.guide ? 0 : x.km, dplus: x.guide ? 0 : x.dplus, max: x.max || 0, cols: [], colsJour: 0, nuits: [], activite: x.type, pays: null, massif: x.guide ? null : massifDe({ etapes: [{ coords: [p] }] }), saisons: Math.abs(p[1]) >= 23 ? [saison(date, p[1])] : [], equipe: x.equipe?.length > 1 ? [...x.equipe].sort() : [], aube: null, tard: false, demitour: false, debut: x.debut, source: 'gps' };
}
export const bilansLibres = l => l.map(bilanLibre).filter(Boolean);
