import { cumul, dansAnneau, denivele, distance, distanceLigne, duree, echantillon } from './geo.js';
import { itineraire } from './services.js';

export const DEFAUT = { zone: '', jours: 4, personnes: 2, mode: 'refuge', forme: 'boucle', budget: 400, date: '', depart: '', kmJour: 16, dplusJour: 1000, rythme: 4, sac: 3, eviterCables: true, eviterGlacier: true, rayonKm: 14, notes: '' };
const BORNES = { jours: [1, 10], personnes: [1, 20], budget: [0, 10000], kmJour: [4, 45], dplusJour: [100, 3500], rythme: [2.5, 7], sac: [1, 5], rayonKm: [5, 25] };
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
  if (!['boucle', 'traversee', 'libre'].includes(o.forme)) o.forme = 'boucle';
  return o;
}
const SAC = { hiking: 1, mountain_hiking: 2, demanding_mountain_hiking: 3, alpine_hiking: 4, demanding_alpine_hiking: 5, difficult_alpine_hiking: 6 };
export function terrain(segments) {
  const sol = { sentier: 0, piste: 0, route: 0, autre: 0 }, difficulte = { T1: 0, T2: 0, T3: 0, 'T4 et plus': 0, 'non renseigné': 0 }; let peuVisible = 0;
  for (const { m, tags } of segments) {
    const h = tags.highway || '';
    const type = /^(path|footway|bridleway|steps)$/.test(h) ? 'sentier' : h === 'track' ? 'piste' : h ? 'route' : 'autre';
    sol[type] += m;
    if (type !== 'route') { const s = SAC[tags.sac_scale]; difficulte[!s ? 'non renseigné' : s >= 4 ? 'T4 et plus' : 'T' + s] += m; }
    if (/bad|horrible|^no$/.test(tags.trail_visibility || '')) peuVisible += m;
  }
  return { sol, difficulte, peuVisible };
}
export function mesurer(points, trace, zone, criteres) {
  const { coords, segments } = trace, d = cumul(coords), alts = coords.map(c => c[2]);
  const km = d[d.length - 1] / 1000, { plus, moins } = denivele(alts), alertes = [], t = terrain(segments);
  const ech = echantillon(coords, 25);
  const boites = zone.equipes.map(e => ({ e, b: [Math.min(...e.ligne.map(p => p[0])) - .001, Math.min(...e.ligne.map(p => p[1])) - .001, Math.max(...e.ligne.map(p => p[0])) + .001, Math.max(...e.ligne.map(p => p[1])) + .001] }));
  const touches = new Map();
  for (const p of ech) for (const { e, b } of boites)
    if (p[0] > b[0] && p[0] < b[2] && p[1] > b[1] && p[1] < b[3] && distanceLigne(p, e.ligne) < 12) touches.set(e, (touches.get(e) || 0) + 25);
  // On ne retient que les passages vraiment parcourus : une via ferrata voisine ou croisée ne compte pas.
  for (const [e, m] of touches) if (m >= 25 && m >= cumul(e.ligne).at(-1) * .6 && !/^acc[eè]s/i.test(e.nom)) alertes.push({ grave: criteres.eviterCables, code: 'cables', texte: `${e.type === 'via ferrata' ? 'Via ferrata' : 'Passage équipé'}${e.nom ? ` « ${e.nom} »` : ''} sur la trace` });
  const g = ech.filter(p => zone.glaciers.some(a => dansAnneau(p, a))).length * 25;
  if (g >= 50) alertes.push({ grave: criteres.eviterGlacier, code: 'glacier', texte: `Environ ${Math.round(g / 50) * 50} m sur un glacier d'après la carte` });
  if (t.difficulte['T4 et plus'] > 50) alertes.push({ grave: criteres.sac < 4 && t.difficulte['T4 et plus'] > 300, code: 'difficulte', texte: `Environ ${Math.round(t.difficulte['T4 et plus'] / 10) * 10} m de sentier alpin (T4 ou plus)` });
  if (t.peuVisible > 300) alertes.push({ grave: false, code: 'visibilite', texte: `${(t.peuVisible / 1000).toFixed(1)} km de sentier peu visible` });
  for (const p of points) {
    const e = distanceLigne(p.coord, coords.map(c => c.slice(0, 2)));
    if (e > 300) alertes.push({ grave: true, code: 'ecart', texte: `La trace passe à ${Math.round(e)} m de « ${p.nom} » : point mal relié au réseau de sentiers` });
  }
  const h = duree(km, plus, criteres.rythme);
  if (km > criteres.kmJour * 1.3) alertes.push({ grave: true, code: 'long', texte: `${km.toFixed(0)} km, au-delà de ton objectif de ${criteres.kmJour} km` });
  if (plus > criteres.dplusJour * 1.3) alertes.push({ grave: true, code: 'raide', texte: `${plus} m de montée, au-delà de ton objectif de ${criteres.dplusJour} m` });
  return { km, dplus: plus, dmoins: moins, heures: h, max: Math.round(Math.max(...alts)), min: Math.round(Math.min(...alts)), alertes, terrain: t };
}
export async function tracerEtape(ids, zone, criteres) {
  const points = ids.map(id => zone.lieux.find(l => l.id === id));
  const inconnu = ids.filter((_, i) => !points[i]);
  if (inconnu.length) throw new Error(`Identifiant inconnu : ${inconnu.join(', ')}`);
  if (points.length < 2) throw new Error('Il faut au moins deux points');
  const trace = await itineraire(points.map(p => p.coord), { sac: criteres.sac, cables: criteres.eviterCables });
  if (trace.coords.length < 2) throw new Error('Trace vide');
  return { points, coords: trace.coords, ...mesurer(points, trace, zone, criteres) };
}
export function bilan(etapes, criteres) {
  const s = k => etapes.reduce((a, e) => a + e[k], 0), sol = {}, difficulte = {};
  for (const e of etapes) { for (const k in e.terrain.sol) sol[k] = (sol[k] || 0) + e.terrain.sol[k]; for (const k in e.terrain.difficulte) difficulte[k] = (difficulte[k] || 0) + e.terrain.difficulte[k]; }
  const vus = new Map(); let repete = 0;
  etapes.forEach((e, j) => { for (let i = 1; i < e.coords.length; i++) {
    const a = e.coords[i - 1].slice(0, 2).join(), b = e.coords[i].slice(0, 2).join(), k = a < b ? a + '|' + b : b + '|' + a;
    if (vus.has(k)) repete += distance(e.coords[i - 1], e.coords[i]); else vus.set(k, j);
  } });
  const debut = etapes[0].coords[0], fin = etapes.at(-1).coords.at(-1);
  return { km: s('km'), dplus: s('dplus'), dmoins: s('dmoins'), heures: s('heures'), max: Math.max(...etapes.map(e => e.max)), min: Math.min(...etapes.map(e => e.min)), repeteKm: repete / 1000, estBoucle: distance(debut, fin) < 500, sol, difficulte, graves: etapes.flatMap((e, i) => e.alertes.filter(a => a.grave).map(a => ({ jour: i + 1, ...a }))) };
}
const estOuvert = l => !/ferm|détruit|ruine/i.test(l.etat || '');
export function nuitsPossibles(zone, mode) {
  return zone.lieux.filter(l => estOuvert(l) && (mode === 'refuge' ? l.type === 'refuge' : mode === 'tente' ? l.type === 'camping' : ['refuge', 'cabane', 'camping'].includes(l.type)));
}
const paire = (a, b) => (a < b ? a + b : b + a);
// Sans IA : enchaîne des nuits à bonne distance, à partir des distances à vol d'oiseau.
export function enchainements(zone, c, combien = 3, connus = new Map(), exclus = []) {
  const nuits = nuitsPossibles(zone, c.mode), acces = zone.lieux.filter(l => l.id[0] === 'A');
  if (!acces.length) throw new Error("Aucun village, gare ou parking trouvé dans la zone. Agrandis le rayon.");
  if (c.jours > 1 && nuits.length < Math.min(2, c.jours - 1)) throw new Error(c.mode === 'tente' ? "Trop peu de campings dans la zone. Essaie le mode mixte ou agrandis le rayon." : "Trop peu d'hébergements dans la zone. Agrandis le rayon.");
  const cible = Math.min(c.kmJour, c.kmJour * .6 + c.dplusJour / 100 * .4) * 1000 / 1.55, cout = (a, b) => connus.get(paire(a.id, b.id)) ?? Math.abs(distance(a.coord, b.coord) - cible) / cible;
  let faisceau = acces.map(a => ({ s: [a], k: 0 }));
  for (let j = 1; j < c.jours; j++) {
    const suite = [];
    for (const f of faisceau) for (const n of nuits) {
      if (f.s.includes(n)) continue;
      const x = cout(f.s.at(-1), n); if (x < .95) suite.push({ s: [...f.s, n], k: f.k + x * x + (n.places || n.type === 'camping' ? 0 : .3) }); // capacité inconnue : hébergement douteux
    }
    faisceau = suite.sort((a, b) => a.k - b.k).slice(0, 3000);
  }
  const finis = [];
  for (const f of faisceau) {
    const [a] = f.s;
    if (c.jours === 1) { if (c.forme !== 'boucle') for (const b of acces) if (b !== a) finis.push({ s: [a, b], k: cout(a, b) ** 2 });
      if (c.forme !== 'traversee') for (const v of zone.lieux.filter(l => l.type === 'col' || l.type === 'refuge')) finis.push({ s: [a, v, a], k: ((distance(a.coord, v.coord) * 2 - cible) / cible) ** 2 }); continue; }
    if (c.forme !== 'traversee') finis.push({ s: [...f.s, a], k: f.k + cout(f.s.at(-1), a) ** 2 });
    if (c.forme !== 'boucle') for (const b of acces) if (distance(a.coord, b.coord) > 4000) finis.push({ s: [...f.s, b], k: f.k + cout(f.s.at(-1), b) ** 2 });
  }
  finis.sort((a, b) => a.k - b.k);
  const choisis = [], cles = exclus.map(s => new Set(s));
  for (const f of finis) {
    const cle = new Set(f.s.slice(1, -1).map(x => x.id));
    if (cles.some(o => [...cle].filter(x => o.has(x)).length > cle.size / 2)) continue;
    choisis.push(f.s); cles.push(cle); if (choisis.length >= combien) break;
  }
  return choisis.map(s => c.jours === 1 ? [s.map(x => x.id)] : s.slice(1).map((x, i) => [s[i].id, x.id]));
}

// Trace les meilleures suites une à une. Chaque vraie distance corrige l'estimation à vol d'oiseau,
// et une suite est abandonnée dès qu'une étape ne respecte pas les critères.
export async function chercherSansIA(zone, c, suivre, maxTraces = 24) {
  const connus = new Map(), souples = new Map(), exclus = [], bons = [], moyens = [], cible = c.kmJour + c.dplusJour / 100; let n = 0, erreur;
  const nommer = et => { const b = bilan(et, c), v = et.length > 1 ? et.slice(0, -1).map(e => e.points.at(-1).nom).slice(0, 2).join(' et ') : et[0].points[1].nom; return { nom: `${b.estBoucle ? 'Boucle' : 'Traversée'} par ${v}`, accroche: '', atouts: [], limites: [], etapes: et, bilan: b }; };
  for (let tour = 0; tour < 60 && n < maxTraces && bons.length < 3; tour++) {
    const [suite] = enchainements(zone, c, 1, connus, exclus); if (!suite) break;
    const et = []; let rate = false;
    for (const ids of suite) {
      const cle = paire(ids[0], ids.at(-1)), neuf = !connus.has(cle);
      if (neuf) { if (n >= maxTraces) { rate = true; break; } suivre(`Calcul sur les sentiers : ${++n} étape${n > 1 ? 's' : ''}`); }
      try {
        const e = await tracerEtape(ids, zone, c), ecart = Math.abs(e.km + e.dplus / 100 - cible) / cible, graves = e.alertes.some(a => a.grave), redhibitoire = ecart > .6 || e.alertes.some(a => a.grave && a.code !== 'long' && a.code !== 'raide');
        if (!e.alertes.some(a => a.grave && a.code !== 'long' && a.code !== 'raide')) souples.set(cle, Math.min(.94, ecart / 2)); connus.set(cle, ecart + (redhibitoire ? 1.5 : graves ? .4 : 0)); et.push({ ...e, titre: e.points.map(p => p.nom).join(' → ') });
        if (redhibitoire) { rate = true; break; }
      } catch (e) { if (/surchargé/.test(e.message)) { if (bons.length || moyens.length) return [...bons, ...moyens].slice(0, 3); throw e; } erreur = e; connus.set(cle, 9); rate = true; break; }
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
  return [...bons, ...moyens.sort((a, b) => a.bilan.graves.length - b.bilan.graves.length)].slice(0, 3);
}
