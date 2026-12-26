import { cumul, dansAnneau, denivele, distance, distanceLigne, duree, echantillon } from './geo.js';
import { altitudesIGN, itineraire } from './services.js';

export const DEFAUT = { zone: '', jours: 4, personnes: 2, mode: 'refuge', forme: 'boucle', budget: 400, date: '', depart: '', kmJour: 16, dplusJour: 1000, rythme: 4, sac: 3, eviterCables: true, eviterFerrata: true, eviterGlacier: true, rayonKm: '', notes: '', saison: 'ete' };
const BORNES = { jours: [1, 21], personnes: [1, 20], budget: [0, 10000], kmJour: [4, 45], dplusJour: [100, 3500], rythme: [2.5, 7], sac: [1, 5], rayonKm: [5, 35] };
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
  const touches = new Map();
  for (const p of ech) for (const { e, b } of boites)
    if (p[0] > b[0] && p[0] < b[2] && p[1] > b[1] && p[1] < b[3] && distanceLigne(p, e.ligne) < (e.ligne.length > 1 ? 12 : 30)) touches.set(e, (touches.get(e) || 0) + 25);
  // On ne retient que les passages vraiment parcourus : une via ferrata voisine ou croisée ne compte pas.
  for (const [e, m] of touches) if (m >= 25 && m >= cumul(e.ligne).at(-1) * .6 && !/^acc[eè]s/i.test(e.nom)) alertes.push({ grave: e.type === 'via ferrata' ? criteres.eviterFerrata : e.type === 'passage équipé' && criteres.eviterCables, code: e.type === 'via ferrata' ? 'ferrata' : e.type === 'passage équipé' ? 'cables' : 'delicat', texte: `${e.type === 'via ferrata' ? 'Via ferrata' : e.type === 'passage équipé' ? 'Passage câblé ou échelles' : 'Passage délicat signalé'}${e.nom ? ` « ${e.nom} »` : ''} sur la trace` });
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
export async function tracerEtape(ids, zone, criteres, dejaPris) {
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
      const ch = r.chemin(r.depuis(a, w, 400, deja, b), b); if (!ch) throw new Error(`Aucun chemin conforme à tes critères entre « ${points[i - 1].nom} » et « ${points[i].nom} »`);
      for (const s of ch) deja.add(Math.abs(s) - 1); l.push(...ch);
    }
    trace = r.trace(l); if (trace.coords.length < 2) throw new Error('Trace vide');
    return { points, coords: trace.coords, altitudes: 'relief', qualite: trace.qualite, segments: trace.segments, ...mesurer(points, trace, zone, criteres) };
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
export function enchainements(zone, c, combien = 3, connus = new Map(), exclus = [], partage = .5) {
  const nuits = nuitsPossibles(zone, c.mode, c.jours, c.saison === 'hiver').filter(l => !zone.reseau || zone.reseau.noeudDe.has(l.id)), acces = accesPossibles(zone, c);
  if (!acces.length) throw new Error(c.saison === 'hiver' ? "En hiver, l'app part d'un village ou d'une gare, car les parkings d'altitude sont souvent enneigés. Il n'y en a pas ici : agrandis le rayon." : 'Aucun village, gare ou parking trouvé dans la zone. Agrandis le rayon.');
  if (nuits.length < c.jours - 1) throw new Error(`La carte ne connaît que ${nuits.length} ${c.mode === 'tente' ? 'camping' : 'hébergement'}${nuits.length > 1 ? 's' : ''} ici pour ${c.jours - 1} nuit${c.jours > 2 ? 's' : ''}. Essaie ${c.mode === 'mixte' ? 'moins de jours' : 'les nuits en mode mixte, moins de jours'} ou un autre secteur.`);
  const cible = Math.min(c.kmJour, c.kmJour * .6 + c.dplusJour / 100 * .4) * 1000 / 1.55, cout = (a, b) => connus.dirige?.(a, b) ?? connus.get(paire(a.id, b.id)) ?? Math.abs(distance(a.coord, b.coord) - cible) / cible;
  const seuil = seuilVallee(zone), bas = l => l.alt ? Math.min(1, Math.max(0, seuil - l.alt) / 800) : l.type === 'camping' ? 0 : .3; // départs hauts et nuits hautes d'abord
  let faisceau = acces.map(a => ({ s: [a], k: bas(a) * .4 + (a.sansRoute ? .3 : 0) }));
  const largeur = c.jours > 8 ? 1500 : 3000, voisins = new Map();
  const suivants = l => { if (!voisins.has(l)) voisins.set(l, nuits.flatMap(n => { const x = n === l ? 9 : cout(l, n); return x < .95 ? [{ n, x, k: x * x + (n.places || n.type === 'camping' ? 0 : .3) + (n.recoupe || n.type === 'camping' ? 0 : .15) + (n.type === 'gite' ? .1 : 0) + (c.saison === 'hiver' && !n.hiver && n.type !== 'cabane' ? .15 : 0) + bas(n) * .8 + (n.alt > 3000 && n.alt - Math.max(2500, l.alt || 2500) > 550 ? 1.5 : 0) }] : []; })); return voisins.get(l); }; // capacité inconnue : hébergement douteux ; +1,5 : montée trop rapide pour s'acclimater
  for (let j = 1; j < c.jours; j++) {
    const suite = [], retour = (c.jours - j) * cible * 1.5; // une boucle doit garder le temps de rentrer
    for (const f of faisceau) for (const { n, k } of suivants(f.s.at(-1))) {
      if (f.s.includes(n) || (c.forme === 'boucle' && (distance(n.coord, f.s[0].coord) > retour || (connus.dirige && j === c.jours - 1 && connus.dirige(n, f.s[0]) > .95)))) continue;
      suite.push({ s: [...f.s, n], k: f.k + k });
    }
    faisceau = suite.sort((a, b) => a.k - b.k).slice(0, largeur);
  }
  const finis = [];
  for (const f of faisceau) {
    const [a] = f.s;
    if (c.jours === 1) { if (c.forme !== 'boucle') for (const b of acces) if (b !== a) finis.push({ s: [a, b], k: cout(a, b) ** 2 });
      if (c.forme !== 'traversee') for (const v of zone.lieux.filter(l => l.type === 'col' || l.type === 'refuge')) finis.push({ s: [a, v, a], k: ((distance(a.coord, v.coord) * 2 - cible) / cible) ** 2 }); continue; }
    if (c.forme !== 'traversee' && !(connus.dirige && cout(f.s.at(-1), a) > .95)) finis.push({ s: [...f.s, a], k: f.k + cout(f.s.at(-1), a) ** 2 });
    if (c.forme !== 'boucle') for (const b of acces) if (distance(a.coord, b.coord) > 4000 && !(connus.dirige && cout(f.s.at(-1), b) > .95)) finis.push({ s: [...f.s, b], k: f.k + cout(f.s.at(-1), b) ** 2 + bas(b) * .4 });
  }
  finis.sort((a, b) => a.k - b.k);
  const choisis = [], cles = exclus.map(s => new Set(s));
  for (const f of finis) {
    const cle = new Set(f.s.slice(1, -1).map(x => x.id));
    if (cles.some(o => [...cle].filter(x => o.has(x)).length > cle.size * partage)) continue;
    choisis.push(f.s); cles.push(cle); if (choisis.length >= combien) break;
  }
  return choisis.map(s => c.jours === 1 ? [s.map(x => x.id)] : s.slice(1).map((x, i) => [s[i].id, x.id]));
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
// Recherche sur l'appareil : toutes les étapes possibles sont mesurées sur les vrais sentiers, puis les meilleurs enchaînements comparés en entier.
export async function chercherLocal(zone, c, suivre) {
  const r = zone.reseau, seuil = seuilVallee(zone), w = r.poids(c, seuil), cible = c.kmJour + c.dplusJour / 100, etude = new Map();
  Object.defineProperty(zone, 'poids', { value: { c, w }, configurable: true });
  const nuits = nuitsPossibles(zone, c.mode, c.jours, c.saison === 'hiver').filter(l => r.noeudDe.has(l.id)), lieux = [...accesPossibles(zone, c), ...nuits];
  const mesurerPaires = async () => {
    // Un calcul à l'aller et un au retour depuis chaque hébergement : inutile de partir de chaque village.
    const contre = { dir: w.inv, inv: w.dir }, sources = c.jours > 1 ? nuits : accesPossibles(zone, c); let i = 0;
    for (const n of sources) for (const retour of c.jours > 1 ? [false, true] : [false]) {
      const arbre = r.depuis(r.noeudDe.get(n.id), retour ? contre : w, cible * 2.2);
      for (const o of lieux) {
        if (o === n || (retour && o.id[0] !== 'A')) continue; const [a, b] = retour ? [o, n] : [n, o];
        let ch = r.chemin(arbre, r.noeudDe.get(o.id)); if (!ch?.length) continue; if (retour) ch = ch.reverse().map(s => -s);
        let m = 0, haut = 0, grand = 0, creux = 0; for (const s of ch) { const e = r.aretes[Math.abs(s) - 1]; m += e.m; haut += s > 0 ? e.haut : e.bas; if (r.voies[e.v].grand) grand += e.m; if (e.z < seuil) creux += e.m; }
        etude.set(a.id + '>' + b.id, { km: m / 1000, haut, grand: grand / m, creux: creux / m });
      }
      if (++i % 25 === 0) { suivre(`Étapes possibles mesurées : ${nb(etude.size)}`); await souffle(); }
    }
  };
  const nb = n => Math.round(n).toLocaleString('fr-FR');
  const titrer = e => ({ ...e, titre: e.points.map(p => p.nom).join(' → ') });
  // Les tronçons déjà parcourus coûtent trois fois plus : d'un jour à l'autre, on préfère un autre chemin.
  const tracer = async (ids, deja) => titrer(await tracerEtape(ids, zone, c, deja));
  const tracerSuite = async s => { const deja = new Set(), et = []; for (const ids of s) et.push(await tracer(ids, deja)); return et; };
  const note = p => p.bilan.caractere - 90 * Math.max(0, p.bilan.repeteKm / p.bilan.km - .05) - 25 * p.etapes.reduce((a, e) => a + Math.abs(e.km + e.dplus / 100 - cible) / cible, 0) / p.etapes.length - 15 * p.bilan.graves.length - (p.bilan.graves.some(a => a.code === 'altitude') ? 60 : 0) - p.etapes.reduce((a, e) => a + (e.qualite || []).reduce((x, q) => x + (q.fiable ? 0 : q.m), 0) / 1000, 0) * 2;
  const former = etapes => { const b = bilan(etapes, c, zone), v = etapes.length > 1 ? etapes.slice(0, -1).map(e => e.points.at(-1).nom).slice(0, 2).join(' et ') : etapes[0].points[1].nom; return { nom: `${b.estBoucle ? 'Boucle' : 'Traversée'} par ${v}`, accroche: '', atouts: [], limites: [], etapes, bilan: b }; };
  await mesurerPaires();
  let props = [];
  if (c.jours === 1) {
    const but = zone.lieux.filter(l => r.noeudDe.has(l.id) && /col|refuge|cabane/.test(l.type)), l = [];
    if (c.forme !== 'traversee') for (const a of accesPossibles(zone, c)) { const arbre = r.depuis(r.noeudDe.get(a.id), w, cible * 1.2); for (const v of but) { const x = arbre.cout[r.noeudDe.get(v.id)]; if (x > 0 && x < Infinity) l.push({ s: [a.id, v.id, a.id], k: Math.abs(x * 1.5 - cible) }); } }
    if (c.forme !== 'boucle') for (const [k, e] of etude) l.push({ s: k.split('>'), k: Math.abs(e.km + e.haut / 100 - cible) });
    l.sort((a, b) => a.k - b.k); const vus = new Map();
    for (const { s } of l.slice(0, 160)) { if ((vus.get(s[1]) || 0) > 1) continue; vus.set(s[1], (vus.get(s[1]) || 0) + 1); try { props.push(former([await tracer(s)])); } catch { /* étape impossible */ } if (props.length % 8 === 0) await souffle(); }
  } else for (const large of [1.3, 1.6, 2.2]) {
    const dirige = (a, b) => { const e = etude.get(a.id + '>' + b.id); if (!e || e.km > c.kmJour * large || e.haut > c.dplusJour * large) return 9; return (e.km + e.haut / 100 < cible * .35 ? .6 : 0) + Math.abs(e.km + e.haut / 100 - cible) / cible / (large > 1.3 ? 2 : 1) + e.grand * .25 + e.creux * .35; };
    const suites = enchainements(zone, c, c.jours > 7 ? 30 : 90, { dirige, get: () => 9 }, [], c.jours > 3 ? .7 : .5);
    for (const [i, s] of suites.entries()) { suivre(`Itinéraires comparés : ${i + 1} sur ${suites.length}`); try { props.push(former(await tracerSuite(s))); } catch { /* étape impossible */ } if (i % 3 === 0) await souffle(); }
    if (props.filter(p => !p.bilan.graves.length).length >= (c.jours > 7 ? 1 : 2)) break;
  }
  if (!props.length) throw new Error(c.saison === 'hiver' ? "Aucun itinéraire d'hiver n'évite les pentes raides ici avec tes critères. C'est une réponse normale en haute montagne : essaie un secteur plus doux, moins de jours, ou l'été." : "Aucun enchaînement ne respecte tes critères ici. Augmente les km ou la montée par jour, accepte des nuits mixtes, ou change de secteur.");
  props.sort((a, b) => note(b) - note(a));
  const choisis = []; for (const p of props) { const n = new Set(p.etapes.flatMap(e => e.points.slice(1).map(x => x.id))); if (choisis.some(q => q.etapes.flatMap(e => e.points.slice(1).map(x => x.id)).filter(x => n.has(x)).length > n.size * .6)) continue; choisis.push(p); if (choisis.length === 3) break; }
  choisis.compares = props.length; choisis.mesurees = etude.size;
  return choisis;
}
// Second contrôle, indépendant du premier : géométrie des glaciers et des passages équipés, et altitudes officielles de l'IGN en France.
export async function controler(p, zone, c, ign = false) {
  const etapes = [], fr = ign && await altitudesIGN(p.etapes.map(e => e.coords[Math.floor(e.coords.length / 2)])), alts = await Promise.all(p.etapes.map(e => fr ? altitudesIGN(e.coords) : null));
  for (const [i, e] of p.etapes.entries()) {
    const z = alts[i], coords = z || e.coords, segs = e.segments || [];
    const geo = mesurer(e.points, { coords, segments: segs }, zone, c), loc = e.alertes.filter(a => a.code !== 'long' && a.code !== 'raide'), codes = new Set(loc.map(a => a.code));
    etapes.push({ ...e, coords, altitudes: z ? 'IGN' : e.altitudes, dplus: geo.dplus, dmoins: geo.dmoins, heures: geo.heures, max: geo.max, min: geo.min, alertes: [...loc, ...geo.alertes.filter(a => !codes.has(a.code) && a.code !== 'difficulte' && a.code !== 'visibilite')], controle: true });
  }
  return { ...p, etapes, bilan: bilan(etapes, c, zone) };
}
