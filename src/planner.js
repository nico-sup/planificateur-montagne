import { cumul, dansAnneau, denivele, distance, distanceLigne, duree, echantillon } from './geo.js';
import { altitudesIGN, itineraire } from './services.js';
import { placer } from './envies.js';
import { activiteDe } from './sac.js';
import { beaute, calme, preparerDecor, semblables } from './classement.js';

export const DEFAUT = { zone: '', jours: 4, personnes: 2, mode: 'refuge', forme: 'boucle', budget: 400, date: '', depart: '', kmJour: 16, dplusJour: 1000, rythme: 4, sac: 3, eviterCables: true, eviterFerrata: true, eviterGlacier: true, rayonKm: '', notes: '', saison: 'ete', point: '', activite: '' };
const BORNES = { jours: [1, 21], personnes: [1, 20], budget: [0, 10000], kmJour: [4, 45], dplusJour: [100, 3500], rythme: [2.5, 10], sac: [1, 5], rayonKm: [5, 35] };
// Rayon automatique : plus le séjour est long, plus il faut de place pour ne pas repasser au même endroit.
export const rayon = c => c.rayonKm || Math.min(32, Math.max(14, 6 + 2 * c.jours));
export function nettoyer(c) {
  const o = { ...DEFAUT };
  for (const k of Object.keys(DEFAUT)) {
    const v = c[k]; if (v == null || v === '') continue;
    if (BORNES[k]) { const n = Number(v); if (Number.isFinite(n)) o[k] = Math.min(BORNES[k][1], Math.max(BORNES[k][0], n)); }
    else if (typeof DEFAUT[k] === 'boolean') o[k] = v === true || v === 'true';
    else o[k] = String(v).slice(0, 600);
  }
  o.jours = Math.round(o.jours); o.personnes = Math.round(o.personnes); o.sac = Math.round(o.sac);
  if (!['refuge', 'tente', 'mixte'].includes(o.mode)) o.mode = 'refuge';
  if (!['ete', 'hiver'].includes(o.saison)) o.saison = 'ete';
  if (o.saison === 'hiver') { if (o.mode === 'tente') o.mode = 'refuge'; o.eviterCables = o.eviterFerrata = o.eviterGlacier = true; }
  if (!['boucle', 'traversee', 'libre'].includes(o.forme)) o.forme = 'boucle';
  o.activite = activiteDe(o);
  return o;
}
const SAC = { hiking: 1, mountain_hiking: 2, demanding_mountain_hiking: 3, alpine_hiking: 4, demanding_alpine_hiking: 5, difficult_alpine_hiking: 6 };
const mediane = l => { const t = l.slice().sort((a, b) => a - b); return t[Math.floor(t.length / 2)]; };
// Altitude sous laquelle on est « en vallée », propre à chaque massif.
export function seuilVallee(zone) {
  const alts = types => zone.lieux.filter(l => types.includes(l.type) && l.alt).map(l => l.alt), h = alts(['refuge', 'cabane']), n = alts(['refuge', 'cabane', 'camping', 'gite']), k = alts(['col']);
  const s = h.length >= 3 ? mediane(h) - 300 : n.length >= 3 ? mediane(n) - 200 : k.length >= 2 ? mediane(k) - 1200 : 1500;
  return Math.min(s > 2600 ? 3000 : 2000, Math.max(300, Math.round(s / 100) * 100)); // 2 000 m au plus dans les Alpes, 3 000 m en Himalaya ou dans les Andes
}
// Ce qui se passe entre la première montée et la dernière descente : c'est là qu'on veut rester en haut.
export function hauteur(etapes, seuil) {
  const p = []; let base = 0;
  for (const e of etapes) { const d = cumul(e.coords); e.coords.forEach((c, i) => p.push([base + d[i], c[2]])); base += d.at(-1); }
  let haut = 0; for (let i = 1; i < p.length; i++) if ((p[i][1] + p[i - 1][1]) / 2 >= seuil) haut += p[i][0] - p[i - 1][0];
  const a = p.findIndex(x => x[1] >= seuil), b = p.findLastIndex(x => x[1] >= seuil); let descentes = 0, creux = Infinity, debut = null;
  if (a >= 0) for (let i = a; i <= b; i++) {
    if (p[i][1] < seuil) { debut ??= p[i][0]; creux = Math.min(creux, p[i][1]); }
    else if (debut != null) { if (seuil - creux >= 100 || p[i][0] - debut >= 1500) descentes++; debut = null; creux = Infinity; }
  }
  return { partHaute: base ? haut / base : 0, descentes };
}
export function terrain(segments) {
  const sol = { sentier: 0, piste: 0, route: 0, autre: 0 }, difficulte = { T1: 0, T2: 0, T3: 0, 'T4 et plus': 0, 'non renseigné': 0 }; let peuVisible = 0, balise = 0;
  for (const { m, tags } of segments) {
    const h = tags.highway || '';
    const type = /^(path|footway|bridleway|steps)$/.test(h) ? 'sentier' : h === 'track' ? 'piste' : h ? 'route' : 'autre';
    sol[type] += m;
    if (type !== 'route') { const s = SAC[tags.sac_scale]; difficulte[!s ? 'non renseigné' : s >= 4 ? 'T4 et plus' : 'T' + s] += m; }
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
    if (somme(vf)) alertes.push({ grave: criteres.eviterFerrata, code: 'ferrata', texte: `Via ferrata${noms(vf)} sur la trace` });
    if (somme(cab)) alertes.push({ grave: criteres.eviterCables, code: 'cables', texte: `Passage câblé ou échelles${noms(cab)} sur la trace` });
    if (somme(dur) > 20) alertes.push({ grave: somme(dur) > 300, code: 'difficulte', texte: `Environ ${Math.max(10, Math.round(somme(dur) / 10) * 10)} m plus difficiles que ton niveau maximal (T${criteres.sac})` });
    const g = trace.qualite.reduce((a, q) => a + (q.glacier || 0), 0); if (g > 15) alertes.push({ grave: criteres.eviterGlacier, code: 'glacier', texte: `Environ ${Math.max(10, Math.round(g / 10) * 10)} m sur un glacier d'après la carte` });
    const ligne = coords.map(c => c.slice(0, 2)); for (const e of zone.equipes) if (e.type === 'passage délicat' && distanceLigne(e.ligne[0], ligne) < 40) alertes.push({ grave: false, code: 'delicat', texte: `Passage délicat signalé « ${e.nom} » sur la trace` });
    if (criteres.saison === 'hiver') { const x = trace.qualite.reduce((a, q) => a + q.expose, 0); if (x > 50) alertes.push({ grave: x > 1000, code: 'avalanche', texte: `Environ ${Math.round(x / 50) * 50} m sous ou près de pentes raides : bulletin d'avalanche indispensable` }); }
  }
  const ech = trace.qualite ? [] : echantillon(coords, 25);
  const boites = zone.equipes.map(e => ({ e, b: [Math.min(...e.ligne.map(p => p[0])) - .001, Math.min(...e.ligne.map(p => p[1])) - .001, Math.max(...e.ligne.map(p => p[0])) + .001, Math.max(...e.ligne.map(p => p[1])) + .001] }));
  // Un passage compte s'il est vraiment parcouru : au moins 60 % de sa ligne se trouve à moins de 8 m de la trace. Une via ferrata voisine, croisée ou qui part du sentier ne compte pas.
  const parcouru = (e, pres) => { if (e.ligne.length < 2) return pres.some(p => distance(p, e.ligne[0]) < 30); const l = echantillon(e.ligne, Math.max(3, cumul(e.ligne).at(-1) / 60)); return l.filter(p => distanceLigne(p, coords) < 8).length >= l.length * .6; };
  for (const { e, b } of ech.length ? boites : []) { const pres = ech.filter(p => p[0] > b[0] && p[0] < b[2] && p[1] > b[1] && p[1] < b[3]); if (pres.length && !/^acc[eè]s/i.test(e.nom) && parcouru(e, pres)) alertes.push({ grave: e.type === 'via ferrata' ? criteres.eviterFerrata : e.type === 'passage équipé' && criteres.eviterCables, code: e.type === 'via ferrata' ? 'ferrata' : e.type === 'passage équipé' ? 'cables' : 'delicat', texte: `${e.type === 'via ferrata' ? 'Via ferrata' : e.type === 'passage équipé' ? 'Passage câblé ou échelles' : 'Passage délicat signalé'}${e.nom ? ` « ${e.nom} »` : ''} sur la trace` }); }
  const cadre = l => [Math.min(...l.map(p => p[0])), Math.min(...l.map(p => p[1])), Math.max(...l.map(p => p[0])), Math.max(...l.map(p => p[1]))], ici = cadre(coords);
  const proches = ech.length ? zone.glaciers.map(a => [a, cadre(a)]).filter(([, b]) => b[0] < ici[2] && b[2] > ici[0] && b[1] < ici[3] && b[3] > ici[1]) : [];
  const g = ech.filter(p => proches.some(([a, b]) => p[0] > b[0] && p[0] < b[2] && p[1] > b[1] && p[1] < b[3] && dansAnneau(p, a))).length * 25;
  if (g >= 50) alertes.push({ grave: criteres.eviterGlacier, code: 'glacier', texte: `Environ ${Math.round(g / 50) * 50} m sur un glacier d'après la carte` });
  if (!trace.qualite && t.difficulte['T4 et plus'] > 50) alertes.push({ grave: criteres.sac < 4 && t.difficulte['T4 et plus'] > 300, code: 'difficulte', texte: `Environ ${Math.round(t.difficulte['T4 et plus'] / 10) * 10} m de sentier alpin (T4 ou plus)` });
  if (t.peuVisible > 300) alertes.push({ grave: false, code: 'visibilite', texte: `${(t.peuVisible / 1000).toFixed(1)} km de sentier peu visible` });
  for (const p of points) {
    const e = distanceLigne(p.coord, coords.map(c => c.slice(0, 2)));
    if (e > 300) alertes.push({ grave: true, code: 'ecart', texte: `La trace passe à ${Math.round(e)} m de « ${p.nom} » : point mal relié au réseau de sentiers` });
  }
  const h = duree(km, plus, criteres.rythme * (criteres.saison === 'hiver' ? .65 : 1)); // la neige ralentit
  if (km > criteres.kmJour * 1.3) alertes.push({ grave: true, code: 'long', texte: `${km.toFixed(0)} km, au-delà de ton objectif de ${criteres.kmJour} km` });
  if (plus > criteres.dplusJour * 1.3) alertes.push({ grave: true, code: 'raide', texte: `${plus} m de montée, au-delà de ton objectif de ${criteres.dplusJour} m` });
  return { km, dplus: plus, dmoins: moins, heures: h, max: Math.round(Math.max(...alts)), min: Math.round(Math.min(...alts)), alertes, terrain: t };
}
// Milieu des passages câblés proches : BRouter les évite pour de bon.
export function aContourner(zone, xy) {
  const m = .06, x = xy.map(p => p[0]), y = xy.map(p => p[1]);
  return zone.equipes.filter(e => e.type === 'passage équipé').map(e => { const i = Math.floor(e.ligne.length / 2), a = e.ligne[i]; return e.ligne.length > 2 ? a : [(e.ligne[0][0] + a[0]) / 2, (e.ligne[0][1] + a[1]) / 2]; })
    .filter(p => p[0] > Math.min(...x) - m && p[0] < Math.max(...x) + m && p[1] > Math.min(...y) - m && p[1] < Math.max(...y) + m && xy.every(q => distance(p, q) > 60)).slice(0, 40);
}
export async function tracerEtape(ids, zone, criteres, dejaPris, via = null) {
  const points = ids.map(id => zone.lieux.find(l => l.id === id));
  const inconnu = ids.filter((_, i) => !points[i]);
  if (inconnu.length) throw new Error(`Identifiant inconnu : ${inconnu.join(', ')}`);
  if (points.length < 2) throw new Error('Il faut au moins deux points');
  const xy = points.map(p => p.coord), base = { sac: criteres.sac, ferrata: !criteres.eviterFerrata }, interdits = criteres.eviterCables ? aContourner(zone, xy) : [];
  let trace;
  if (zone.reseau) {
    const r = zone.reseau, w = zone.poids?.c === criteres ? zone.poids.w : r.poids(criteres, seuilVallee(zone)), deja = dejaPris || new Set(), l = [];
    for (let i = 1; i < points.length; i++) {
      const [a, b] = [points[i - 1], points[i]].map(p => { if (!r.noeudDe.has(p.id)) throw new Error(`« ${p.nom} » n'est relié à aucun sentier de la carte`); return r.noeudDe.get(p.id); });
      const ch = via?.length || a === b ? r.enPassant(a, b, via || [], w, 400, deja) : r.chemin(r.depuis(a, w, 400, deja, b), b); if (!ch?.length) throw new Error(`Aucun chemin conforme à tes critères entre « ${points[i - 1].nom} » et « ${points[i].nom} »`);
      for (const s of ch) deja.add(Math.abs(s) - 1); l.push(...ch);
    }
    trace = r.trace(l); if (trace.coords.length < 2) throw new Error('Trace vide');
    return { points, coords: trace.coords, altitudes: 'relief', qualite: trace.qualite, segments: trace.segments, chemin: l, ...mesurer(points, trace, zone, criteres) };
  }
  if (interdits.length) try { trace = await itineraire(xy, { ...base, interdits }); } catch (e) { if (/surchargé/.test(e.message)) throw e; } // aucun autre chemin : on trace quand même, et on le signale
  trace ??= await itineraire(xy, base);
  if (trace.altitudes == null) { const c = await altitudesIGN(trace.coords); if (c) trace.coords = c; trace.altitudes = c ? 'IGN' : 'SRTM'; }
  if (trace.coords.length < 2) throw new Error('Trace vide');
  // Loin des Alpes, la carte donne rarement l'altitude des lieux : on la reprend de la trace.
  for (const [p, q] of [[points[0], trace.coords[0]], [points.at(-1), trace.coords.at(-1)]]) if (p.alt == null && q[2] != null && distance(p.coord, q) < 400) p.alt = Math.round(q[2]);
  return { points, coords: trace.coords, altitudes: trace.altitudes, qualite: null, ...mesurer(points, trace, zone, criteres) };
}
export function bilan(etapes, criteres, zone) {
  const s = k => etapes.reduce((a, e) => a + e[k], 0), sol = {}, difficulte = {};
  for (const e of etapes) { for (const k in e.terrain.sol) sol[k] = (sol[k] || 0) + e.terrain.sol[k]; for (const k in e.terrain.difficulte) difficulte[k] = (difficulte[k] || 0) + e.terrain.difficulte[k]; }
  const vus = new Map(); let repete = 0;
  etapes.forEach((e, j) => { for (let i = 1; i < e.coords.length; i++) {
    const a = e.coords[i - 1].slice(0, 2).join(), b = e.coords[i].slice(0, 2).join(), k = a < b ? a + '|' + b : b + '|' + a;
    if (vus.has(k)) repete += distance(e.coords[i - 1], e.coords[i]); else vus.set(k, j);
  } });
  // Au-dessus de 3 000 m, on ne gagne pas plus de 500 m d'une nuit à l'autre sans repos.
  const mal = etapes.slice(0, -1).flatMap((e, i) => { const n = e.coords.at(-1)[2], avant = i ? Math.max(2500, etapes[i - 1].coords.at(-1)[2]) : 2500; return n > 3000 && n - avant > 550 ? [{ jour: i + 1, grave: true, code: 'altitude', texte: `nuit à ${Math.round(n)} m, montée trop rapide pour s'acclimater. Ajoute une nuit plus bas ou un jour de repos` }] : []; });
  const debut = etapes[0].coords[0], fin = etapes.at(-1).coords.at(-1);
  const seuil = zone ? seuilVallee(zone) : 1500, h = hauteur(etapes, seuil), metres = Object.values(sol).reduce((a, b) => a + b, 0) || 1;
  const nuits = etapes.slice(0, -1).map(e => e.coords.at(-1)[2]), partBalisee = etapes.reduce((a, e) => a + (e.terrain.balise || 0), 0) / metres, partRoute = (sol.route || 0) / metres;
  // Sert seulement à classer les propositions entre elles.
  const caractere = 40 * h.partHaute + 25 * Math.max(0, 1 - h.descentes / Math.max(1, etapes.length - 1)) + 20 * (1 - partBalisee) + 10 * Math.max(0, 1 - repete / 1000 / Math.max(1, s('km')) * 3) + 5 * (1 - partRoute);
  return { seuil, ...h, partBalisee, nuitMoyenne: nuits.length ? Math.round(nuits.reduce((a, b) => a + b, 0) / nuits.length) : null, caractere, km: s('km'), dplus: s('dplus'), dmoins: s('dmoins'), heures: s('heures'), max: Math.max(...etapes.map(e => e.max)), min: Math.min(...etapes.map(e => e.min)), repeteKm: repete / 1000, estBoucle: distance(debut, fin) < 500, sol, difficulte, graves: [...etapes.flatMap((e, i) => e.alertes.filter(a => a.grave).map(a => ({ jour: i + 1, ...a }))), ...mal] };
}
const estOuvert = l => !/ferm|détruit|ruine/i.test(l.etat || '');
export function nuitsPossibles(zone, mode, jours = 2, hiver = false) {
  // Lodges, auberges et hôtels ne comptent que là où les refuges manquent (Himalaya, Andes...).
  const refuges = zone.lieux.filter(l => l.type === 'refuge' && estOuvert(l)).length, gites = mode !== 'tente' && refuges < 2 * (jours - 1);
  if (hiver) return zone.lieux.filter(l => estOuvert(l) && (['refuge', 'gite'].includes(l.type) || (l.type === 'cabane' && mode !== 'refuge'))); // les campings sont fermés l'hiver, les auberges de vallée ouvertes
  return zone.lieux.filter(l => estOuvert(l) && (l.type === 'gite' ? gites : mode === 'refuge' ? l.type === 'refuge' : mode === 'tente' ? l.type === 'camping' : ['refuge', 'cabane', 'camping'].includes(l.type)));
}
const paire = (a, b) => (a < b ? a + b : b + a);
// Sans IA : enchaîne des nuits à bonne distance, à partir des distances à vol d'oiseau.
// En hiver : seulement des villages et gares, les routes d'altitude et les parkings de départ étant souvent fermés.
export const accesPossibles = (zone, c) => zone.lieux.filter(l => l.id[0] === 'A' && !(l.type === 'gare' && !zone.reseau && l.alt > 1900) && (!zone.reseau || zone.reseau.noeudDe.has(l.id)) && (c.saison !== 'hiver' || (l.type !== 'parking' && !(l.alt > 2100))));
// « Départ de… » : les accès les plus proches du lieu voulu.
export function departsPossibles(zone, c) {
  const l = accesPossibles(zone, c); if (!zone.depart?.strict) return l;
  const d = l.map(a => [a, distance(a.coord, zone.depart.coord)]).sort((a, b) => a[1] - b[1]); for (const m of [3000, 6000]) { const x = d.filter(([, v]) => v <= m); if (x.length) return x.slice(0, 20).map(([a]) => a); } return d.slice(0, 5).map(([a]) => a);
}
const bits = m => { let n = 0; for (; m; m &= m - 1) n++; return n; };
export function enchainements(zone, c, combien = 3, connus = new Map(), exclus = [], partage = .5) {
  const nuits = nuitsPossibles(zone, c.mode, c.jours, c.saison === 'hiver').filter(l => !zone.reseau || zone.reseau.noeudDe.has(l.id)), acces = accesPossibles(zone, c);
  if (!acces.length) throw new Error(c.saison === 'hiver' ? "En hiver, l'app part d'un village ou d'une gare, car les parkings d'altitude sont souvent enneigés. Il n'y en a pas ici : agrandis le rayon." : 'Aucun village, gare ou parking trouvé dans la zone. Agrandis le rayon.');
  if (nuits.length < c.jours - 1) throw new Error(`La carte ne connaît que ${nuits.length} ${c.mode === 'tente' ? 'camping' : 'hébergement'}${nuits.length > 1 ? 's' : ''} ici pour ${c.jours - 1} nuit${c.jours > 2 ? 's' : ''}. Essaie ${c.mode === 'mixte' ? 'moins de jours' : 'les nuits en mode mixte, moins de jours'} ou un autre secteur.`);
  const cible = Math.min(c.kmJour, c.kmJour * .6 + c.dplusJour / 100 * .4) * 1000 / 1.55, cout = (a, b) => connus.dirige?.(a, b) ?? connus.get(paire(a.id, b.id)) ?? Math.abs(distance(a.coord, b.coord) - cible) / cible;
  const seuil = seuilVallee(zone), bas = l => l.alt ? Math.min(1, Math.max(0, seuil - l.alt) / 800) : l.type === 'camping' ? 0 : .3; // départs hauts et nuits hautes d'abord
  // Départ voulu : on préfère partir tout près, sans l'imposer si la description ne le demande pas.
  const loin = a => (zone.depart ? Math.min(.6, Math.max(0, distance(a.coord, zone.depart.coord) - 3000) / 25000) : 0), nuitVoulue = connus.nuits || (() => 0), choix = (a, b) => (connus.variantes ? connus.variantes(a, b) : [{ x: cout(a, b), mask: 0, via: null }]);
  let faisceau = departsPossibles(zone, c).map(a => ({ s: [a], v: [], mask: 0, k: bas(a) * .4 + (a.sansRoute ? .3 : 0) + loin(a) }));
  const largeur = c.jours > 8 ? 1500 : 3000, voisins = new Map();
  const suivants = l => { if (!voisins.has(l)) voisins.set(l, nuits.flatMap(n => (n === l ? [] : choix(l, n)).flatMap(({ x, mask, via }) => (x < .95 ? [{ n, x, via, mask: mask | nuitVoulue(n), k: x * x + (n.places || n.type === 'camping' ? 0 : .3) + (n.recoupe || n.type === 'camping' ? 0 : .15) + (n.type === 'gite' ? .1 : 0) + (c.saison === 'hiver' && !n.hiver && n.type !== 'cabane' ? .15 : 0) + bas(n) * .8 + (n.alt > 3000 && n.alt - Math.max(2500, l.alt || 2500) > 550 ? 1.5 : 0) }] : [])))); return voisins.get(l); }; // capacité inconnue : hébergement douteux ; +1,5 : montée trop rapide pour s'acclimater
  // Chaque combinaison d'envies satisfaites garde sa place dans la recherche : une ligne qui passe partout n'est pas évincée par une ligne plus facile.
  const elaguer = l => { l.sort((a, b) => a.k - b.k); if (!connus.variantes) return l.slice(0, largeur); const g = new Map(); for (const f of l) { let x = g.get(f.mask); if (!x) g.set(f.mask, x = []); x.push(f); } const part = Math.max(150, Math.floor(largeur / g.size)); return [...g.values()].flatMap(x => x.slice(0, part)); };
  const proche = (n, a, j, retour) => distance(n.coord, a.coord) <= retour && !(connus.dirige && j === c.jours - 1 && !choix(n, a).some(v => v.x <= .95));
  for (let j = 1; j < c.jours; j++) {
    const suite = [], retour = (c.jours - j) * cible * 1.5; // une boucle doit garder le temps de rentrer
    for (const f of faisceau) for (const { n, k, mask, via } of suivants(f.s.at(-1))) {
      if (f.s.includes(n) || (c.forme === 'boucle' && !proche(n, f.s[0], j, retour))) continue;
      suite.push({ s: [...f.s, n], v: [...f.v, via], mask: f.mask | mask, k: f.k + k });
    }
    faisceau = elaguer(suite);
  }
  const finis = [];
  for (const f of faisceau) {
    const [a] = f.s;
    if (c.jours === 1) { if (c.forme !== 'boucle') for (const b of acces) if (b !== a) finis.push({ s: [a, b], v: [], mask: 0, k: cout(a, b) ** 2 });
      if (c.forme !== 'traversee') for (const v of zone.lieux.filter(l => l.type === 'col' || l.type === 'refuge')) finis.push({ s: [a, v, a], v: [], mask: 0, k: ((distance(a.coord, v.coord) * 2 - cible) / cible) ** 2 }); continue; }
    const fin = f.s.at(-1); if (c.forme !== 'traversee') for (const v of choix(fin, a)) if (!connus.dirige || v.x <= .95) finis.push({ s: [...f.s, a], v: [...f.v, v.via], mask: f.mask | v.mask, k: f.k + v.x ** 2 });
    if (c.forme !== 'boucle') for (const b of acces) if (distance(a.coord, b.coord) > 4000) for (const v of choix(fin, b)) if (!connus.dirige || v.x <= .95) finis.push({ s: [...f.s, b], v: [...f.v, v.via], mask: f.mask | v.mask, k: f.k + v.x ** 2 + bas(b) * .4 });
  }
  finis.sort((a, b) => a.k - b.k);
  const choisis = [], cles = exclus.map(s => new Set(s));
  const prendre = (l, limite) => { for (const f of l) {
    if (choisis.length >= limite) break; const cle = new Set(f.s.slice(1, -1).map(x => x.id)); cle.mask = f.mask;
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
  const voulus = c.jours > 7 ? 1 : 3;
  const connus = new Map(), souples = new Map(), exclus = [], bons = [], moyens = [], cible = c.kmJour + c.dplusJour / 100; let n = 0, sature = 0, erreur;
  const nommer = et => { const b = bilan(et, c, zone), v = et.length > 1 ? et.slice(0, -1).map(e => e.points.at(-1).nom).slice(0, 2).join(' et ') : et[0].points[1].nom; return { nom: `${b.estBoucle ? 'Boucle' : 'Traversée'} par ${v}`, accroche: '', atouts: [], limites: [], etapes: et, bilan: b }; };
  for (let tour = 0; tour < 60 + c.jours * 4 && n < maxTraces && sature < 9 && bons.length < voulus * 2 && bons.filter(p => !p.bilan.descentes && p.bilan.partBalisee < .4).length < voulus; tour++) {
    const [suite] = enchainements(zone, c, 1, connus, exclus); if (!suite) break;
    const et = []; let rate = false;
    for (const ids of suite) {
      const cle = paire(ids[0], ids.at(-1)), neuf = !connus.has(cle);
      if (neuf) { if (n >= maxTraces) { rate = true; break; } suivre(`Calcul sur les sentiers : ${++n} étape${n > 1 ? 's' : ''}`); }
      try {
        const e = await tracerEtape(ids, zone, c), ecart = Math.abs(e.km + e.dplus / 100 - cible) / cible, graves = e.alertes.some(a => a.grave), redhibitoire = ecart > .6 || e.alertes.some(a => a.grave && a.code !== 'long' && a.code !== 'raide');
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
  if (!bons.length && !moyens.length) throw erreur ?? new Error("Aucun enchaînement ne respecte tes critères ici. Augmente les km ou la montée par jour, ou change de zone.");
  for (const p of [...bons, ...moyens]) p.bilan = bilan(p.etapes, c, zone); // même seuil de vallée pour tous
  const risque = p => p.bilan.graves.some(a => a.code === 'altitude') ? 1 : 0, tri = l => l.sort((a, b) => risque(a) - risque(b) || b.bilan.caractere - a.bilan.caractere);
  return [...tri(bons), ...tri(moyens)].slice(0, 3);
}

const souffle = () => new Promise(r => setTimeout(r, 0));
// Poids des chemins, avec les refus de la description : un lieu à éviter ou une altitude à ne pas dépasser ferment vraiment les tronçons.
function poidsVoulus(zone, c, envies) {
  const r = zone.reseau, w = r.poids(c, seuilVallee(zone)), fermer = i => { w.dir[i] = w.inv[i] = Infinity; };
  if (envies?.altMax) r.aretes.forEach((a, i) => { if (a.c.some(q => q[2] > envies.altMax + 10)) fermer(i); });
  if (envies?.refus?.length) for (const [k, v] of placer(zone, { lieux: envies.refus }, w).entries()) { envies.refus[k].introuvable = !v.points.length && !v.aretes.size; for (const i of v.aretes) fermer(i); }
  return w;
}
// Recherche sur l'appareil : toutes les étapes possibles sont mesurées sur les vrais sentiers, puis les meilleurs enchaînements comparés en entier.
// `envies` : lieux et altitude tirés de la description. Ils deviennent des passages obligés, jamais des allers-retours.
export async function chercherLocal(zone, c, suivre, envies = null, combien = 8) {
  const r = zone.reseau, seuil = seuilVallee(zone), w = poidsVoulus(zone, c, envies), cible = c.kmJour + c.dplusJour / 100, max = cible * 2.2;
  Object.defineProperty(zone, 'poids', { value: { c, w }, configurable: true });
  const contre = { dir: w.inv, inv: w.dir }, voeux = envies ? placer(zone, envies, w) : [], actifs = voeux.filter(v => v.aretes.size), masque = new Uint16Array(r.aretes.length);
  for (const v of actifs) if (!(v.nuit && v.nuits.length)) for (const i of v.aretes) masque[i] |= v.bit;
  const nuitsVoulues = new Map(); for (const v of actifs) if (v.nuit) for (const id of v.nuits) nuitsVoulues.set(id, (nuitsVoulues.get(id) || 0) | v.bit);
  const but = actifs.reduce((a, v) => a | v.bit, 0), nuits = nuitsPossibles(zone, c.mode, c.jours, c.saison === 'hiver').filter(l => r.noeudDe.has(l.id)), nb = n => Math.round(n).toLocaleString('fr-FR');
  const signe = i => i + 1, bouts = s => { const e = r.aretes[Math.abs(s) - 1]; return s > 0 ? [e.de, e.a] : [e.a, e.de]; }, prix = s => (s > 0 ? w.dir : w.inv)[Math.abs(s) - 1];
  const bilanChemin = ch => { let m = 0, haut = 0, grand = 0, creux = 0, mask = 0; for (const s of ch) { const i = Math.abs(s) - 1, e = r.aretes[i]; m += e.m; haut += s > 0 ? e.haut : e.bas; if (r.voies[e.v].grand) grand += e.m; if (e.z < seuil) creux += e.m; mask |= masque[i]; } return { km: m / 1000, haut, grand: grand / m, creux: creux / m, mask, via: null }; };

  // Quelques tronçons par envie, bien répartis : ils servent à enchaîner deux envies dans la même étape.
  const milieu = i => { const q = r.aretes[i].c; return q[q.length >> 1]; }, cols = new Set(zone.lieux.filter(l => l.type === 'col' && r.noeudDe.has(l.id)).map(l => r.noeudDe.get(l.id)));
  for (const v of actifs) {
    const l = [...v.aretes].sort((a, b) => (v.type === 'altitude' ? (cols.has(r.aretes[b].de) || cols.has(r.aretes[b].a)) - (cols.has(r.aretes[a].de) || cols.has(r.aretes[a].a)) : 0) || v.par.get(a).d - v.par.get(b).d); v.choix = []; v.reps = [];
    for (const i of l) { if (v.choix.length < 300 && (l.length <= 300 || !v.choix.some(j => distance(milieu(i), milieu(j)) < 250))) v.choix.push(i); if (v.reps.length < 7 && !v.reps.some(j => distance(milieu(i), milieu(j)) < 700)) v.reps.push(i); }
    v.arbres = new Map(); if (actifs.length > 1) for (const i of v.reps) for (const s of [signe(i), -signe(i)]) v.arbres.set(s, r.depuis(bouts(s)[1], w, max));
  }

  const mesurer1 = async (cj, tousDeparts) => {
    // Un calcul à l'aller et un au retour depuis chaque hébergement : inutile de partir de chaque village, sauf pour y imposer un passage.
    const etude = new Map(), acces = accesPossibles(zone, cj), departs = tousDeparts ? acces : departsPossibles(zone, cj), aller = new Map(), venir = new Map(); let i = 0;
    const noter = async () => { if (++i % 20 === 0) { suivre(`Étapes possibles mesurées : ${nb(etude.size)}`); await souffle(); } };
    const variantes = (a, b, direct) => {
      const l = direct ? [direct] : [], Fa = aller.get(a.id), Rb = venir.get(b.id); if (!but || !Fa || !Rb) return l; const vus = new Map(l.map(x => [x.mask, x]));
      const essayer = (cands, n) => { cands.sort((x, y) => x[0] - y[0]); let bons = 0; for (const [, via] of cands.slice(0, 9)) {
        const ch = []; let ou = null; for (const s of via) { const [u, v] = bouts(s), x = ou == null ? r.chemin(Fa, u) : r.chemin(ou, u); if (!x) { ch.length = 0; break; } ch.push(...x, s); ou = actifs.map(z => z.arbres.get(s)).find(Boolean) || null; if (s !== via.at(-1) && !ou) { ch.length = 0; break; } if (s === via.at(-1)) { const f = r.chemin(Rb, v); if (!f) { ch.length = 0; break; } ch.push(...f.reverse().map(q => -q)); } }
        if (!ch.length || r.repete(ch) > Math.max(150, r.longueur(ch) * .03)) continue; // aller-retour : refusé
        const x = { ...bilanChemin(ch), via }, d = vus.get(x.mask); if (d && d.km + d.haut / 100 <= x.km + x.haut / 100 + .01) { if (++bons >= n) break; continue; } vus.set(x.mask, x); l.push(x); if (++bons >= n) break;
      } };
      for (const v of actifs) { if (direct && direct.mask & v.bit) continue; const k = []; for (const j of v.choix) for (const s of [signe(j), -signe(j)]) { const [x, y] = bouts(s), z = Fa.cout[x] + prix(s) + Rb.cout[y]; if (z < max) k.push([z, [s]]); } essayer(k, 2); }
      if (actifs.length > 1) { const k = []; for (const v of actifs) for (const [s, arbre] of v.arbres) { const d = Fa.cout[bouts(s)[0]] + prix(s); if (!(d < max)) continue; for (const q of actifs) if (q !== v) for (const s2 of q.arbres.keys()) { const [x, y] = bouts(s2), z = d + arbre.cout[x] + prix(s2) + Rb.cout[y]; if (z < max) k.push([z, [s, s2]]); } } essayer(k, 2); }
      return l.filter((x, _, t) => !t.some(y => y !== x && (y.mask & x.mask) === x.mask && y.mask !== x.mask && y.km + y.haut / 100 <= x.km + x.haut / 100));
    };
    const bas = cj.jours > 1 ? nuits : departs;
    for (const n of bas) { aller.set(n.id, r.depuis(r.noeudDe.get(n.id), w, max)); if (but || cj.jours > 1) venir.set(n.id, r.depuis(r.noeudDe.get(n.id), contre, max)); await noter(); }
    if (but && cj.jours > 1) { for (const n of departs) { aller.set(n.id, r.depuis(r.noeudDe.get(n.id), w, max)); await noter(); } for (const n of cj.forme === 'boucle' ? departs : acces) { venir.set(n.id, r.depuis(r.noeudDe.get(n.id), contre, max)); await noter(); } }
    const paires = cj.jours > 1 ? [...nuits.flatMap(a => nuits.map(b => [a, b])), ...departs.flatMap(a => nuits.map(b => [a, b])), ...(cj.forme === 'boucle' ? departs : acces).flatMap(b => nuits.map(a => [a, b]))] : departs.flatMap(a => acces.map(b => [a, b])); let faits = 0;
    for (const [a, b] of paires) {
      if (a === b) continue; const Fa = aller.get(a.id), Rb = venir.get(b.id); let ch = Fa ? r.chemin(Fa, r.noeudDe.get(b.id)) : r.chemin(Rb, r.noeudDe.get(a.id)); if (!ch?.length) continue; if (!Fa) ch = ch.reverse().map(s => -s);
      etude.set(a.id + '>' + b.id, variantes(a, b, bilanChemin(ch))); if (++faits % 400 === 0) await noter();
    }
    return { etude, departs, aller, venir };
  };
  const titrer = e => ({ ...e, titre: e.points.map(p => p.nom).join(' → ') });
  // Les tronçons déjà parcourus coûtent trois fois plus : d'un jour à l'autre, on préfère un autre chemin.
  const tracerSuite = async s => { const deja = new Set(), et = []; for (const ids of s) et.push(titrer(await tracerEtape([...ids], zone, c, deja, ids.via))); return et; };
  // Étape la plus démesurée par rapport à l'allure choisie.
  const demesure = p => Math.max(...p.etapes.map(e => Math.max(e.km / c.kmJour, e.dplus / c.dplusJour)));
  const genres = envies?.genres || [], rang = p => .55 * p.bilan.caractere + .3 * p.beaute + (envies?.calme ? .5 : .15) * p.calme - 90 * Math.max(0, p.bilan.repeteKm / p.bilan.km - .05) - 25 * p.etapes.reduce((a, e) => a + Math.abs(e.km + e.dplus / 100 - cible) / cible, 0) / p.etapes.length - 15 * p.bilan.graves.length - 40 * Math.max(0, demesure(p) - 1.4) - (p.bilan.graves.some(a => a.code === 'altitude') ? 60 : 0) - p.etapes.reduce((a, e) => a + (e.qualite || []).reduce((x, q) => x + (q.fiable ? 0 : q.m), 0) / 1000, 0) * 2;
  const former = etapes => {
    const b = bilan(etapes, c, zone), v = etapes.length > 1 ? etapes.slice(0, -1).map(e => e.points.at(-1).nom).slice(0, 2).join(' et ') : etapes[0].points.at(-1).nom, p = { nom: `${b.estBoucle ? 'Boucle' : 'Traversée'} par ${v}`, accroche: '', atouts: [], limites: [], etapes, bilan: b };
    p.beaute = beaute(p, zone, genres); p.calme = calme(p, zone); if (voeux.length) p.envies = voeux.map(x => repondre(p, x, r, c)); p.note = rang(p) + 60 * (p.envies || []).filter(x => x.ok).length; return p;
  };
  const complets = l => l.filter(p => !p.envies || p.envies.filter(x => x.ok).length >= actifs.length);
  const nuitsBits = n => nuitsVoulues.get(n.id) || 0, coutDe = (e, large) => (e.km > c.kmJour * large || e.haut > c.dplusJour * large ? 9 : (e.km + e.haut / 100 < cible * .35 ? .6 : 0) + Math.abs(e.km + e.haut / 100 - cible) / cible / (large > 1.3 ? 2 : 1) + e.grand * .25 + e.creux * .35);
  const connus = (etude, large) => { const prets = new Map(); const variantes = (a, b) => { const k = a.id + '>' + b.id; if (!prets.has(k)) prets.set(k, (etude.get(k) || []).map(e => ({ x: coutDe(e, large), mask: e.mask, via: e.via })).filter(v => v.x < 9)); return prets.get(k); }; return { variantes, nuits: nuitsBits, dirige: (a, b) => Math.min(9, ...variantes(a, b).map(v => v.x)), get: () => 9 }; };

  const mesures = new Map(), mesure = async cj => { const k = `${cj.forme === 'boucle'}|${!!zone.depart?.strict}`; if (!mesures.has(k)) mesures.set(k, await mesurer1(cj, false)); return mesures.get(k); };
  // Trace et compare les enchaînements d'un jeu de critères. `larges` : de combien on accepte de dépasser l'allure choisie.
  const comparer = async (cj, { etude, departs, aller, venir }, larges, combienSuites) => {
    const props = [];
    if (cj.jours === 1) {
      const but1 = zone.lieux.filter(l => r.noeudDe.has(l.id) && /col|refuge|cabane/.test(l.type)), l = [];
      if (cj.forme !== 'traversee') for (const a of departs) {
        const arbre = aller.get(a.id), R = venir.get(a.id); for (const v of but1) { const x = arbre.cout[r.noeudDe.get(v.id)]; if (x > 0 && x < cible * 1.2) l.push({ s: [a.id, v.id, a.id], k: Math.abs(x * 1.5 - cible), n: 0 }); }
        // Une boucle d'un jour passe par une envie, ou par deux d'affilée.
        for (const v of actifs) { for (const j of v.reps) for (const s of [signe(j), -signe(j)]) { const z = arbre.cout[bouts(s)[0]] + prix(s) + R.cout[bouts(s)[1]]; if (z < cible * 1.7) l.push({ s: [a.id, a.id], via: [s], k: Math.abs(z * 1.15 - cible), n: 1 }); } for (const [s, t] of v.arbres) for (const q of actifs) if (q !== v) for (const s2 of q.arbres.keys()) { const z = arbre.cout[bouts(s)[0]] + prix(s) + t.cout[bouts(s2)[0]] + prix(s2) + R.cout[bouts(s2)[1]]; if (z < cible * 1.7) l.push({ s: [a.id, a.id], via: [s, s2], k: Math.abs(z * 1.05 - cible), n: 2 }); } }
      }
      if (cj.forme !== 'boucle') for (const [k, vs] of etude) for (const e of vs) l.push({ s: k.split('>'), via: e.via, k: Math.abs(e.km + e.haut / 100 - cible), n: bits(e.mask) });
      l.sort((a, b) => b.n - a.n || a.k - b.k); const vus = new Map(), choisis = []; for (const n of [2, 1, 0]) choisis.push(...l.filter(x => x.n === n || (n === 2 && x.n > 2)).slice(0, n ? 60 : 160));
      for (const { s, via } of choisis) { const k = via ? `${s}|${via}` : s[1]; if ((vus.get(k) || 0) > (via ? 0 : 1)) continue; vus.set(k, (vus.get(k) || 0) + 1); try { props.push(former([titrer(await tracerEtape(s, zone, c, new Set(), via))])); } catch { /* étape impossible */ } if (props.length % 8 === 0) await souffle(); }
    } else for (const large of larges) {
      const suites = enchainements(zone, cj, combienSuites, connus(etude, large), [], cj.jours > 3 ? .7 : .5);
      for (const [i, s] of suites.entries()) { suivre(`Itinéraires comparés : ${i + 1} sur ${suites.length}`); try { props.push(former(await tracerSuite(s))); } catch { /* étape impossible */ } if (i % 3 === 0) await souffle(); }
      if (complets(props).filter(p => !p.bilan.graves.length).length >= (cj.jours > 7 ? 1 : 2)) break;
    }
    return props.sort((a, b) => b.note - a.note);
  };
  suivre('Étapes possibles mesurées'); let compares = 0;
  const essais = async (cj, libre, larges, n) => { const avant = zone.depart; if (libre && avant) zone.depart = { ...avant, strict: false }; try { const l = await comparer(cj, await mesure(cj), larges, n); compares += l.length; return l; } finally { zone.depart = avant; } };
  let props = [], echec = null; try { props = await essais(c, false, [1.3, 1.6, 2.2], c.jours > 7 ? 40 : 110); } catch (e) { if (e.name === 'Annule' || !(e instanceof Error) || !/hébergement|camping|village|parking/i.test(e.message) || !zone.depart?.strict) throw e; echec = e; }
  // Choix : les mieux notées, vraiment différentes, en gardant toujours la plus belle et la plus calme.
  const choisis = [], reussis = p => (p.envies || []).filter(x => x.ok).length, pareil = c.jours === 1 ? .5 : .62;
  const prendre = (p, max = combien) => { if (!p || choisis.length >= max || choisis.includes(p) || choisis.some(q => (max === combien || reussis(q) >= reussis(p)) && semblables(p, q, zone) > pareil)) return false; choisis.push(p); return true; };
  const sain = p => !p.bilan.graves.length, sains = props.filter(sain), mieuxSain = Math.max(-1, ...sains.map(reussis));
  // Une étape trop longue pour l'allure choisie ne passe que si elle respecte mieux la description, ou s'il n'y a presque rien d'autre.
  const l = props.filter(p => sain(p) || (demesure(p) < 1.75 && (reussis(p) > mieuxSain || sains.length < 3)));
  for (const p of l) { if (choisis.length >= combien - 2) break; prendre(p); }
  for (const f of ['beaute', 'calme']) for (const p of [...sains].sort((a, b) => b[f] - a[f]).slice(0, 12)) if (prendre(p)) break;
  for (const p of l) prendre(p);
  // Trop peu de lignes, ou une envie qui ne rentre pas : on change un critère, deux au plus, et on le dit sur la proposition.
  // Une variante qui respecte mieux la description que tout le reste a toujours sa place, même au-delà du nombre prévu.
  const mieux = () => Math.max(0, ...choisis.filter(p => demesure(p) <= 1.35).map(reussis)), voulu = Math.min(6, combien);
  const pistes = [zone.depart?.strict && { texte: 'Autre départ', libre: true, cj: c }, c.forme === 'boucle' && { texte: 'En traversée', cj: { ...c, forme: 'traversee' } }, c.jours > 1 && c.jours < 21 && c.forme !== 'libre' && { texte: `${c.jours + 1} jours, en traversée`, cj: { ...c, jours: c.jours + 1, forme: 'traversee' }, plus: 2, large: c.jours < 7 }, ...[1, 2, 3, 4].filter(j => c.jours + j <= 21).map(j => ({ texte: `${c.jours + j} jours`, cj: { ...c, jours: c.jours + j }, plus: j })), zone.depart?.strict && c.forme === 'boucle' && { texte: 'Autre départ, en traversée', libre: true, cj: { ...c, forme: 'traversee' } }].filter(Boolean);
  for (const p of pistes) {
    const manque = mieux() < actifs.length; if (choisis.length >= voulu && !manque) break; if (p.plus > 1 && !manque) continue; if (choisis.length >= combien + (manque ? 2 : 0)) break;
    suivre(`Autres pistes : ${p.texte.toLowerCase()}`); await souffle(); let nv = []; try { nv = await essais(p.cj, p.libre, p.large ? [1.3, 1.6] : [1.3], p.large ? 110 : c.jours > 7 ? 15 : 45); } catch (e) { if (e.name === 'Annule' || e.constructor !== Error) throw e; continue; }
    const avant = mieux(); let n = 0; nv = nv.filter(x => demesure(x) <= (reussis(x) > avant ? 1.75 : 1.35) && x.bilan.graves.every(a => /long|raide/.test(a.code)) && (p.cj.forme !== 'traversee' || !x.bilan.estBoucle) && (!p.plus || p.plus < 2 || reussis(x) > avant)); // un ou deux jours de plus : seulement si ça sert
    for (const x of nv) { if (n >= (choisis.length < 4 ? 3 : 2)) break; x.variante = p.texte + (p.libre ? ` : ${x.etapes[0].points[0].nom}` : ''); if (prendre(x, reussis(x) > avant ? combien + 2 : combien)) n++; else delete x.variante; }
  }
  if (!choisis.length) for (const p of props.slice(0, 3)) prendre(p);
  if (!choisis.length) throw echec || new Error(c.saison === 'hiver' ? "Aucun itinéraire d'hiver n'évite les pentes raides ici avec tes critères. C'est une réponse normale en haute montagne : essaie un secteur plus doux, moins de jours, ou l'été." : "Aucun enchaînement ne respecte tes critères ici. Augmente les km ou la montée par jour, accepte des nuits mixtes, ou change de secteur.");
  choisis.sort((a, b) => !!a.variante - !!b.variante || reussis(b) - reussis(a) || b.note - a.note);
  // Ce qui a été compris, et ce qui bloque quand tout ne rentre pas.
  if (voeux.length) choisis.envies = voeux.map(v => { const ok = p => p.envies.find(x => x.nom === v.nom)?.ok; return { nom: v.nom, type: v.type, nuit: !!v.nuit, trouve: v.points[0]?.nom || null, combien: choisis.filter(ok).length, combienTels: choisis.filter(p => !p.variante && ok(p)).length, raison: v.raison || null }; });
  choisis.compares = compares; choisis.mesurees = Math.max(...[...mesures.values()].map(m => m.etude.size));
  return choisis;
}
// Pour l'IA : mêmes chemins fermés et mêmes lieux que la recherche locale. Rend les envies situées et de quoi vérifier une proposition.
export function cadre(zone, c, envies) {
  const w = poidsVoulus(zone, c, envies), voeux = envies ? placer(zone, envies, w) : []; Object.defineProperty(zone, 'poids', { value: { c, w }, configurable: true });
  return { voeux, juger: p => (voeux.length ? { ...p, envies: voeux.map(v => repondre(p, v)) } : p) };
}
// Une envie est tenue si la trace passe vraiment par un de ses tronçons, ou s'arrête dans le refuge demandé.
function repondre(p, v, r) {
  const base = { nom: v.nom, type: v.type, ok: false }; if (!v.aretes.size) return { ...base, raison: v.raison };
  if (v.nuit && v.nuits.length) { const i = p.etapes.slice(0, -1).findIndex(e => v.nuits.includes(e.points.at(-1).id)); if (i >= 0) return { ...base, ok: true, jour: i + 1, lieu: p.etapes[i].points.at(-1).nom, nuit: true }; }
  let mieux = null; p.etapes.forEach((e, j) => { for (const s of e.chemin) { const i = Math.abs(s) - 1; if (!v.aretes.has(i)) continue; const x = v.par.get(i); if (v.type === 'altitude' ? !mieux || x.z > mieux.x.z : !mieux || x.d < mieux.x.d - 20) mieux = { x, j }; } });
  if (!mieux) return base; if (v.type === 'altitude') return { ...base, ok: true, jour: mieux.j + 1, alt: Math.round(p.etapes[mieux.j].max), voulu: v.alt };
  // Tous les points portant ce nom sur le trajet, du plus proche au plus lointain : « refuge du Goléon, lac du Goléon ».
  const noms = []; for (const e of p.etapes) for (const s of e.chemin) { const x = v.par.get(Math.abs(s) - 1); if (x && !noms.some(n => n.nom === x.p.nom)) noms.push({ nom: x.p.nom, type: x.p.type, d: x.d }); }
  const dort = p.etapes.slice(0, -1).findIndex(e => v.nuits.includes(e.points.at(-1).id));
  return { ...base, ok: true, jour: mieux.j + 1, lieu: mieux.x.p.nom, lieux: noms.sort((a, b) => a.d - b.d).slice(0, 4).map(n => n.nom), ...(dort >= 0 ? { nuit: true, jour: dort + 1, lieu: p.etapes[dort].points.at(-1).nom } : {}), ...(v.nuit && dort < 0 ? { sansNuit: true } : {}) };
}
// Second contrôle, indépendant du premier : géométrie des glaciers et des passages équipés, et altitudes officielles de l'IGN en France.
export async function controler(p, zone, c, ign = false) {
  const etapes = [], fr = ign && await altitudesIGN(p.etapes.map(e => e.coords[Math.floor(e.coords.length / 2)])), alts = await Promise.all(p.etapes.map(e => fr ? altitudesIGN(e.coords) : null));
  for (const [i, e] of p.etapes.entries()) {
    const z = alts[i], coords = z || e.coords, segs = e.segments || [];
    const geo = mesurer(e.points, { coords, segments: segs }, zone, c), loc = e.alertes.filter(a => a.code !== 'long' && a.code !== 'raide'), codes = new Set(loc.map(a => a.code));
    etapes.push({ ...e, coords, altitudes: z ? 'IGN' : e.altitudes, dplus: geo.dplus, dmoins: geo.dmoins, heures: geo.heures, max: geo.max, min: geo.min, alertes: [...loc, ...geo.alertes.filter(a => !codes.has(a.code) && a.code !== 'difficulte' && a.code !== 'visibilite')], controle: true });
  }
  const b = bilan(etapes, c, zone);
  // L'altitude officielle a le dernier mot sur « 3 000 m ».
  return { ...p, etapes, bilan: b, ...(p.envies ? { envies: p.envies.map(x => (x.type === 'altitude' && x.ok ? { ...x, alt: Math.round(etapes[x.jour - 1].max), juste: etapes[x.jour - 1].max < x.voulu } : x)) } : {}) };
}
