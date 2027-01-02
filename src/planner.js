import { couchage, ouvertLe } from './toit.js'; import { preparerTentes, vitesse } from './tente.js';
import { ecrirePassages, lirePassages } from './passages.js';
import { cadreDe, cumul, dansAnneau, denivele, distance, distanceLigne, duree, echantillon, heures, presDe } from './geo.js';
import { altitudesIGN, itineraire, reglesAutour } from './services.js';
import { placer, ressemble, voeuxDe } from './envies.js';
import { CONSEIL_PRO, TECHNIQUE, activiteDe, viseDe } from './sac.js'; import { DURE_MAX, FACILE_MAX, cote, direCote } from './reseau.js';
import { beaute, calme, preparerDecor, semblables } from './classement.js';
import { departager, enBas, examiner, poidsHauts, SANS_TRACE_MAX, tropBas } from './ligne.js';
import { ecrireNuits, lireNuits, reserveSur, situerNuits } from './nuits.js';
import { ANCIEN, COUT_CROISEMENT, enCroisant, propres, redites, REPASSER, revient, surSesPas } from './redites.js';
import { autresLignes, differe, distinguer, nomsSur } from './variantes.js';

export const DEFAUT = { zone: '', arrivee: '', jours: 4, personnes: 2, mode: 'refuge', forme: 'boucle', voiture: 'arrivee', budget: 400, date: '', depart: '', kmMin: 10, kmMax: 21, kmTotal: '', denivele: false, dplusMin: 300, dplusMax: 1300, rythme: 4, sac: 3, eviterCables: true, eviterFerrata: true, ferrataDure: false, eviterGlacier: true, technique: false, rayonKm: '', notes: '', saison: 'ete', point: '', pointArrivee: '', activite: '', passages: '', nuits: '' };
const BORNES = { jours: [1, 21], personnes: [1, 20], budget: [0, 10000], kmMin: [0, 97], kmMax: [3, 100], kmTotal: [3, 600], dplusMin: [0, 2800], dplusMax: [200, 3500], rythme: [2.5, 10], sac: [1, 5], rayonKm: [5, 35] };
export const ECART_DPLUS = 200, ECART_KM = 3; // écart minimum entre les deux bouts de la fourchette
// Ce que la fourchette de distance veut dire pour le calcul. Dedans, une étape courte et une longue se valent presque : les jours peuvent varier.
// Elle ne fait jamais dépasser une journée raisonnable, à l'allure choisie : 12 h de marche l'été, 10 h l'hiver.
export const journee = c => (c.saison === 'hiver' ? 10 : 12);
export function allure(c) {
  const vite = vitesse(c), courante = Math.min((c.kmMin + c.kmMax) / 2 * 65, vite * 300), montee = (c.denivele ? Math.min(c.dplusMax, Math.max(c.dplusMin, courante)) : courante) / 100, ref = Math.max(3, Math.min((c.kmMin + c.kmMax) / 2, Math.max(c.kmMin, vite * (c.kmTotal ? journee(c) : 6.5) - montee)));
  const max = Math.min(c.kmMax, Math.max(c.kmMin, ref * 1.3, vite * journee(c) - montee)), cible = ref + montee, bas = c.kmMin + montee * .4, haut = max + montee;
  const ecart = (km, dplus) => (km < c.kmMin ? (c.kmMin - km) / ref : km > max ? (km - max) / ref : 0) * 1.5 + .35 * Math.min(1, Math.abs(km + dplus / 100 - cible) / cible) + (c.denivele ? Math.max(0, c.dplusMin - dplus, dplus - c.dplusMax) / Math.max(400, c.dplusMax) * 1.5 : 0);
  return { ref, max, cible, bas, haut, ecart, montee: montee * 100 };
}
// Rayon automatique : plus le séjour est long, plus il faut de place pour ne pas repasser au même endroit.
export const rayon = c => c.rayonKm || Math.min(32, Math.max(14, 6 + 2 * c.jours, Math.ceil(c.kmMin * c.jours / 5), Math.ceil(allure(c).ref * .55)));
// Distance voulue pour tout le trajet : elle donne la fourchette de chaque jour, large pour laisser des jours courts et des longs. Sur un seul jour, elle est serrée.
export const parJour = (total, jours) => { const j = total / jours, e = jours === 1 ? .12 : .4; return [Math.min(97, Math.round(j * (1 - e))), Math.min(100, Math.round(j * (1 + e)))]; };
// Écart avec la distance voulue, de 0 (dessus) à 1. À moins de 5 %, c'est la bonne distance.
export const ecartTotal = (km, total) => (total ? Math.min(1, Math.max(0, Math.abs(km - total) / total - .05)) : 0);
// Dès que trois séjours sont à moins de 15 % de la distance voulue, les autres sortent. Sinon, les plus proches d'abord.
export function bonneDistance(l, total, mini = 3) { if (!total) return l; const e = p => Math.abs(p.bilan.km - total) / total, bons = l.filter(p => e(p) <= .15); if (bons.length >= mini) return bons; const pres = [...l].sort((a, b) => e(a) - e(b)).slice(0, mini); return l.filter(p => e(p) <= .15 || pres.includes(p)); }
export function nettoyer(c) {
  const o = { ...DEFAUT }; if (c.kmJour && c.kmMin == null && c.kmMax == null) c = { ...c, kmMin: Math.round(c.kmJour * .6), kmMax: Math.round(c.kmJour * 1.3) }; // recherches enregistrées avec un chiffre unique
  if (c.dplusJour && c.denivele == null) c = { ...c, denivele: true, dplusMin: 0, dplusMax: c.dplusJour }; // recherches enregistrées avec une montée unique
  for (const k of Object.keys(DEFAUT)) {
    const v = c[k]; if (v == null || v === '') continue;
    if (k === 'passages') { o.passages = ecrirePassages(lirePassages(v)); continue; }
    if (k === 'nuits') { o.nuits = ecrireNuits(lireNuits(v)); continue; }
    if (BORNES[k]) { const n = Number(v); if (Number.isFinite(n)) o[k] = Math.min(BORNES[k][1], Math.max(BORNES[k][0], n)); }
    else if (typeof DEFAUT[k] === 'boolean') o[k] = v === true || v === 'true';
    else o[k] = String(v).slice(0, 600);
  }
  o.jours = Math.round(o.jours); if (o.kmTotal) { o.kmTotal = Math.round(o.kmTotal); [o.kmMin, o.kmMax] = parJour(o.kmTotal, o.jours); } if (o.nuits) o.nuits = ecrireNuits(lireNuits(o.nuits).filter(x => x.n < o.jours)); o.personnes = Math.round(o.personnes); o.sac = Math.round(o.sac);
  [o.kmMin, o.kmMax] = [Math.round(Math.min(o.kmMin, o.kmMax)), Math.round(Math.max(o.kmMin, o.kmMax))]; if (o.kmMax - o.kmMin < ECART_KM) { o.kmMax = Math.min(100, o.kmMin + ECART_KM); o.kmMin = o.kmMax - ECART_KM; }
  [o.dplusMin, o.dplusMax] = [Math.min(o.dplusMin, o.dplusMax), Math.max(o.dplusMin, o.dplusMax)]; if (o.dplusMax - o.dplusMin < ECART_DPLUS) o.dplusMin = Math.max(0, o.dplusMax - ECART_DPLUS);
  if (!['refuge', 'tente', 'mixte'].includes(o.mode)) o.mode = 'refuge';
  if (!['ete', 'hiver'].includes(o.saison)) o.saison = 'ete';
  if (o.saison === 'hiver') { if (o.mode === 'tente') o.mode = 'refuge'; o.eviterCables = o.eviterFerrata = o.eviterGlacier = true; } if (o.eviterFerrata) o.ferrataDure = false;
  if (!['boucle', 'traversee', 'libre'].includes(o.forme)) o.forme = 'boucle'; if (!['arrivee', 'depart', 'sans'].includes(o.voiture)) o.voiture = 'arrivee';
  // Une arrivée différente du départ, c'est une traversée. La même, c'est une boucle.
  if (o.arrivee && o.arrivee.trim().toLowerCase() === o.zone.trim().toLowerCase()) { o.arrivee = o.pointArrivee = ''; o.forme = 'boucle'; } else if (o.arrivee) o.forme = 'traversee'; else o.pointArrivee = '';
  // Montée maximale d'une étape. Option éteinte : seule compte la journée de marche raisonnable.
  o.dplusJour = o.denivele ? o.dplusMax : Math.round(vitesse(o) * journee(o) * 50);
  o.activite = activiteDe(o); if (o.activite === 'ferrata') o.technique = o.ferrataDure; else if (!TECHNIQUE[o.activite] || o.saison === 'hiver') o.technique = false;
  return o;
}
const SAC = { hiking: 1, mountain_hiking: 2, demanding_mountain_hiking: 3, alpine_hiking: 4, demanding_alpine_hiking: 5, difficult_alpine_hiking: 6 };
const mediane = l => { const t = l.slice().sort((a, b) => a - b); return t[Math.floor(t.length / 2)]; };
// Altitude sous laquelle on est « en vallée », propre à chaque massif.
export function seuilVallee(zone) {
  const alts = types => zone.lieux.filter(l => types.includes(l.type) && l.alt && !l.surplus).map(l => l.alt), h = alts(['refuge', 'cabane']), n = alts(['refuge', 'cabane', 'camping', 'gite']), k = alts(['col']);
  const s = h.length >= 3 ? mediane(h) - 300 : n.length >= 3 ? mediane(n) - 200 : k.length >= 2 ? mediane(k) - 1200 : 1500;
  return Math.min(s > 2600 ? 3000 : 2000, Math.max(300, Math.round(s / 100) * 100)); // 2 000 m au plus dans les Alpes, 3 000 m en Himalaya ou dans les Andes
}
// Ce qu'il faut monter au-dessus du seuil pour être vraiment là-haut, selon le massif.
export function margeHaute(zone) { const k = zone.lieux.filter(l => l.type === 'col' && l.alt && !l.surplus).map(l => l.alt); return k.length < 2 ? 600 : Math.min(600, Math.max(200, mediane(k) - seuilVallee(zone))); }
// Ce qui se passe entre la première montée et la dernière descente : c'est là qu'on veut rester en haut.
export function hauteur(etapes, seuil, marge = 600) {
  const p = []; let base = 0;
  for (const e of etapes) { const d = cumul(e.coords); e.coords.forEach((c, i) => p.push([base + d[i], c[2]])); base += d.at(-1); }
  let haut = 0; for (let i = 1; i < p.length; i++) if ((p[i][1] + p[i - 1][1]) / 2 >= seuil) haut += p[i][0] - p[i - 1][0];
  const a = p.findIndex(x => x[1] >= seuil), b = p.findLastIndex(x => x[1] >= seuil); let descentes = 0, creux = Infinity, debut = null, bas = 0;
  if (a >= 0) for (let i = a + 1; i <= b; i++) bas += (p[i][0] - p[i - 1][0]) * enBas((p[i][1] + p[i - 1][1]) / 2, seuil, marge);
  if (a >= 0) for (let i = a; i <= b; i++) {
    if (p[i][1] < seuil) { debut ??= p[i][0]; creux = Math.min(creux, p[i][1]); }
    else if (debut != null) { if (seuil - creux >= 100 || p[i][0] - debut >= 1500) descentes++; debut = null; creux = Infinity; }
  }
  return { partHaute: base ? haut / base : 0, descentes, basKm: bas / 1000 }; // `basKm` : kilomètres passés bas en cours de route, sans compter la première montée ni la dernière descente
}
export function terrain(segments) {
  const sol = { sentier: 0, piste: 0, route: 0, autre: 0 }, difficulte = { T1: 0, T2: 0, T3: 0, T4: 0, T5: 0, T6: 0, 'non renseigné': 0 }; let peuVisible = 0, balise = 0;
  for (const { m, tags } of segments) {
    const h = tags.highway || '';
    const type = /^(path|footway|bridleway|steps)$/.test(h) ? 'sentier' : h === 'track' ? 'piste' : h ? 'route' : 'autre';
    sol[type] += m;
    if (type !== 'route') { const s = SAC[tags.sac_scale]; difficulte[s ? `T${s}` : 'non renseigné'] += m; }
    if (tags.route_hiking_iwn || tags.route_hiking_nwn || tags.route_hiking_rwn) balise += m;
    if (/bad|horrible|^no$/.test(tags.trail_visibility || '')) peuVisible += m;
  }
  return { sol, difficulte, peuVisible, balise };
}
export function mesurer(points, trace, zone, criteres) {
  const { coords, segments } = trace, d = cumul(coords), alts = coords.map(c => c[2]);
  const km = d[d.length - 1] / 1000, { plus, moins } = denivele(alts), alertes = [], t = terrain(segments);
  if (trace.qualite) {
    // Trace calculée sur l'appareil : les étiquettes de chaque tronçon parcouru sont connues exactement.
    const somme = f => segments.reduce((a, s) => a + (f(s.tags) ? s.m : 0), 0), noms = f => [...new Set(segments.filter(s => f(s.tags) && s.tags.name).map(s => s.tags.name))].slice(0, 2).map(n => ` « ${n} »`).join(',');
    const vf = t => t.highway === 'via_ferrata' || t.via_ferrata_scale, cab = t => !vf(t) && ['safety_rope', 'assisted_trail', 'rungs', 'ladder'].some(k => t[k] === 'yes'), dur = t => (SAC[t.sac_scale] || 0) > criteres.sac;
    if (somme(vf)) { const l = segments.filter(s => vf(s.tags)).map(s => cote(s.tags)), n = l.includes(null) && !(Math.max(...l) > FACILE_MAX) ? null : Math.max(...l), dure = n == null || n > FACILE_MAX; alertes.push({ grave: criteres.eviterFerrata, code: 'ferrata', ...(dure ? { dure: true } : {}), texte: `Via ferrata${noms(vf)} sur la trace, ${direCote(n)}${dure ? `. ${CONSEIL_PRO}` : ''}` }); }
    if (somme(cab)) alertes.push({ grave: criteres.eviterCables, code: 'cables', texte: `Passage câblé ou échelles${noms(cab)} sur la trace` });
    if (somme(dur) > 20) alertes.push({ grave: somme(dur) > 300, code: 'difficulte', texte: `Environ ${Math.max(10, Math.round(somme(dur) / 10) * 10)} m plus difficiles que ton niveau maximal (T${criteres.sac})` });
    const vise = criteres.technique && viseDe(criteres); if (vise) { const n = vise.de, m = somme(t => (SAC[t.sac_scale] || 0) >= n && (SAC[t.sac_scale] || 0) <= criteres.sac); if (m > 50) alertes.push({ grave: false, code: 'technique', texte: `Environ ${m >= 1000 ? `${(m / 1000).toFixed(1).replace('.', ',')} km` : `${Math.round(m / 50) * 50} m`} de terrain technique (${n === 3 ? 'T3 et T4' : `T${n}`}). ${CONSEIL_PRO}` }); }
    const st = somme(t => t.trail_visibility === 'no'); if (st > 20) alertes.push({ grave: st > SANS_TRACE_MAX, code: 'sanstrace', texte: `Environ ${Math.max(10, Math.round(st / 10) * 10)} m sans trace au sol : par temps clair seulement, avec la trace GPX. Dans le brouillard, reste sur le chemin du bas (plan B)` });
    const g = trace.qualite.reduce((a, q) => a + (q.glacier || 0), 0); if (g > 15) alertes.push({ grave: criteres.eviterGlacier, code: 'glacier', texte: `Environ ${Math.max(10, Math.round(g / 10) * 10)} m sur un glacier d'après la carte` });
    const k = cadreDe(coords); for (const e of zone.equipes) if (e.type === 'passage délicat' && presDe(e.ligne[0], coords, 40, k)) alertes.push({ grave: false, code: 'delicat', texte: `Passage délicat signalé « ${e.nom} » sur la trace` });
    if (criteres.saison === 'hiver') { const x = trace.qualite.reduce((a, q) => a + q.expose, 0); if (x > 50) alertes.push({ grave: x > 1000, code: 'avalanche', texte: `Environ ${Math.round(x / 50) * 50} m sous ou près de pentes raides : bulletin d'avalanche indispensable` }); }
  }
  const ech = trace.qualite ? [] : echantillon(coords, 25);
  const boites = zone.equipes.map(e => ({ e, b: [Math.min(...e.ligne.map(p => p[0])) - .001, Math.min(...e.ligne.map(p => p[1])) - .001, Math.max(...e.ligne.map(p => p[0])) + .001, Math.max(...e.ligne.map(p => p[1])) + .001] }));
  // Un passage compte s'il est vraiment parcouru : au moins 60 % de sa ligne se trouve à moins de 8 m de la trace, et moins encore s'il est court : une échelle de 15 m qui part sur le côté reste tout entière près du sentier. Une via ferrata voisine, croisée ou qui part du sentier ne compte pas.
  const parcouru = (e, pres) => { if (e.ligne.length < 2) return pres.some(p => distance(p, e.ligne[0]) < 30); const m = cumul(e.ligne).at(-1), l = echantillon(e.ligne, m < 60 ? Math.max(1, m / 8) : Math.max(3, m / 60)), marge = Math.min(8, Math.max(2, m / 5)); return l.filter(p => distanceLigne(p, coords) < marge).length >= l.length * .6; };
  for (const { e, b } of ech.length ? boites : []) { const pres = ech.filter(p => p[0] > b[0] && p[0] < b[2] && p[1] > b[1] && p[1] < b[3]); if (pres.length && !/^acc[eè]s/i.test(e.nom) && parcouru(e, pres)) alertes.push({ grave: e.type === 'via ferrata' ? criteres.eviterFerrata : e.type === 'passage équipé' && criteres.eviterCables, code: e.type === 'via ferrata' ? 'ferrata' : e.type === 'passage équipé' ? 'cables' : 'delicat', texte: `${e.type === 'via ferrata' ? 'Via ferrata' : e.type === 'passage équipé' ? 'Passage câblé ou échelles' : 'Passage délicat signalé'}${e.nom ? ` « ${e.nom} »` : ''} sur la trace${e.type === 'via ferrata' ? `, ${direCote(cote({ via_ferrata_scale: e.cote }))}${criteres.ferrataDure ? `. ${CONSEIL_PRO}` : ''}` : ''}` }); }
  const cadre = l => [Math.min(...l.map(p => p[0])), Math.min(...l.map(p => p[1])), Math.max(...l.map(p => p[0])), Math.max(...l.map(p => p[1]))], ici = cadre(coords);
  const proches = ech.length ? zone.glaciers.map(a => [a, cadre(a)]).filter(([, b]) => b[0] < ici[2] && b[2] > ici[0] && b[1] < ici[3] && b[3] > ici[1]) : [];
  const g = ech.filter(p => proches.some(([a, b]) => p[0] > b[0] && p[0] < b[2] && p[1] > b[1] && p[1] < b[3] && dansAnneau(p, a))).length * 25;
  if (g >= 50) alertes.push({ grave: criteres.eviterGlacier, code: 'glacier', texte: `Environ ${Math.round(g / 50) * 50} m sur un glacier d'après la carte` });
  const alpin = metresDe(t.difficulte, 4); if (!trace.qualite && alpin > 50) alertes.push({ grave: criteres.sac < 4 && alpin > 300, code: 'difficulte', texte: `Environ ${Math.round(alpin / 10) * 10} m de sentier alpin (T4 ou plus)` });
  if (t.peuVisible > 300) alertes.push({ grave: false, code: 'visibilite', texte: `${(t.peuVisible / 1000).toFixed(1)} km de sentier peu visible` });
  for (const p of points) {
    const e = distanceLigne(p.coord, coords.map(c => c.slice(0, 2)));
    if (e > 300) alertes.push({ grave: true, code: 'ecart', texte: `La trace passe à ${Math.round(e)} m de « ${p.nom} » : point mal relié au réseau de sentiers` });
  }
  const h = duree(km, plus, vitesse(criteres)); // la neige et le sac de tente ralentissent
  const long = journee(criteres); // plus d'une journée de marche : on le dit, même si la fourchette l'autorise
  if (km > criteres.kmMax + .5) alertes.push({ grave: true, code: 'long', texte: `${km.toFixed(0)} km, au-delà de ton maximum de ${criteres.kmMax} km` });
  else if (h > long) alertes.push({ grave: true, code: 'long', texte: `${heures(h)} de marche sans les pauses, trop pour une journée à ton rythme` });
  else if (km < criteres.kmMin - .5) alertes.push({ grave: false, code: 'court', texte: `${km.toFixed(0)} km, en dessous de ton minimum de ${criteres.kmMin} km` });
  if (criteres.denivele && plus > criteres.dplusMax + 50) alertes.push({ grave: plus > criteres.dplusMax * 1.3, code: 'raide', texte: `${plus} m de montée, au-delà de ton maximum de ${criteres.dplusMax} m` });
  else if (criteres.denivele && plus < criteres.dplusMin - 50) alertes.push({ grave: false, code: 'plat', texte: `${plus} m de montée, en dessous de ton minimum de ${criteres.dplusMin} m` });
  return { km, dplus: plus, dmoins: moins, heures: h, max: Math.round(Math.max(...alts)), min: Math.round(Math.min(...alts)), alertes, terrain: t };
}
// Milieu des passages câblés proches : BRouter les évite pour de bon.
export function aContourner(zone, xy) {
  const m = .06, x = xy.map(p => p[0]), y = xy.map(p => p[1]);
  return zone.equipes.filter(e => e.type === 'passage équipé').map(e => { const i = Math.floor(e.ligne.length / 2), a = e.ligne[i]; return e.ligne.length > 2 ? a : [(e.ligne[0][0] + a[0]) / 2, (e.ligne[0][1] + a[1]) / 2]; })
    .filter(p => p[0] > Math.min(...x) - m && p[0] < Math.max(...x) + m && p[1] > Math.min(...y) - m && p[1] < Math.max(...y) + m && xy.every(q => distance(p, q) > 60)).slice(0, 40);
}
const limites = c => ({ kmMax: c.kmMax, heuresMax: journee(c) });
// Prix d'un chemin : la ligne haute ne peut pas coûter plus, inutile de chercher au-delà.
const prixDe = (ch, p, deja) => { let k = 0; for (const s of ch) { const i = Math.abs(s) - 1; k += (s > 0 ? p.dir : p.inv)[i] * (deja?.has(i) ? 3 : 1); } return k * (ch.length && new Set(ch.map(Math.abs)).size < ch.length ? 3 : 1); };
const hautsDe = (zone, w) => { if (zone.poids?.w !== w) return poidsHauts(zone.reseau, w, seuilVallee(zone)); return zone.poids.h ??= poidsHauts(zone.reseau, w, seuilVallee(zone)); };
// Deux noms connus sur la ligne haute, absents de la ligne basse. Calculé à la fin, sur les propositions gardées seulement.
export function nommerLignes(props, zone) {
  const l = [...zone.lieux.filter(x => x.type === 'col').map(x => ({ nom: x.nom, coord: x.coord, k: 0 })), ...zone.spots.filter(x => x.nom && /sommet|lac/.test(x.type)).map(x => ({ nom: x.nom, coord: x.coord, k: x.type === 'sommet' ? 1 : 2 }))];
  for (const p of props) for (const { ligne } of p.etapes) if (ligne?.chemins && !ligne.par) {
    const [h, b] = ligne.chemins.map(ch => zone.reseau.trace(ch).coords), lon = h.map(q => q[0]), lat = h.map(q => q[1]), d = cumul(h), place = x => { let m = Infinity, o = 0; h.forEach((q, i) => { const e = distance(q, x.coord); if (e < m) { m = e; o = d[i]; } }); return o; };
    const cadre = [Math.min(...lon) - .004, Math.min(...lat) - .003, Math.max(...lon) + .004, Math.max(...lat) + .003], pres = l.filter(({ coord: [x, y] }) => x > cadre[0] && x < cadre[2] && y > cadre[1] && y < cadre[3]).sort((x, y) => x.k - y.k), vus = [];
    for (const x of pres) { if (vus.length > 1) break; if (distanceLigne(x.coord, h) < (x.k === 2 ? 250 : 130) && distanceLigne(x.coord, b) > 400) vus.push(x); }
    ligne.par = vus.sort((x, y) => place(x) - place(y)).map(x => x.nom);
  }
  return props;
}
// Une étape complète à partir d'un chemin déjà calculé.
export function etapeDe(chemin, points, zone, criteres, ligne = null) {
  const trace = zone.reseau.trace(chemin); if (trace.coords.length < 2) throw new Error('Trace vide');
  return { points, coords: trace.coords, altitudes: 'relief', qualite: trace.qualite, segments: trace.segments, chemin, ...(ligne ? { ligne } : {}), ...mesurer(points, trace, zone, criteres) };
}
// Les lignes qui relient deux endroits : la première est celle de référence, les autres passent vraiment ailleurs. Mêmes interdits pour toutes.
const INTERDIT = /^(ferrata|cables|glacier|difficulte|sanstrace|avalanche)$/;
export function lignesPossibles(zone, c, a, b, { combien = 6, premiere = null, w = null } = {}) {
  const r = zone.reseau, de = r.noeudDe.get(a.id), fin = r.noeudDe.get(b.id); if (de == null || fin == null || de === fin) return []; w ??= zone.poids?.c === c ? zone.poids.w : r.poids(c, seuilVallee(zone));
  const l = premiere ? [premiere] : []; for (const [p, n] of [[w, combien + 2], [hautsDe(zone, w), 4]]) for (const ch of autresLignes(r, de, fin, p, { combien: n })) if (differe(r, ch, l)) l.push(ch);
  const et = l.map(ch => etapeDe(ch, [a, b], zone, c)); return et.filter((e, i) => !i || (!e.alertes.some(x => x.grave && INTERDIT.test(x.code)) && e.heures <= et[0].heures * 1.4)).slice(0, combien);
}
export async function tracerEtape(ids, zone, criteres, dejaPris, via = null) {
  const points = ids.map(id => zone.lieux.find(l => l.id === id) || zone.tentes?.find(l => l.id === id));
  const inconnu = ids.filter((_, i) => !points[i]);
  if (inconnu.length) throw new Error(`Identifiant inconnu : ${inconnu.join(', ')}`);
  if (points.length < 2) throw new Error('Il faut au moins deux points');
  const xy = points.map(p => p.coord), base = { sac: criteres.sac, ferrata: criteres.eviterFerrata ? 0 : criteres.ferrataDure ? DURE_MAX : FACILE_MAX }, interdits = criteres.eviterCables ? aContourner(zone, xy) : [];
  let trace, ligne = null;
  if (zone.reseau) {
    const r = zone.reseau, w = zone.poids?.c === criteres ? zone.poids.w : r.poids(criteres, seuilVallee(zone)), deja = dejaPris || new Set(), n = points.map(p => { if (!r.noeudDe.has(p.id)) throw new Error(`« ${p.nom} » n'est relié à aucun sentier de la carte`); return r.noeudDe.get(p.id); });
    r.situerCols(zone.lieux.filter(x => x.type === 'col'));
    // Carrefours des jours d'avant, sauf autour du départ et de l'arrivée du jour : sortir du refuge n'est pas un croisement.
    const revus = new Set(), bords = [n[0], n.at(-1)], kx = 111320 * Math.cos(r.py[n[0]] * Math.PI / 180); for (const v of deja.noeuds || []) if (bords.every(b => Math.hypot((r.px[v] - r.px[b]) * kx, (r.py[v] - r.py[b]) * 110570) > 400)) revus.add(v); deja.noeuds ??= new Set();
    const vus = Object.assign(new Set(deja), { noeuds: revus }), gene = l => r.dejaVu(l, deja) + 700 * r.croise(l, vus);
    const tracerA = (facteur, poids, plafond) => { const pris = new Set(deja), l = []; if (facteur !== ANCIEN) pris.noeuds = revus; for (let i = 1; i < n.length; i++) {
      const ch = via?.length || n[i - 1] === n[i] ? r.enPassant(n[i - 1], n[i], via || [], poids, plafond, pris, facteur) : r.chemin(r.essai(n[i - 1], poids, plafond, pris, n[i], facteur), n[i]); if (!ch?.length) return i;
      for (const s of ch) pris.add(Math.abs(s) - 1); l.push(...ch);
    } return l; };
    // Revenir sur ses pas ne se fait qu'en dernier recours : on cherche d'abord un vrai détour, et on le garde s'il tient dans la journée.
    const A = allure(criteres), effort = l => { let m = 0, haut = 0; for (const s of l) { const e = r.aretes[Math.abs(s) - 1]; m += e.m; haut += s > 0 ? e.haut : e.bas; } return { km: m / 1000, haut }; };
    const tracer = (poids, plafond = 400) => {
      const l = tracerA(ANCIEN, poids, plafond); if (!Array.isArray(l)) return l; const revu = gene(l); if (revu < 200) return l; const x = effort(l);
      for (const f of REPASSER) { const q = tracerA(f, poids, plafond * 2); if (!Array.isArray(q) || gene(q) > revu * .8) continue; const y = effort(q); if ((y.km <= Math.max(A.max, x.km) && y.haut <= Math.max(criteres.dplusJour, x.haut))) return q; }
      return l;
    };
    let l = tracer(w); if (!Array.isArray(l)) throw new Error(`Aucun chemin conforme à tes critères entre « ${points[l - 1].nom} » et « ${points[l].nom} »`);
    // Trop de vallée ou de route : on regarde si une ligne plus haute tient largement dans les critères.
    const seuil = seuilVallee(zone), marge = margeHaute(zone); if (tropBas(examiner(r, l, seuil, criteres, marge), criteres)) { const hw = hautsDe(zone, w), h = tracer(hw, prixDe(l, hw, deja) + .01), x = Array.isArray(h) && gene(h) <= gene(l) + 150 ? departager(r, l, h, seuil, criteres, limites(criteres), marge) : null; if (x) { ligne = Object.defineProperty({ ...x }, 'chemins', { value: [h, l] }); if (x.prise) l = h; } }
    for (const s of l) deja.add(Math.abs(s) - 1); r.passer(l, deja.noeuds);
    return etapeDe(l, points, zone, criteres, ligne);
  }
  if (interdits.length) try { trace = await itineraire(xy, { ...base, interdits }); } catch (e) { if (/surchargé/.test(e.message)) throw e; } // aucun autre chemin : on trace quand même, et on le signale
  trace ??= await itineraire(xy, base);
  if (trace.altitudes == null) { const c = await altitudesIGN(trace.coords); if (c) trace.coords = c; trace.altitudes = c ? 'IGN' : 'SRTM'; }
  if (trace.coords.length < 2) throw new Error('Trace vide');
  // Loin des Alpes, la carte donne rarement l'altitude des lieux : on la reprend de la trace.
  for (const [p, q] of [[points[0], trace.coords[0]], [points.at(-1), trace.coords.at(-1)]]) if (p.alt == null && q[2] != null && distance(p.coord, q) < 400) p.alt = Math.round(q[2]);
  return { points, coords: trace.coords, altitudes: trace.altitudes, qualite: null, ...mesurer(points, trace, zone, criteres) };
}
// Mètres cotés de `de` à `a`. Un séjour gardé d'une ancienne version ne connaît que « T4 et plus ».
export const metresDe = (d, de, a = 6) => { let m = de <= 4 && a >= 5 ? d['T4 et plus'] || 0 : 0; for (let n = de; n <= a; n++) m += d[`T${n}`] || 0; return m; };
// Ce que le séjour donne du niveau cherché, de 0 à 1 : sa part du chemin, et surtout le nombre de jours où on en fait vraiment.
export const JOUR_VISE = 400; // mètres dans la journée
export function tenueVisee(p, v) { const part = p.etapes.reduce((s, e) => s + metresDe(e.terrain.difficulte, v.de, v.a), 0) / 1000 / Math.max(1, p.bilan.km); return .4 * Math.min(1, part / (v.de === 5 ? .1 : .25)) + .6 * p.etapes.reduce((s, e) => s + Math.min(1, metresDe(e.terrain.difficulte, v.de, v.a) / JOUR_VISE), 0) / p.etapes.length; }
export function bilan(etapes, criteres, zone) {
  const s = k => etapes.reduce((a, e) => a + e[k], 0), sol = {}, difficulte = {};
  for (const e of etapes) { for (const k in e.terrain.sol) sol[k] = (sol[k] || 0) + e.terrain.sol[k]; for (const k in e.terrain.difficulte) difficulte[k] = (difficulte[k] || 0) + e.terrain.difficulte[k]; }
  const revu = redites(etapes.map(e => e.coords), zone?.lieux?.filter(l => l.type === 'col')), repete = revu.m;
  // Au-dessus de 3 000 m, on ne gagne pas plus de 500 m d'une nuit à l'autre sans repos.
  const mal = etapes.slice(0, -1).flatMap((e, i) => { const n = e.coords.at(-1)[2], avant = i ? Math.max(2500, etapes[i - 1].coords.at(-1)[2]) : 2500; return n > 3000 && n - avant > 550 ? [{ jour: i + 1, grave: true, code: 'altitude', texte: `nuit à ${Math.round(n)} m, montée trop rapide pour s'acclimater. Ajoute une nuit plus bas ou un jour de repos` }] : []; });
  const debut = etapes[0].coords[0], fin = etapes.at(-1).coords.at(-1);
  const seuil = zone ? seuilVallee(zone) : 1500, h = hauteur(etapes, seuil, zone ? margeHaute(zone) : 600), metres = Object.values(sol).reduce((a, b) => a + b, 0) || 1;
  const nuits = etapes.slice(0, -1).map(e => e.coords.at(-1)[2]), partBalisee = etapes.reduce((a, e) => a + (e.terrain.balise || 0), 0) / metres, partRoute = (sol.route || 0) / metres;
  // Sert seulement à classer les propositions entre elles.
  const caractere = 40 * h.partHaute + 25 * Math.max(0, 1 - h.descentes / Math.max(1, etapes.length - 1)) + 20 * (1 - partBalisee) + 10 * Math.max(0, 1 - repete / 1000 / Math.max(1, s('km')) * 3) + 5 * (1 - partRoute);
  return { seuil, ...h, partBalisee, nuitMoyenne: nuits.length ? Math.round(nuits.reduce((a, b) => a + b, 0) / nuits.length) : null, caractere, km: s('km'), dplus: s('dplus'), dmoins: s('dmoins'), heures: s('heures'), max: Math.max(...etapes.map(e => e.max)), min: Math.min(...etapes.map(e => e.min)), repeteKm: repete / 1000, demiTourKm: revu.long / 1000, croisements: revu.croisements.map(({ de, jour, col }) => ({ de, jour, col })), estBoucle: distance(debut, fin) < 500, sol, difficulte, graves: [...etapes.flatMap((e, i) => e.alertes.filter(a => a.grave).map(a => ({ jour: i + 1, ...a }))), ...mal] };
}
export function nuitsPossibles(zone, mode, jours = 2, hiver = false, personnes = 1, date = '', tous = false) {
  const fin = date && new Date(Date.parse(`${date}T12:00:00Z`) + (jours - 1) * 864e5).toISOString().slice(0, 10), ferme = l => !!date && !l.hiver && ouvertLe(l.ouverture, date) === false && ouvertLe(l.ouverture, fin) === false, ici = l => (tous || !l.surplus) && couchage(l, personnes) && !ferme(l) && !(l.type === 'cabane' && l.doute); // cabane peut-être fermée ou réservée au berger : jamais la seule nuit prévue
  // Lodges, auberges et hôtels ne comptent que là où les refuges manquent (Himalaya, Andes...).
  const refuges = zone.lieux.filter(l => l.type === 'refuge' && ici(l)).length, gites = mode !== 'tente' && refuges < 2 * (jours - 1);
  if (hiver) return zone.lieux.filter(l => ici(l) && (['refuge', 'gite'].includes(l.type) || (l.type === 'cabane' && mode !== 'refuge'))); // les campings sont fermés l'hiver, les auberges de vallée ouvertes
  // Sous tente : les campings qui l'acceptent, et à côté des refuges et des cabanes là où ce n'est pas interdit.
  if (mode === 'tente') return [...zone.lieux.filter(l => l.type === 'camping' && !l.sansTente && ici(l)), ...(zone.tentes || []).filter(l => l.regle.etat !== 'interdit')];
  return zone.lieux.filter(l => ici(l) && !l.sansTente && (l.type === 'gite' ? gites : mode === 'refuge' ? l.type === 'refuge' : ['refuge', 'cabane', 'camping'].includes(l.type)));
}
// Les mêmes, plus les nuits choisies par la personne. Quand elles sont toutes choisies, il n'y a plus rien d'autre à regarder.
const toutesChoisies = (zone, c) => c.jours > 1 && Array.from({ length: c.jours - 1 }, (_, i) => i + 1).every(n => zone.nuits?.has(n));
const nuitsPour = (zone, c) => { const f = [...(zone.nuits?.values() || [])]; return [...new Set(toutesChoisies(zone, c) ? f : [...nuitsPossibles(zone, c.mode, c.jours, c.saison === 'hiver', c.personnes, c.date), ...f])]; };
const paire = (a, b) => (a < b ? a + b : b + a);
// Sans IA : enchaîne des nuits à bonne distance, à partir des distances à vol d'oiseau.
// En hiver : seulement des villages et gares, les routes d'altitude et les parkings de départ étant souvent fermés.
export const accesPossibles = (zone, c, tous = false) => zone.lieux.filter(l => l.id[0] === 'A' && (tous || !l.surplus) && !(l.type === 'gare' && !zone.reseau && l.alt > 1900) && (!zone.reseau || zone.reseau.noeudDe.has(l.id)) && (c.saison !== 'hiver' || (l.type !== 'parking' && !(l.alt > 2100))));
// « Départ de… » : les accès les plus proches du lieu voulu.
export function departsPossibles(zone, c) {
  return zone.depart?.strict ? procheDe(accesPossibles(zone, c, true), zone.depart, zone.nuits?.size ? [700, 1500, 3000, 6000] : undefined) : accesPossibles(zone, c);
}
// Une commune de montagne est souvent placée au milieu de son territoire, loin de ses maisons : on reprend la position du village sur la carte des sentiers.
export function recaler(zone, lieu) {
  if (!lieu?.nom || /^-?\d/.test(lieu.nom)) return lieu; const nom = lieu.nom.split(',')[0], l = zone.lieux.filter(x => x.type === 'village' && distance(x.coord, lieu.coord) < 9000 && ressemble(nom, x.nom) === 3).sort((a, b) => distance(a.coord, lieu.coord) - distance(b.coord, lieu.coord))[0];
  return l && distance(l.coord, lieu.coord) > 250 ? { ...lieu, coord: l.coord } : lieu;
}
// Arrivée voulue : les accès les plus proches de ce lieu. Sans arrivée voulue, tous.
// Un parking du village choisi porte le nom du village : « Le Monêtier-les-Bains, parking Conchiers », pas « Conchiers » tout court.
export function situerAcces(zone) {
  for (const v of [zone.depart, zone.arrivee]) { const nom = v?.nom?.split(',')[0]; if (!nom || v.libre || /^-?\d/.test(nom)) continue;
    for (const l of zone.lieux) if (l.type === 'parking' && !l.commune && distance(l.coord, v.coord) < 700 && !ressemble(nom, l.nom) && !ressemble(l.nom, nom)) { l.commune = nom; l.nom = `${nom}, ${/parking/i.test(l.nom) ? l.nom : `parking ${l.nom}`}`; } }
}
export function arriveesPossibles(zone, c) { return zone.arrivee && !zone.arrivee.libre ? procheDe(accesPossibles(zone, c, true), zone.arrivee, [400, 1000, 3000, 6000]) : accesPossibles(zone, c); }
function procheDe(l, lieu, cercles = [3000, 6000]) {
  const d = l.map(a => [a, distance(a.coord, lieu.coord)]).sort((a, b) => a[1] - b[1]); for (const m of cercles) { const x = d.filter(([, v]) => v <= m); if (x.length) return x.slice(0, 20).map(([a]) => a); } return d.slice(0, 5).map(([a]) => a);
}
const bits = m => { let n = 0; for (; m; m &= m - 1) n++; return n; };
export function enchainements(zone, c, combien = 3, connus = new Map(), exclus = [], partage = .5) {
  const nuits = nuitsPour(zone, c).filter(l => !zone.reseau || zone.reseau.noeudDe.has(l.id)), acces = accesPossibles(zone, c), choisies = new Set(zone.nuits?.values()), toutes = toutesChoisies(zone, c);
  if (!acces.length) throw new Error(c.saison === 'hiver' ? "En hiver, l'app part d'un village ou d'une gare, car les parkings d'altitude sont souvent enneigés. Il n'y en a pas ici : agrandis le rayon." : 'Aucun village, gare ou parking trouvé dans la zone. Agrandis le rayon.');
  const petits = zone.lieux.filter(l => (l.type === 'refuge' || (l.type === 'cabane' && c.mode === 'mixte')) && !couchage(l, c.personnes)).length;
  const fermees = c.mode === 'tente' ? (zone.tentes || []).filter(l => l.regle.etat === 'interdit') : []; if (nuits.length < c.jours - 1 && !toutes && c.mode === 'tente') throw new Error(`L’app ne trouve que ${nuits.length} hébergement${nuits.length > 1 ? 's' : ''} sous tente ici pour ${c.jours - 1} nuit${c.jours > 2 ? 's' : ''}.${fermees.length ? ` La tente est interdite près de ${fermees.length} refuge${fermees.length > 1 ? 's' : ''}. ${fermees[0].regle.texte}` : ''} Essaie « Les deux », moins de jours, ou un autre secteur.`);
  if (nuits.length < c.jours - 1 && !toutes) throw new Error(`La carte ne connaît que ${nuits.length} hébergement${nuits.length > 1 ? 's' : ''} ici pour ${c.jours - 1} nuit${c.jours > 2 ? 's' : ''}. Essaie ${c.mode === 'mixte' ? 'moins de jours' : 'les nuits en mode mixte, moins de jours'} ou un autre secteur.${petits ? ` ${petits > 1 ? `${petits} abris écartés` : 'Un abri écarté'} : fermé, en ruine, ouvert au vent, ou trop petit pour ${c.personnes} personne${c.personnes > 1 ? 's' : ''}.` : ''}`);
  const A = allure(c), vol = 1000 / 1.55, cible = Math.min(A.ref, A.ref * .6 + A.montee / 100 * .4) * vol, estime = d => (d < c.kmMin * vol ? (c.kmMin * vol - d) / cible : d > A.max * vol ? (d - A.max * vol) / cible : 0) * 1.5 + .35 * Math.min(1, Math.abs(d - cible) / cible), cout = (a, b) => connus.dirige?.(a, b) ?? connus.get(paire(a.id, b.id)) ?? estime(distance(a.coord, b.coord));
  const arrivees = c.forme === 'boucle' ? [] : arriveesPossibles(zone, c), visee = !!zone.arrivee && !zone.arrivee.libre && c.forme === 'traversee', aPortee = new Map();
  const seuil = seuilVallee(zone), bas = l => l.alt ? Math.min(1, Math.max(0, seuil - l.alt) / 800) : l.type === 'camping' ? 0 : .3; // départs hauts et nuits hautes d'abord
  // Départ voulu : on préfère partir tout près, sans l'imposer si la description ne le demande pas.
  const loin = a => (zone.depart ? Math.min(.6, Math.max(0, distance(a.coord, zone.depart.coord) - (choisies.size ? 0 : 3000)) / (choisies.size ? 5000 : 25000)) : 0), nuitVoulue = connus.nuits || (() => 0), choix = (a, b) => (connus.variantes ? connus.variantes(a, b) : [{ x: cout(a, b), mask: 0, via: null }]);
  let faisceau = departsPossibles(zone, c).map(a => ({ s: [a], v: [], mask: 0, k: bas(a) * .4 + (a.sansRoute ? .3 : 0) + loin(a) }));
  const largeur = c.jours > 8 ? 1500 : 3000, voisins = new Map(), jumeaux = new Map();
  // Un refuge et son aire de bivouac à deux pas, c'est le même endroit : y revenir dormir ne se fait que faute de mieux.
  const deja = (s, n) => { let g = jumeaux.get(n); if (!g) jumeaux.set(n, g = nuits.filter(x => x !== n && distance(x.coord, n.coord) < 400)); return g.length && s.some((x, i) => i && g.includes(x)) ? 1.2 : 0; };
  // Deux journées dont les lignes droites se coupent : le séjour repassera sans doute au même endroit.
  const cote = (a, b, p) => Math.sign((b.coord[0] - a.coord[0]) * (p.coord[1] - a.coord[1]) - (b.coord[1] - a.coord[1]) * (p.coord[0] - a.coord[0]));
  const coupe = (s, n) => { const u = s.at(-1); let k = 0; for (let i = 1; i < s.length - 1; i++) { const a = s[i - 1], b = s[i]; if (a !== n && cote(a, b, u) * cote(a, b, n) < 0 && cote(u, n, a) * cote(u, n, b) < 0) k += .5; } return k; };
  const suivants = l => { if (!voisins.has(l)) voisins.set(l, nuits.flatMap(n => (n === l ? [] : choix(l, n)).flatMap(({ x, mask, via, gain = 0 }) => (x < .95 ? [{ n, x, via, mask: mask | nuitVoulue(n), k: x * x - gain + (n.type === 'bivouac' ? (n.regle?.etat === 'possible' ? .1 : n.regle?.douteux ? 1.2 : .4) : (n.places || n.type === 'camping' ? 0 : .3) + (n.recoupe || n.type === 'camping' ? 0 : .15)) + (n.type === 'gite' ? .1 : 0) + (n.cle ? .4 : 0) + (n.doute ? .6 : 0) + (c.saison === 'hiver' && !n.hiver && n.type !== 'cabane' ? .15 : 0) + bas(n) * .8 + (n.alt > 3000 && n.alt - Math.max(2500, l.alt || 2500) > 550 ? 1.5 : 0) }] : [])))); return voisins.get(l); }; // capacité inconnue : hébergement douteux ; +1,5 : montée trop rapide pour s'acclimater
  // Chaque combinaison d'envies satisfaites garde sa place dans la recherche : une ligne qui passe partout n'est pas évincée par une ligne plus facile.
  const elaguer = l => { l.sort((a, b) => a.k - b.k); if (!connus.variantes) return l.slice(0, largeur); const g = new Map(); for (const f of l) { let x = g.get(f.mask); if (!x) g.set(f.mask, x = []); x.push(f); } const part = Math.max(150, Math.floor(largeur / g.size)); return [...g.values()].flatMap(x => x.slice(0, part)); };
  const proche = (n, a, j, retour) => distance(n.coord, a.coord) <= retour && !(connus.dirige && j === c.jours - 1 && !choix(n, a).some(v => v.x <= .95));
  // Avec une arrivée voulue, chaque nuit doit laisser le temps de la rejoindre.
  const versArrivee = (n, j, retour) => { const k = `${n.id}|${j}`; if (!aPortee.has(k)) aPortee.set(k, arrivees.some(b => proche(n, b, j, retour))); return aPortee.get(k); };
  for (let j = 1; j < c.jours; j++) {
    const suite = [], fixe = zone.nuits?.get(j), retour = (c.jours - j) * Math.max(cible * 1.5, A.max * vol * 1.15) * (choisies.size ? 3 : 1); // une boucle doit garder le temps de rentrer
    for (const f of faisceau) for (const { n, k, mask, via } of suivants(f.s.at(-1))) {
      if (fixe ? n !== fixe || f.s.at(-1) === n : choisies.has(n)) continue; // nuit choisie : celle-là et pas une autre
      if ((!fixe && f.s.includes(n)) || (c.forme === 'boucle' && !proche(n, f.s[0], j, retour)) || (visee && !versArrivee(n, j, retour))) continue;
      suite.push({ s: [...f.s, n], v: [...f.v, via], mask: f.mask | mask, k: f.k + k + deja(f.s, n) + coupe(f.s, n) });
    }
    faisceau = elaguer(suite);
  }
  const finis = [];
  for (const f of faisceau) {
    const [a] = f.s;
    if (c.jours === 1) { if (c.forme !== 'boucle') for (const b of arrivees) if (b !== a) finis.push({ s: [a, b], v: [], mask: 0, k: cout(a, b) ** 2 });
      if (c.forme !== 'traversee') for (const v of zone.lieux.filter(l => l.type === 'col' || l.type === 'refuge')) finis.push({ s: [a, v, a], v: [], mask: 0, k: ((distance(a.coord, v.coord) * 2 - cible) / cible) ** 2 }); continue; }
    const fin = f.s.at(-1); if (c.forme !== 'traversee') for (const v of choix(fin, a)) if (!connus.dirige || v.x <= .95) finis.push({ s: [...f.s, a], v: [...f.v, v.via], mask: f.mask | v.mask, k: f.k + v.x ** 2 - (v.gain || 0) + coupe(f.s, a) });
    if (c.forme !== 'boucle') for (const b of arrivees) if (distance(a.coord, b.coord) > (visee ? 800 : 4000)) for (const v of choix(fin, b)) if (!connus.dirige || v.x <= .95) finis.push({ s: [...f.s, b], v: [...f.v, v.via], mask: f.mask | v.mask, k: f.k + v.x ** 2 - (v.gain || 0) + bas(b) * .4 + coupe(f.s, b) });
  }
  finis.sort((a, b) => a.k - b.k);
  const choisis = [], cles = exclus.map(s => new Set(s));
  const prendre = (l, limite) => { for (const f of l) {
    if (choisis.length >= limite) break; const cle = new Set(f.s.slice(1, -1).filter(x => !choisies.has(x)).map(x => x.id)); cle.mask = f.mask;
    if (toutes) { if (choisis.length < 6 && !choisis.some(o => o.mask === f.mask && distance(o.s.at(-1).coord, f.s.at(-1).coord) < (visee ? 9000 : 2500))) choisis.push(f); continue; } // seuls le départ et l'arrivée changent
    if (cles.some(o => (o.mask ?? f.mask) === f.mask && [...cle].filter(x => o.has(x)).length > cle.size * partage)) continue;
    choisis.push(f); cles.push(cle);
  } };
  // Les lignes qui respectent le plus la description d'abord, puis les autres.
  if (connus.variantes && finis.some(f => f.mask)) prendre([...finis].sort((a, b) => bits(b.mask) - bits(a.mask) || a.k - b.k), Math.ceil(combien * .7));
  prendre(finis, combien);
  return choisis.map(f => Object.assign(c.jours === 1 ? [f.s.map(x => x.id)] : f.s.slice(1).map((x, i) => Object.assign([f.s[i].id, x.id], f.v[i] ? { via: f.v[i] } : {})), { mask: f.mask }));
}

// Trace les meilleures suites une à une. Chaque vraie distance corrige l'estimation à vol d'oiseau,
// et une suite est abandonnée dès qu'une étape ne respecte pas les critères.
export async function chercherSansIA(zone, c, suivre, maxTraces = Math.max(24, c.jours * 4), pauseMs = 20000) {
  const voulus = c.jours > 7 ? 1 : 3; zone.nuits = situerNuits(zone, c);
  const connus = new Map(), souples = new Map(), exclus = [], bons = [], moyens = [], { ecart: ecartDe } = allure(c); let n = 0, sature = 0, erreur;
  const nommer = et => { const b = bilan(et, c, zone), v = et.length > 1 ? et.slice(0, -1).map(e => e.points.at(-1).nom).slice(0, 2).join(' et ') : et[0].points[1].nom; return { nom: `${b.estBoucle ? 'Boucle' : 'Traversée'} par ${v}`, accroche: '', atouts: [], limites: [], etapes: et, bilan: b }; };
  for (let tour = 0; tour < 60 + c.jours * 4 && n < maxTraces && sature < 9 && bons.length < voulus * 2 && bons.filter(p => !p.bilan.descentes && p.bilan.partBalisee < .4).length < voulus; tour++) {
    const [suite] = enchainements(zone, c, 1, connus, exclus); if (!suite) break;
    const et = []; let rate = false;
    for (const ids of suite) {
      const cle = paire(ids[0], ids.at(-1)), neuf = !connus.has(cle);
      if (neuf) { if (n >= maxTraces) { rate = true; break; } suivre(`Calcul sur les sentiers : ${++n} étape${n > 1 ? 's' : ''}`); }
      try {
        const e = await tracerEtape(ids, zone, c), ecart = ecartDe(e.km, e.dplus), graves = e.alertes.some(a => a.grave), redhibitoire = ecart > .6 || e.alertes.some(a => a.grave && a.code !== 'long' && a.code !== 'raide');
        if (!e.alertes.some(a => a.grave && a.code !== 'long' && a.code !== 'raide')) souples.set(cle, Math.min(.94, ecart / 2)); 
        const h = hauteur([e], seuilVallee(zone)), sauvage = h.descentes * .5 + (e.terrain.balise || 0) / 1000 / Math.max(1, e.km) * .3;
        connus.set(cle, ecart + sauvage + (redhibitoire ? 1.5 : graves ? .4 : 0)); et.push({ ...e, titre: e.points.map(p => p.nom).join(' → ') });
        // L'altitude réelle vient d'être connue : si la nuit monte trop vite, on cherche plus bas tant qu'il reste des essais.
        const z = e.points.at(-1).alt, avant = Math.max(2500, e.points[0].alt || 2500);
        if (redhibitoire || (neuf && n < maxTraces * .7 && suite.at(-1) !== ids && z > 3000 && z - avant > 550)) { rate = true; break; }
      } catch (e) { if (/surchargé/.test(e.message)) { if (bons.length || moyens.length) { sature = 9; rate = true; break; } if (++sature > (c.jours > 7 ? 5 : 2)) throw e; suivre('Serveur de calcul saturé, on patiente'); await new Promise(r => setTimeout(r, pauseMs)); rate = true; break; } erreur = e; connus.set(cle, 9); rate = true; break; }
    }
    if (rate) continue;
    const p = nommer(et); exclus.push(suite.slice(0, -1).map(s => s.at(-1)));
    (p.bilan.graves.length ? moyens : bons).push(p);
  }
  if (!bons.length && !moyens.length) {
    // Rien de conforme : on montre la moins mauvaise suite déjà tracée, avec ses alertes.
    const tous = { get: k => souples.get(k) ?? 99 }, [suite] = enchainements(zone, c, 1, tous, []);
    if (suite?.every(s => souples.has(paire(s[0], s.at(-1))))) { const et = []; for (const ids of suite) { const e = await tracerEtape(ids, zone, c); et.push({ ...e, titre: e.points.map(p => p.nom).join(' → ') }); } moyens.push(nommer(et)); }
  }
  if (!bons.length && !moyens.length) throw erreur ?? new Error("Aucun enchaînement ne respecte tes critères ici. Élargis la distance par jour, augmente la montée, ou change de zone.");
  for (const p of [...bons, ...moyens]) p.bilan = bilan(p.etapes, c, zone); // même seuil de vallée pour tous
  const risque = p => p.bilan.graves.some(a => a.code === 'altitude') ? 1 : 0, tri = l => l.sort((a, b) => risque(a) - risque(b) || b.bilan.caractere - a.bilan.caractere);
  return [...tri(bons), ...tri(moyens)].slice(0, 3);
}

const souffle = () => new Promise(r => setTimeout(r, 0));
// Poids des chemins, avec les refus de la description : un lieu à éviter ou une altitude à ne pas dépasser ferment vraiment les tronçons.
function poidsVoulus(zone, c, envies) {
  const r = zone.reseau, w = r.poids(c, seuilVallee(zone)), fermer = i => { w.dir[i] = w.inv[i] = Infinity; };
  if (envies?.altMax) r.aretes.forEach((a, i) => { if (a.zmax > envies.altMax + 10) fermer(i); });
  if (envies?.refus?.length) for (const [k, v] of placer(zone, { lieux: envies.refus }, w).entries()) { envies.refus[k].introuvable = !v.points.length && !v.aretes.size; for (const i of v.aretes) fermer(i); }
  return w;
}
// Recherche sur l'appareil : toutes les étapes possibles sont mesurées sur les vrais sentiers, puis les meilleurs enchaînements comparés en entier.
// `envies` : lieux et altitude tirés de la description. Ils deviennent des passages obligés, jamais des allers-retours.
export async function chercherLocal(zone, c, suivre, envies = null, combien = 8) {
  zone.depart = recaler(zone, zone.depart); zone.arrivee = recaler(zone, zone.arrivee); situerAcces(zone); if (c.mode === 'tente') await preparerTentes(zone, c, reglesAutour); zone.nuits = situerNuits(zone, c); const choisies = new Set([...zone.nuits.values()].map(l => l.id)), impose = l => choisies.has(l.id) || (choisies.size > 0 && l.id[0] === 'A'), lies = (a, b) => impose(a) && impose(b) && (choisies.has(a.id) || choisies.has(b.id));
  const r = zone.reseau, seuil = seuilVallee(zone), marge = margeHaute(zone), w = poidsVoulus(zone, c, envies), A = allure(c), { cible, bas: effortBas, haut: effortHaut } = A, max = Math.max(cible * 2.2, effortHaut * 1.3), loinDe = z => Math.max(0, effortBas - z, z - effortHaut) + .35 * Math.abs(z - cible);
  Object.defineProperty(zone, 'poids', { value: { c, w }, configurable: true });
  const contre = { dir: w.inv, inv: w.dir }, voeux = voeuxDe(zone, c, envies, w), actifs = voeux.filter(v => v.aretes.size), masque = new Uint16Array(r.aretes.length);
  for (const v of actifs) if (!(v.nuit && v.nuits.length)) for (const i of v.aretes) masque[i] |= v.bit;
  const nuitsVoulues = new Map(); for (const v of actifs) if (v.nuit) for (const id of v.nuits) nuitsVoulues.set(id, (nuitsVoulues.get(id) || 0) | v.bit);
  const but = actifs.reduce((a, v) => a | v.bit, 0), nuits = nuitsPour(zone, c).filter(l => r.noeudDe.has(l.id)), nb = n => Math.round(n).toLocaleString('fr-FR');
  const signe = i => i + 1, bouts = s => { const e = r.aretes[Math.abs(s) - 1]; return s > 0 ? [e.de, e.a] : [e.a, e.de]; }, prix = s => (s > 0 ? w.dir : w.inv)[Math.abs(s) - 1];
  // Le niveau cherché, tronçon par tronçon : une étape qui en donne plus garde sa place à côté de la plus courte.
  const vise = c.saison === 'hiver' ? null : viseDe(c), voulus = vise && r.aretes.map(a => { const s = SAC[r.voies[a.v].sac_scale] || 0; return s >= vise.de && s <= vise.a ? a.m : 0; }), palier = m => (m >= 1500 ? 3 : m >= 700 ? 2 : m >= 200 ? 1 : 0), cleVar = x => x.mask | palier(x.dur) << 16;
  const bilanChemin = ch => { let m = 0, haut = 0, grand = 0, creux = 0, mask = 0, dur = 0; for (const s of ch) { const i = Math.abs(s) - 1, e = r.aretes[i]; m += e.m; haut += s > 0 ? e.haut : e.bas; if (r.voies[e.v].grand) grand += e.m; creux += e.m * (c.saison === 'hiver' ? +(e.z < seuil) : enBas(e.z, seuil, marge)); mask |= masque[i]; if (voulus) dur += voulus[i]; } return { dur, km: m / 1000, haut, grand: grand / m, creux: creux / m, mask, via: null }; };

  // Quelques tronçons par envie, bien répartis : ils servent à enchaîner deux envies dans la même étape.
  const milieu = i => r.aretes[i].milieu, cols = new Set(zone.lieux.filter(l => l.type === 'col' && r.noeudDe.has(l.id)).map(l => r.noeudDe.get(l.id)));
  for (const v of actifs) {
    const l = [...v.aretes].sort((a, b) => (v.type === 'altitude' ? (cols.has(r.aretes[b].de) || cols.has(r.aretes[b].a)) - (cols.has(r.aretes[a].de) || cols.has(r.aretes[a].a)) : 0) || v.par.get(a).d - v.par.get(b).d); v.choix = []; v.reps = [];
    for (const i of l) { if (v.choix.length < 300 && (l.length <= 300 || !v.choix.some(j => distance(milieu(i), milieu(j)) < 250))) v.choix.push(i); if (v.reps.length < 7 && !v.reps.some(j => distance(milieu(i), milieu(j)) < 700)) v.reps.push(i); }
    v.arbres = new Map(); if (actifs.length > 1) for (const i of v.reps) for (const s of [signe(i), -signe(i)]) v.arbres.set(s, r.depuis(bouts(s)[1], w, max));
  }

  // Même choix qu'au moment de tracer : la ligne haute remplace le chemin de vallée si elle tient largement dans les critères.
  const hw = hautsDe(zone, w), arbresHauts = new Map(), monter = n => { let t = arbresHauts.get(n); if (!t) { if (arbresHauts.size > 90) arbresHauts.delete(arbresHauts.keys().next().value); arbresHauts.set(n, t = r.depuis(n, hw, max * 1.5)); } return t; };
  const relever = (ch, de, fin, via = [], choisi = false) => {
    let m = 0, haut = 0; for (const s of ch) { const e = r.aretes[Math.abs(s) - 1]; m += e.m; haut += s > 0 ? e.haut : e.bas; } if ((!choisi && (m / 1000 > A.max || haut > c.dplusJour * 1.1)) || !tropBas(examiner(r, ch, seuil, c, marge), c)) return ch;
    const l = []; let ou = de; for (const s of via) { const [u, v] = bouts(s), x = r.chemin(monter(ou), u); if (!x) return ch; l.push(...x, s); ou = v; } const f = r.chemin(monter(ou), fin); if (!f) return ch; l.push(...f);
    return r.repete(l) <= r.repete(ch) + 150 && departager(r, ch, l, seuil, c, limites(c), marge)?.prise ? l : ch;
  };
  // Les trajets depuis un même lieu servent à toutes les pistes : calculés et gardés une seule fois, sinon un téléphone manque de mémoire.
  const trajets = [new Map(), new Map()], depuisLieu = (n, retour) => { const m = trajets[+retour]; let t = m.get(n.id); if (!t) m.set(n.id, t = r.depuis(r.noeudDe.get(n.id), retour ? contre : w, impose(n) ? LOIN : max)); return t; };
  const mesurer1 = async (cj, tousDeparts) => {
    // Un calcul à l'aller et un au retour depuis chaque hébergement : inutile de partir de chaque village, sauf pour y imposer un passage.
    const etude = new Map(), departs = tousDeparts ? accesPossibles(zone, cj) : departsPossibles(zone, cj), arrivees = cj.forme === 'boucle' ? departs : arriveesPossibles(zone, cj), aller = new Map(), venir = new Map(); let i = 0;
    const noter = async () => { if (++i % 20 === 0) { suivre(`Étapes possibles mesurées : ${nb(etude.size)}`); await souffle(); } };
    const variantes = (a, b, direct) => {
      const max0 = lies(a, b) ? LOIN : max, l = direct ? [direct] : [], Fa = aller.get(a.id), Rb = venir.get(b.id); if (!but || !Fa || !Rb) return l; const vus = new Map(l.map(x => [cleVar(x), x]));
      const essayer = (cands, n) => { cands.sort((x, y) => x[0] - y[0]); let bons = 0; for (const [, via] of cands.slice(0, 9)) {
        const ch = []; let ou = null; for (const s of via) { const [u, v] = bouts(s), x = ou == null ? r.chemin(Fa, u) : r.chemin(ou, u); if (!x) { ch.length = 0; break; } ch.push(...x, s); ou = actifs.map(z => z.arbres.get(s)).find(Boolean) || null; if (s !== via.at(-1) && !ou) { ch.length = 0; break; } if (s === via.at(-1)) { const f = r.chemin(Rb, v); if (!f) { ch.length = 0; break; } ch.push(...f.reverse().map(q => -q)); } }
        if (!ch.length || r.repete(ch) > Math.max(150, r.longueur(ch) * .03)) continue; // aller-retour : refusé
        const x = { ...bilanChemin(relever(ch, r.noeudDe.get(a.id), r.noeudDe.get(b.id), via, lies(a, b))), via }, d = vus.get(cleVar(x)); if (d && d.km + d.haut / 100 <= x.km + x.haut / 100 + .01) { if (++bons >= n) break; continue; } vus.set(cleVar(x), x); l.push(x); if (++bons >= n) break;
      } };
      for (const v of actifs) { if (direct && direct.mask & v.bit && !(voulus && v.type === 'activite' && direct.dur < 700)) continue; const k = []; for (const j of v.choix) for (const s of [signe(j), -signe(j)]) { const [x, y] = bouts(s), z = Fa.cout[x] + prix(s) + Rb.cout[y]; if (z < max0) k.push([z, [s]]); } essayer(k, 2); }
      if (actifs.length > 1) { const k = []; for (const v of actifs) for (const [s, arbre] of v.arbres) { const d = Fa.cout[bouts(s)[0]] + prix(s); if (!(d < max0)) continue; for (const q of actifs) if (q !== v) for (const s2 of q.arbres.keys()) { const [x, y] = bouts(s2), z = d + arbre.cout[x] + prix(s2) + Rb.cout[y]; if (z < max0) k.push([z, [s, s2]]); } } essayer(k, 2); }
      return l.filter((x, _, t) => !t.some(y => y !== x && (y.mask & x.mask) === x.mask && y.mask !== x.mask && palier(y.dur) >= palier(x.dur) && y.km + y.haut / 100 <= x.km + x.haut / 100));
    };
    const bas = cj.jours > 1 ? nuits : departs;
    for (const n of bas) { aller.set(n.id, depuisLieu(n, false)); if (but || cj.jours > 1) venir.set(n.id, depuisLieu(n, true)); await noter(); }
    if (but && cj.jours > 1) { for (const n of departs) { aller.set(n.id, depuisLieu(n, false)); await noter(); } for (const n of arrivees) { venir.set(n.id, depuisLieu(n, true)); await noter(); } }
    else if (but) for (const n of arrivees) if (!venir.has(n.id)) { venir.set(n.id, depuisLieu(n, true)); await noter(); }
    const paires = cj.jours > 1 ? [...nuits.flatMap(a => nuits.map(b => [a, b])), ...departs.flatMap(a => nuits.map(b => [a, b])), ...arrivees.flatMap(b => nuits.map(a => [a, b]))] : departs.flatMap(a => arrivees.map(b => [a, b])); let faits = 0;
    for (const [a, b] of paires) {
      if (a === b) continue; const Fa = aller.get(a.id), Rb = venir.get(b.id); let ch = Fa ? r.chemin(Fa, r.noeudDe.get(b.id)) : null; if (!ch && Rb) ch = r.chemin(Rb, r.noeudDe.get(a.id))?.reverse().map(s => -s); if (!ch?.length) continue;
      etude.set(a.id + '>' + b.id, variantes(a, b, bilanChemin(relever(ch, r.noeudDe.get(a.id), r.noeudDe.get(b.id), [], lies(a, b))))); if (++faits % 400 === 0) await noter();
    }
    return { etude, departs, aller, venir };
  };
  const titrer = e => ({ ...e, titre: e.points.map(p => p.nom).join(' → ') });
  // Les tronçons déjà parcourus coûtent trois fois plus : d'un jour à l'autre, on préfère un autre chemin.
  const tracerSuite = async s => { const deja = new Set(), et = []; for (const ids of s) et.push(titrer(await tracerEtape([...ids], zone, c, deja, ids.via))); return et; };
  // Étape la plus démesurée par rapport à l'allure choisie.
  const demesure = p => Math.max(...p.etapes.map(e => Math.max(e.km / A.max * 1.3, e.dplus / c.dplusJour)));
  // En hauteur, oui, mais accessible : à beauté égale, la journée sans passage délicat ou difficile passe devant.
  // Refuges choisis : ce sont eux qui fixent la longueur des journées. Quelques kilomètres de plus en hauteur pèsent alors peu face à une ligne de vallée.
  const genres = envies?.genres || [], ete = c.saison !== 'hiver', fixe = ete && choisies.size > 0, rang = p => (ete ? .7 : .55) * p.bilan.caractere - (ete ? Math.min(60, (5 * p.bilan.basKm + 3 * (p.bilan.sol.route || 0) / 1000) / p.etapes.length) + 20 * p.etapes.filter(e => e.declasse).length : 0) + (ete ? .45 : .3) * p.beaute + (envies?.calme ? .5 : .15) * p.calme - surSesPas(p.bilan) + (vise ? 70 * tenueVisee(p, vise) : 0) - 160 * ecartTotal(p.bilan.km, c.kmTotal) - (fixe ? 8 : 25) * p.etapes.reduce((a, e) => a + A.ecart(e.km, e.dplus), 0) / p.etapes.length - 15 * p.bilan.graves.length - (ete ? 14 * p.etapes.filter(e => e.alertes.some(x => /^(delicat|difficulte)$/.test(x.code))).length / p.etapes.length : 0) - (fixe ? 10 : 40) * Math.max(0, demesure(p) - 1.4) - (p.bilan.graves.some(a => a.code === 'altitude') ? 60 : 0) - p.etapes.reduce((a, e) => a + (e.qualite || []).reduce((x, q) => x + (q.fiable ? 0 : q.m), 0) / 1000, 0) * 2;
  const former = etapes => {
    const b = bilan(etapes, c, zone), v = etapes.length > 1 ? etapes.slice(0, -1).map(e => e.points.at(-1).nom).slice(0, 2).join(' et ') : etapes[0].points.at(-1).nom, p = { nom: `${b.estBoucle ? 'Boucle' : 'Traversée'} par ${v}`, accroche: '', atouts: [], limites: [], etapes, bilan: b };
    p.beaute = beaute(p, zone, genres); p.calme = calme(p, zone); if (voeux.length) p.envies = voeux.map(x => repondre(p, x, r, c)); p.note = rang(p) + 60 * (p.envies || []).filter(x => x.ok).length;
    // Des centaines d'itinéraires sont comparés : une fois noté, chacun ne garde que la liste de ses tronçons. Le tracé des gagnants est refait à la fin, à l'identique.
    for (const e of etapes) if (e.chemin) delete e.coords, delete e.segments, delete e.qualite;
    return p;
  };
  const regarnir = p => { for (const e of p.etapes) if (!e.coords) { const { coords, segments, qualite } = r.trace(e.chemin); Object.assign(e, { coords, segments, qualite }); } };
  const complets = l => l.filter(p => !p.envies || p.envies.filter(x => x.ok).length >= actifs.length);
  const nuitsBits = n => nuitsVoulues.get(n.id) || 0, coutDe = (e, large) => (e.km > A.max / 1.3 * large || e.haut > c.dplusJour * large ? 9 : (e.km + e.haut / 100 < Math.min(cible * .35, effortBas) ? .6 : 0) + A.ecart(e.km, e.haut) / (large > 1.3 ? 2 : 1) + e.grand * .25 + e.creux * (ete ? .7 : .35));
  const connus = (etude, large) => { const prets = new Map(); const variantes = (a, b) => { const k = a.id + '>' + b.id; if (!prets.has(k)) prets.set(k, (etude.get(k) || []).map(e => { const x = coutDe(e, large); return { x: lies(a, b) && x > .9 ? .94 - .04 / x : x, mask: e.mask, via: e.via, gain: palier(e.dur) * .2 }; }).filter(v => v.x < 9)); return prets.get(k); }; return { variantes, nuits: nuitsBits, dirige: (a, b) => Math.min(9, ...variantes(a, b).map(v => v.x)), get: () => 9 }; };

  const mesures = new Map(), mesure = async cj => { const k = `${cj.forme === 'boucle'}|${!!zone.depart?.strict}|${!!zone.arrivee && !zone.arrivee.libre}`; if (!mesures.has(k)) mesures.set(k, await mesurer1(cj, false)); return mesures.get(k); };
  // Trace et compare les enchaînements d'un jeu de critères. `larges` : de combien on accepte de dépasser l'allure choisie.
  const comparer = async (cj, { etude, departs, aller, venir }, larges, combienSuites, profond) => {
    const props = []; let loin = !profond;
    if (cj.jours === 1) {
      const but1 = zone.lieux.filter(l => r.noeudDe.has(l.id) && /col|refuge|cabane/.test(l.type)), l = [];
      if (cj.forme !== 'traversee') for (const a of departs) {
        const arbre = aller.get(a.id), R = venir.get(a.id); for (const v of but1) { const x = arbre.cout[r.noeudDe.get(v.id)]; if (x > 0 && x < Math.max(cible * 1.2, effortHaut * .8)) l.push({ s: [a.id, v.id, a.id], k: loinDe(x * 1.5), n: 0 }); }
        // Une boucle d'un jour passe par une envie, ou par deux d'affilée.
        for (const v of actifs) { for (const j of v.reps) for (const s of [signe(j), -signe(j)]) { const z = arbre.cout[bouts(s)[0]] + prix(s) + R.cout[bouts(s)[1]]; if (z < Math.max(cible * 1.7, effortHaut * 1.25)) l.push({ s: [a.id, a.id], via: [s], k: loinDe(z * 1.15), n: 1 }); } for (const [s, t] of v.arbres) for (const q of actifs) if (q !== v) for (const s2 of q.arbres.keys()) { const z = arbre.cout[bouts(s)[0]] + prix(s) + t.cout[bouts(s2)[0]] + prix(s2) + R.cout[bouts(s2)[1]]; if (z < Math.max(cible * 1.7, effortHaut * 1.25)) l.push({ s: [a.id, a.id], via: [s, s2], k: loinDe(z * 1.05), n: 2 }); } }
      }
      if (cj.forme !== 'boucle') for (const [k, vs] of etude) for (const e of vs) l.push({ s: k.split('>'), via: e.via, k: loinDe(e.km + e.haut / 100), n: bits(e.mask) });
      l.sort((a, b) => b.n - a.n || a.k - b.k); const vus = new Map(), choisis = []; for (const n of [2, 1, 0]) choisis.push(...l.filter(x => x.n === n || (n === 2 && x.n > 2)).slice(0, n ? 60 : 160));
      for (const { s, via } of choisis) { const k = via ? `${s}|${via}` : s[1]; if ((vus.get(k) || 0) > (via ? 0 : 1)) continue; vus.set(k, (vus.get(k) || 0) + 1); try { props.push(former([titrer(await tracerEtape(s, zone, c, new Set(), via))])); } catch { /* étape impossible */ } if (props.length % 8 === 0) await souffle(); }
    } else for (const large of larges) {
      // Trop peu de séjours sans croisement : on regarde plus loin dans la liste avant d'élargir l'allure.
      const vues = new Set(); let plus = 0; const nets = () => complets(props).filter(p => !p.bilan.graves.length && !revient(p.bilan) && !enCroisant(p.bilan)).length;
      for (const tour of [1, 3]) { if (tour > 1 && (cj.jours > 7 || loin || nets() >= 12)) break; if (tour > 1) loin = true;
      const suites = enchainements(zone, cj, combienSuites * tour, connus(etude, large), [], tour > 1 ? .85 : cj.jours > 3 ? .7 : .5).filter(s => { const k = s.map(x => `${x}|${x.via || ''}`).join(); return !vues.has(k) && vues.add(k); });
      for (const [i, s] of suites.entries()) { if (tour > 1 && ++plus % 10 === 0 && (plus > 220 || nets() >= 24)) break; suivre(`Itinéraires comparés : ${i + 1} sur ${suites.length}`); try { props.push(former(await tracerSuite(s))); } catch { /* étape impossible */ } if (i % 3 === 0) await souffle(); } }
      if (complets(props).filter(p => !p.bilan.graves.length).length >= (cj.jours > 7 ? 1 : 2)) break;
    }
    return props.sort((a, b) => b.note - a.note);
  };
  // Refuges choisis : entre les deux mêmes toits, plusieurs lignes valent le coup. On les combine, et on compare des séjours entiers.
  const cleDe = e => `${e.chemin[0]}|${e.chemin[e.chemin.length >> 1]}|${e.chemin.length}|${Math.round(e.km * 100)}`;
  const diversifier = bases => {
    const memo = new Map(), sorties = [], vues = new Set(), noter = et => { const k = et.map(cleDe).join(); if (vues.has(k)) return; vues.add(k); compares++; sorties.push(former(et.map(e => ({ ...e })))); };
    for (const [n, p] of bases.entries()) {
      suivre(`Autres lignes entre tes refuges : ${n + 1} sur ${bases.length}`); regarnir(p); noter(p.etapes.map(e => ({ ...e }))); regarnir(p);
      const jours = p.etapes.map(e => { const [a, b] = [e.points[0], e.points.at(-1)], k = `${a.id}>${b.id}>${cleDe(e)}`; if (!memo.has(k)) memo.set(k, [e, ...lignesPossibles(zone, c, a, b, { premiere: e.chemin, w }).slice(1).map(titrer)].map(x => ({ e: x, s: former([{ ...x }]).note })).sort((x, y) => y.s - x.s)); return memo.get(k); });
      // Entre deux mêmes toits, une ligne haute qui tient passe toujours devant la ligne de vallée, quelle que soit la note.
      if (ete) for (const l of jours) if (l[0].e.declasse == null) { for (const x of l) x.e.declasse = l.some(y => y !== x && departager(r, x.e.chemin, y.e.chemin, seuil, c, limites(c), marge)?.prise); for (const x of l) if (x.e.declasse) x.s -= 20; l.sort((x, y) => y.s - x.s); }
      jours.forEach((l, j) => l.forEach(x => noter(jours.map((m, i) => (i === j ? x.e : m[0].e))))); // chaque ligne a sa chance, avec les meilleures des autres jours
      let suite = [{ et: [], s: 0 }]; for (const l of jours) suite = suite.flatMap(f => l.map(x => ({ et: [...f.et, x.e], s: f.s + x.s }))).sort((x, y) => y.s - x.s).slice(0, 20); suite.forEach(f => noter(f.et));
    }
    const mieux = Math.max(0, ...bases.map(p => (p.envies || []).filter(x => x.ok).length)); return sorties.filter(p => (p.envies || []).filter(x => x.ok).length >= mieux || !mieux).sort((x, y) => y.note - x.note);
  };
  // Le meilleur séjour d'abord, puis ceux qui montrent une ligne pas encore vue.
  const varier = l => {
    const pris = [], vues = Array.from({ length: c.jours }, () => []), neuf = p => p.etapes.filter((e, i) => differe(r, e.chemin, vues[i])).length;
    for (let reste = [...l]; pris.length < combien && reste.length;) { const p = reste.reduce((a, b) => (b.note + 8 * neuf(b) > a.note + 8 * neuf(a) ? b : a)); if (pris.length && !neuf(p)) break; p.etapes.forEach((e, i) => { if (differe(r, e.chemin, vues[i])) vues[i].push(e.chemin); }); pris.push(p); reste = reste.filter(x => x !== p); }
    return pris;
  };
  suivre('Étapes possibles mesurées'); let compares = 0;
  const essais = async (cj, libre, larges, n, profond = false) => { const avant = zone.depart, fin = zone.arrivee; if (libre === 'depart' && avant) zone.depart = { ...avant, strict: false }; if (libre === 'arrivee' && fin) zone.arrivee = { ...fin, libre: true }; try { const l = await comparer(cj, await mesure(cj), larges, n, profond); compares += l.length; return l; } finally { zone.depart = avant; zone.arrivee = fin; } };
  let props = [], echec = null; try { props = await essais(c, false, [1.3, 1.6, 2.2], c.jours > 7 ? 40 : 110, true); } catch (e) { if (e.name === 'Annule' || !(e instanceof Error) || !/hébergement|camping|village|parking/i.test(e.message) || !zone.depart?.strict) throw e; echec = e; }
  // Les séjours qui reviennent trop sur leurs pas sortent dès qu'il y a assez d'autres choix.
  const reussis = p => (p.envies || []).filter(x => x.ok).length;
  if (choisies.size) { if (!props.length && !echec) echec = pourquoiPas(zone, c, w); props = diversifier(props.slice(0, toutesChoisies(zone, c) ? 4 : 5)); }
  props = bonneDistance(propres(props, reussis, choisies.size ? 2 : 4), choisies.size ? 0 : c.kmTotal);
  // Points de passage choisis sur la carte : une proposition qui en oublie un n'est montrée que si aucune ne les tient tous.
  const imposes = actifs.filter(v => v.impose), tient = p => imposes.every(v => p.envies.some(x => x.ok && x.impose && x.nom === v.nom)), partiels = props; if (imposes.length) props = props.filter(tient);
  // Choix : les mieux notées, vraiment différentes, en gardant toujours la plus belle et la plus calme.
  const choisis = []; let pareil = c.jours === 1 ? .5 : .62;
  const prendre = (p, max = combien) => { if (!p || choisis.length >= max || choisis.includes(p) || choisis.some(q => (max === combien || reussis(q) >= reussis(p)) && semblables(p, q, zone) > pareil)) return false; choisis.push(p); return true; };
  const sain = p => !p.bilan.graves.length, sains = props.filter(sain), mieuxSain = Math.max(-1, ...sains.map(reussis));
  // Une étape trop longue pour l'allure choisie ne passe que si elle respecte mieux la description, ou s'il n'y a presque rien d'autre.
  const l = choisies.size ? varier(props) : props.filter(p => sain(p) || (demesure(p) < 1.75 && (reussis(p) > mieuxSain || sains.length < 3)));
  if (choisies.size) choisis.push(...l); else for (const p of l) { if (choisis.length >= combien - 2) break; prendre(p); }
  if (!choisies.size) for (const f of ['beaute', 'calme']) for (const p of [...sains].sort((a, b) => b[f] - a[f]).slice(0, 12)) if (prendre(p)) break;
  if (!choisies.size) for (const p of l) prendre(p);
  // Trop peu de lignes, ou une envie qui ne rentre pas : on change un critère, deux au plus, et on le dit sur la proposition.
  // Une variante qui respecte mieux la description que tout le reste a toujours sa place, même au-delà du nombre prévu.
  const mieux = () => Math.max(0, ...choisis.filter(p => demesure(p) <= 1.35).map(reussis)), voulu = Math.min(6, combien);
  const pistes = [zone.depart?.strict && { texte: 'Autre départ', libre: 'depart', cj: c }, c.forme === 'boucle' && { texte: 'En traversée', cj: { ...c, forme: 'traversee' } }, c.jours > 1 && c.jours < 21 && c.forme !== 'libre' && { texte: `${c.jours + 1} jours, en traversée`, cj: { ...c, jours: c.jours + 1, forme: 'traversee' }, plus: 2, large: c.jours < 7 }, ...[1, 2, 3, 4].filter(j => c.jours + j <= 21).map(j => ({ texte: `${c.jours + j} jours`, cj: { ...c, jours: c.jours + j }, plus: j })), zone.depart?.strict && c.forme === 'boucle' && { texte: 'Autre départ, en traversée', libre: 'depart', cj: { ...c, forme: 'traversee' } }, zone.arrivee && { texte: 'Autre arrivée', libre: 'arrivee', cj: c }].filter(p => p && !(choisies.size && (p.plus || choisis.length))); // refuges choisis : on ne change ni les jours ni le départ, sauf si rien ne passe
  for (const p of pistes) {
    const manque = mieux() < actifs.length; if (choisis.length >= voulu && !manque) break; if (p.plus > 1 && !manque) continue; if (choisis.length >= combien + (manque ? 2 : 0)) break;
    suivre(`Autres pistes : ${p.texte.toLowerCase()}`); await souffle(); let nv = []; try { nv = await essais(p.cj, p.libre, p.large ? [1.3, 1.6] : [1.3], p.large ? 110 : c.jours > 7 ? 15 : 45); } catch (e) { if (e.name === 'Annule' || e.constructor !== Error) throw e; continue; }
    const avant = mieux(); let n = 0; if (imposes.length) { partiels.push(...nv.filter(x => !tient(x)).map(x => Object.assign(x, { piste: p }))); nv = nv.filter(tient); } nv = propres(nv, reussis, 0).filter(x => (enCroisant(x.bilan) <= COUT_CROISEMENT.autre || reussis(x) > avant || !choisis.length) && (!c.kmTotal || Math.abs(x.bilan.km - c.kmTotal) <= c.kmTotal * .15) && demesure(x) <= (reussis(x) > avant ? 1.75 : 1.35) && x.bilan.graves.every(a => /long|raide/.test(a.code)) && (p.cj.forme !== 'traversee' || !x.bilan.estBoucle) && (!p.plus || p.plus < 2 || reussis(x) > avant)); // un ou deux jours de plus : seulement si ça sert
    for (const x of nv) { if (n >= (choisis.length < 4 ? 3 : 2)) break; x.variante = p.texte + (p.libre ? ` : ${(p.libre === 'arrivee' ? x.etapes.at(-1).points.at(-1) : x.etapes[0].points[0]).nom}` : ''); if (prendre(x, reussis(x) > avant ? combien + 2 : combien)) n++; else delete x.variante; }
  }
  // Petit massif : plutôt que de n'en montrer qu'une ou deux, on accepte des lignes un peu plus proches les unes des autres.
  if (!choisies.size && choisis.length < 3) { pareil = .85; for (const p of l) if (choisis.length >= 3 || !prendre(p, 3)) continue; }
  if (!choisis.length) for (const p of props.slice(0, 3)) prendre(p);
  if (!choisis.length && imposes.length) for (const p of partiels.filter(x => demesure(x) < 1.75).sort((a, b) => reussis(b) - reussis(a) || !!a.piste - !!b.piste || b.note - a.note)) { if (choisis.length >= 3) break; if (prendre(p) && p.piste) p.variante = p.piste.texte; }
  for (const p of partiels) delete p.piste;
  if (!choisis.length) throw echec || new Error(c.saison === 'hiver' ? "Aucun itinéraire d'hiver n'évite les pentes raides ici avec tes critères. C'est une réponse normale en haute montagne : essaie un secteur plus doux, moins de jours, ou l'été." : zone.arrivee ? `Aucune traversée jusqu’à ${zone.arrivee.nom} ne respecte tes critères. Change le nombre de jours, élargis la distance par jour, ou choisis une autre arrivée.` : "Aucun enchaînement ne respecte tes critères ici. Élargis la distance par jour, augmente la montée, accepte des nuits mixtes, ou change de secteur.");
  // Un séjour surtout en vallée ne reste que s'il manque de lignes hautes, ou s'il est seul à respecter le mieux la description ou le départ.
  const basse = p => ete && p.bilan.partHaute < .35; for (const p of choisis.filter(basse).sort((a, b) => a.note - b.note)) { const reste = choisis.filter(q => q !== p); if (reste.filter(q => !basse(q)).length >= 3 && reste.some(q => reussis(q) >= reussis(p)) && (p.variante || reste.some(q => !q.variante))) choisis.splice(choisis.indexOf(p), 1); }
  choisis.sort((a, b) => !!a.variante - !!b.variante || reussis(b) - reussis(a) || b.note - a.note);
  choisis.forEach(regarnir); if (choisies.size) { prevenir(choisis, zone, c); nommerJours(choisis, zone); }
  // Ce qui a été compris, et ce qui bloque quand tout ne rentre pas.
  if (voeux.length) choisis.envies = voeux.map(v => { const ok = p => p.envies.find(x => x.nom === v.nom)?.ok; return { nom: v.nom, type: v.type, nuit: !!v.nuit, ...(v.impose ? { impose: true } : {}), trouve: v.points[0]?.nom || null, combien: choisis.filter(ok).length, combienTels: choisis.filter(p => !p.variante && ok(p)).length, raison: v.raison || null }; });
  nommerLignes(choisis, zone); choisis.compares = compares; choisis.mesurees = Math.max(...[...mesures.values()].map(m => m.etude.size));
  return choisis;
}
const LOIN = 200; // km-effort : entre deux refuges choisis, on cherche même au-delà de l'allure voulue, et on le dit
// Une nuit choisie que l'app n'aurait pas prise d'elle-même : elle est gardée, et le problème est écrit sur la proposition.
function prevenir(props, zone, c) {
  for (const [n, l] of zone.nuits) { const t = reserveSur(l, { personnes: c.personnes, date: c.date, n, hiver: c.saison === 'hiver' }); if (!t) continue; const a = { grave: true, code: 'nuit', texte: t }; for (const p of props) if (p.etapes[n - 1]?.points.at(-1).id === l.id) { p.etapes[n - 1].alertes = [...p.etapes[n - 1].alertes, a]; p.bilan.graves = [...p.bilan.graves, { jour: n, ...a }]; } }
}
// Chaque jour, ce qui distingue cette ligne de celles des autres propositions.
export function nommerJours(props, zone) {
  const memo = new Map(), noms = e => { const k = e.chemin.join(); if (!memo.has(k)) memo.set(k, nomsSur(e.coords, zone)); return memo.get(k); };
  for (const p of props) p.etapes.forEach((e, i) => { e.par = distinguer(noms(e), [...new Set(props.filter(q => q !== p && q.etapes[i] && q.etapes[i].chemin.join() !== e.chemin.join()).map(q => noms(q.etapes[i])))]); });
  return props;
}
// Aucun chemin entre deux refuges choisis : dire lesquels, et ce qui bloque.
function pourquoiPas(zone, c, w) {
  const r = zone.reseau, seuil = seuilVallee(zone), A = departsPossibles(zone, c), B = c.forme === 'boucle' ? A : arriveesPossibles(zone, c), l = [A, ...Array.from({ length: c.jours - 1 }, (_, i) => (zone.nuits.has(i + 1) ? [zone.nuits.get(i + 1)] : null)), B], quoi = (x, j) => (j === 0 ? 'le départ' : j === c.jours ? 'l’arrivée' : `« ${x[0].nom} »`);
  const relie = (p, a, b) => { const but = new Set(b.map(x => r.noeudDe.get(x.id))), k = r.essai(a.map(x => r.noeudDe.get(x.id)).filter(n => n != null), p, LOIN).cout; return [...but].some(n => k[n] < Infinity); };
  for (let j = 0; j < c.jours; j++) { const a = l[j], b = l[j + 1]; if (!a || !b || relie(w, a, b)) continue;
    const essais = [[{ eviterCables: false }, 'par des câbles ou des échelles : accepte-les dans « Passages difficiles »'], [{ eviterFerrata: false }, 'par une via ferrata : accepte-la dans « Passages difficiles »'], [{ eviterFerrata: false, ferrataDure: true }, 'par une via ferrata difficile ou sans cotation : à n’accepter dans « Passages difficiles » qu’avec un guide ou une vraie expérience'], [{ eviterGlacier: false }, 'par un glacier : accepte-le dans « Passages difficiles », avec corde et crampons'], [{ sac: Math.min(6, c.sac + 1) }, `par un sentier plus difficile que T${c.sac} : change la difficulté maximale dans « Passages difficiles »`], [{ sac: 6, eviterCables: false, eviterFerrata: false, eviterGlacier: false }, 'par des passages techniques que tu as demandé d’éviter']];
    const t = essais.find(([o]) => relie(r.poids({ ...c, ...o }, seuil), a, b))?.[1]; return new Error(`Jour ${j + 1} : entre ${quoi(a, j)} et ${quoi(b, j + 1)}, ${t ? `le seul chemin connu passe ${t}, ou choisis un autre refuge` : 'aucun chemin de la carte ne convient. Choisis un autre refuge'}.`); }
  return null;
}
// Pour l'IA : mêmes chemins fermés et mêmes lieux que la recherche locale. Rend les envies situées et de quoi vérifier une proposition.
export function cadre(zone, c, envies) {
  zone.depart = recaler(zone, zone.depart); zone.arrivee = recaler(zone, zone.arrivee); situerAcces(zone); zone.nuits = situerNuits(zone, c); const w = poidsVoulus(zone, c, envies), voeux = voeuxDe(zone, c, envies, w); Object.defineProperty(zone, 'poids', { value: { c, w }, configurable: true });
  return { voeux, juger: p => (voeux.length ? { ...p, envies: voeux.map(v => repondre(p, v, zone.reseau)) } : p) };
}
// Une envie est tenue si la trace passe vraiment par un de ses tronçons, ou s'arrête dans le refuge demandé.
function repondre(p, v, r) {
  const base = { nom: v.nom, type: v.type, ok: false, ...(v.impose ? { impose: true } : {}) }; if (!v.aretes.size) return { ...base, raison: v.raison };
  if (v.nuit && v.nuits.length) { const i = p.etapes.slice(0, -1).findIndex(e => v.nuits.includes(e.points.at(-1).id)); if (i >= 0) return { ...base, ok: true, jour: i + 1, lieu: p.etapes[i].points.at(-1).nom, nuit: true }; }
  let mieux = null; p.etapes.forEach((e, j) => { for (const s of e.chemin) { const i = Math.abs(s) - 1; if (!v.aretes.has(i)) continue; const x = v.par.get(i); if (v.type === 'altitude' ? !mieux || x.z > mieux.x.z : !mieux || x.d < mieux.x.d - 20) mieux = { x, j }; } });
  if (!mieux || (v.minimum && p.etapes.flatMap(e => e.chemin).reduce((m, s) => m + (v.aretes.has(Math.abs(s) - 1) ? r.aretes[Math.abs(s) - 1].m : 0), 0) < v.minimum)) return base; if (v.type === 'altitude') return { ...base, ok: true, jour: mieux.j + 1, alt: Math.round(p.etapes[mieux.j].max), voulu: v.alt };
  // Tous les points portant ce nom sur le trajet, du plus proche au plus lointain : « refuge du Goléon, lac du Goléon ».
  const noms = []; for (const e of p.etapes) for (const s of e.chemin) { const x = v.par.get(Math.abs(s) - 1); if (x && !noms.some(n => n.nom === x.p.nom)) noms.push({ nom: x.p.nom, type: x.p.type, d: x.d }); }
  const dort = p.etapes.slice(0, -1).findIndex(e => v.nuits.includes(e.points.at(-1).id));
  return { ...base, ok: true, jour: mieux.j + 1, lieu: mieux.x.p.nom, lieux: noms.sort((a, b) => a.d - b.d).slice(0, 4).map(n => n.nom), ...(dort >= 0 ? { nuit: true, jour: dort + 1, lieu: p.etapes[dort].points.at(-1).nom } : {}), ...(v.nuit && dort < 0 ? { sansNuit: true } : {}) };
}
// Second contrôle, indépendant du premier : géométrie des glaciers et des passages équipés, et altitudes officielles de l'IGN en France.
// Après le second contrôle : un séjour qui passe par ce que tu as demandé d'éviter est retiré, sauf s'il ne reste presque rien d'autre. Il passe alors en dernier, avec son alerte.
export function ecarterInterdits(props, mini = 2) {
  const interdit = p => p.bilan.graves.some(a => /^(cables|ferrata|glacier)$/.test(a.code)), surs = props.filter(p => !interdit(p));
  return surs.length >= mini ? surs : [...surs, ...props.filter(interdit)];
}
export async function controler(p, zone, c, ign = false) {
  const etapes = [], fr = ign && await altitudesIGN(p.etapes.map(e => e.coords[Math.floor(e.coords.length / 2)])), alts = await Promise.all(p.etapes.map(e => fr ? altitudesIGN(e.coords) : null));
  for (const [i, e] of p.etapes.entries()) {
    const z = alts[i], coords = z || e.coords, segs = e.segments || [];
    const geo = mesurer(e.points, { coords, segments: segs }, zone, c), loc = e.alertes.filter(a => !/^(long|raide|court)$/.test(a.code)), codes = new Set(loc.map(a => a.code));
    etapes.push({ ...e, coords, altitudes: z ? 'IGN' : e.altitudes, dplus: geo.dplus, dmoins: geo.dmoins, heures: geo.heures, max: geo.max, min: geo.min, alertes: [...loc, ...geo.alertes.filter(a => !codes.has(a.code) && a.code !== 'difficulte' && a.code !== 'visibilite')], controle: true });
  }
  const b = bilan(etapes, c, zone);
  // L'altitude officielle a le dernier mot sur « 3 000 m ».
  return { ...p, etapes, bilan: b, ...(p.envies ? { envies: p.envies.map(x => (x.type === 'altitude' && x.ok ? { ...x, alt: Math.round(etapes[x.jour - 1].max), juste: etapes[x.jour - 1].max < x.voulu } : x)) } : {}) };
}
