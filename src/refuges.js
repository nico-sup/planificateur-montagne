// Notes des refuges : confort connu, cadre et tranquillité. Tout vient de la carte et de refuges.info, jamais d'avis inventés.
import { distance, distanceLigne } from './geo.js';
import { accesPossibles, nuitsPossibles, seuilVallee } from './planner.js';
import { NOMS_CONFORT } from './confort.js';
const sur10 = v => Math.round(Math.min(10, Math.max(0, v)) * 10) / 10;
// Confort, sur 10. Deux barèmes, une seule échelle : un refuge tenu part de plus haut (quelqu'un t'accueille), une cabane ne dépasse guère 7.
// [clé, vu, absent, ignoré, déduit] : « ignoré » vaut moins que « vu », et « déduit » dit ce qu'un refuge tenu offre presque toujours.
const TENU = [['repas', 1.6, 0, 1.1, true], ['eau', .9, .3, .5, false], ['wc', .8, 0, .55, true], ['douche', 1.4, 0, .35, false], ['chambres', .4, 0, .1, false], ['courant', .4, 0, .1, false], ['cuisine', .2, .1, .1, false]];
const CABANE = [['chauffage', 1.6, 0, .4, false], ['matelas', 1.1, 0, .2, false], ['eau', 1.2, 0, .4, false], ['couvertures', .6, 0, .15, false], ['wc', .5, 0, .15, false], ['courant', .3, 0, 0, false], ['bois', .3, 0, 0, false], ['cuisine', .2, 0, 0, false]];
// `n` est null seulement quand rien ne dit que ce bâtiment accueille du monde : mieux vaut le dire qu'inventer une note.
export function noterQualite(l) {
  const c = l.confort || {}, cabane = l.type === 'cabane' || (c.garde === false && !c.tenu), tenu = !cabane && !!(c.garde || c.tenu || l.type === 'gite' || l.tel || l.site || l.mail || l.reserver);
  if (!cabane && !tenu) return { n: null, sur: 0, pourquoi: [], probable: [], inconnu: [], maj: c.maj };
  const plus = [], sans = [], probable = [], inconnu = []; let p = cabane ? 1.2 : 3.2, vus = 0; const bareme = cabane ? CABANE : TENU; if (tenu) plus.push(NOMS_CONFORT.garde);
  for (const [k, vu, non, ignore, deduit] of bareme) {
    const nom = NOMS_CONFORT[k]; if (c[k] === true) { p += vu; vus++; plus.push(nom); } else if (c[k] === false) { p += non; vus++; sans.push(k === 'eau' && tenu ? 'pas d’eau en libre accès' : `sans ${nom}`); } else { p += ignore; if (deduit) probable.push(nom); else if (!['courant', 'bois', 'cuisine', 'chambres'].includes(k)) inconnu.push(nom); }
  }
  if (tenu && l.places) { p += l.places <= 30 ? .5 : l.places <= 50 ? .35 : l.places < 90 ? .15 : 0; plus.push(...(l.places <= 30 ? ['petite taille'] : [])); if (l.places >= 90) sans.push(`${l.places} places, grands dortoirs possibles`); }
  if (c.etat === 1) { p += .6; plus.push('bon état signalé'); } else if (c.etat === -1) { p -= 1.2; sans.push('mauvais état signalé'); } if (l.mur) { p -= 1; sans.push('un mur manque'); }
  return { n: sur10(p), sur: vus >= (cabane ? 4 : 3) ? 2 : vus ? 1 : 0, pourquoi: [...plus, ...sans], probable, inconnu, maj: c.maj };
}
const ROUTE = /^(primary|secondary|tertiary|unclassified|residential|living_street|service)$/;
const CARROSSABLE = /^(primary|secondary|tertiary|unclassified|residential|living_street)$/;
const loin = m => (m < 950 ? `${Math.max(50, Math.round(m / 50) * 50)} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`);
// Une fois par secteur : les portions de route et de grands itinéraires, pour savoir lesquelles passent au refuge.
function abords(zone) { const r = zone.reseau; return r.abords ??= { routes: r.aretes.filter(a => ROUTE.test(r.voies[a.v].highway || '')), grands: r.aretes.filter(a => r.voies[a.v].grand) }; }
const passe = (l, aretes, m) => aretes.some(a => a.pres(l.coord, .03, .02) && distanceLigne(l.coord, a.c) <= m);
export function noterCadre(l, zone, seuil) {
  const pres = (type, m) => (zone.spots || []).filter(s => s.type === type).map(s => [s, distance(s.coord, l.coord)]).filter(([, d]) => d <= m).sort((a, b) => a[1] - b[1]), z = l.alt || 0; let p = 0; const r = [];
  const lacs = pres('lac', 1000); if (lacs.length) { p += Math.min(3, .8 + 1.2 * lacs.length); r.push(`${lacs[0][0].nom} à ${loin(lacs[0][1])}`); }
  const glace = Math.min(Infinity, ...(zone.glaciers || []).map(g => { let m = Infinity; for (let i = 0; i < g.length; i += 3) m = Math.min(m, distance(g[i], l.coord)); return m; })); if (glace < 3500) { p += glace < 1500 ? 2.2 : 1.4; r.push(`glacier à ${loin(glace)}`); }
  const cimes = pres('sommet', 3500).filter(([s]) => s.alt > z + 450).sort((a, b) => b[0].alt - a[0].alt); if (cimes.length) { const h = cimes[0][0].alt - z; p += Math.min(2, h / 600); r.push(`au pied de ${cimes[0][0].nom}, ${Math.round(h / 10) * 10} m plus haut`); }
  if (zone.relief) { let bas = 0; const kx = 1 / (111320 * Math.cos(l.coord[1] * Math.PI / 180)); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; if (zone.relief.alt(l.coord[0] + Math.sin(a) * 1200 * kx, l.coord[1] + Math.cos(a) * 1200 / 110574) < z - 130) bas++; } if (bas >= 3) { p += bas >= 5 ? 1.8 : 1.1; r.push(bas >= 5 ? 'en balcon, vue très dégagée' : 'vue dégagée'); } }
  const vues = pres('point de vue', 800).length, chutes = pres('cascade', 900); if (vues) { p += Math.min(1.2, .7 * vues); r.push('point de vue tout près'); } if (chutes.length) { p += .8; r.push(`cascade à ${loin(chutes[0][1])}`); }
  p += Math.min(2.2, Math.max(0, (z - seuil) / 450)); if (z >= seuil + 500) r.push(`${Math.round(z / 10) * 10} m d’altitude`);
  if (passe(l, abords(zone).routes, 250)) { p -= 1.5; r.push('au bord d’une route'); }
  return { n: sur10(10 * (1 - Math.exp(-Math.max(.4, p) / 3.6))), pourquoi: r };
}
// Risque de monde, de 0 à 10. Une déduction, pas un comptage : la note affichée est son inverse, la tranquillité.
export function noterCalme(l, zone, heures) {
  let p = 0; const r = [], a = abords(zone), lac = (zone.spots || []).some(s => s.type === 'lac' && distance(s.coord, l.coord) < 1000);
  if (passe(l, a.routes, 250)) { p += 4; r.push('une route arrive au refuge'); } else if (heures < 1) { p += 3.5; r.push('moins d’une heure à pied de la route'); } else if (heures < 2) { p += 2.4; r.push('moins de 2 h à pied de la route'); } else if (heures < 3) { p += 1.2; r.push('2 à 3 h à pied de la route'); } else if (Number.isFinite(heures)) r.push(`environ ${Math.round(heures)} h à pied de la route`); else p += 1;
  if (passe(l, a.grands, 250)) { p += 2.5; r.push('sur un grand itinéraire balisé'); } else r.push('hors des grands itinéraires');
  if (l.places >= 100) { p += 2; r.push(`${l.places} places`); } else if (l.places >= 60) { p += 1.2; r.push(`${l.places} places`); } else if (l.places) r.push(`${l.places} places seulement`);
  if (l.confort?.connu) p += .6; if (lac && heures < 2.5) { p += 1; r.push('lac facile d’accès'); }
  const risque = sur10(p); return { n: sur10(10 - risque), risque: risque >= 5.5 ? 'fort' : risque >= 3 ? 'moyen' : 'faible', pourquoi: r };
}
// Un beau coin tranquille ne rattrape pas un abri où l'on dort mal : la note d'ensemble ne dépasse jamais la qualité de plus de 3,5.
// Sans savoir si on y dort bien, ni même si on y dort, pas de note d'ensemble : ce refuge passe après les autres.
export const noteRefuge = n => (n.qualite.n == null ? null : sur10(Math.min(n.qualite.n + 3.5, .35 * n.qualite.n + .35 * n.cadre.n + .3 * n.calme.n)));
// Tous les refuges utilisables du secteur, notés. `atteignable` suit tes critères : sans câble, sans glacier, dans ton niveau.
export function noterSecteur(zone, c) {
  const r = zone.reseau; if (!r) return []; const seuil = seuilVallee(zone), w = zone.poids?.c === c ? zone.poids.w : r.poids(c, seuil), libre = { dir: Float64Array.from(r.aretes, a => a.m / 1000 + a.haut / 100), inv: Float64Array.from(r.aretes, a => a.m / 1000 + a.bas / 100) }, brut = { dir: Float64Array.from(r.aretes, (a, i) => (w.dir[i] < Infinity ? a.m / 1000 + a.haut / 100 : Infinity)), inv: Float64Array.from(r.aretes, (a, i) => (w.inv[i] < Infinity ? a.m / 1000 + a.bas / 100 : Infinity)) };
  // Temps de marche depuis la route la plus proche. Près du bord du secteur, une route plus courte peut exister dehors : on ne donne alors aucun temps.
  const bouts = new Set(); for (const a of r.aretes) if (CARROSSABLE.test(r.voies[a.v].highway || '')) { bouts.add(a.de); bouts.add(a.a); }
  const marche = bouts.size ? r.depuis([...bouts], libre, 80).cout : null, acces = accesPossibles(zone, c).filter(a => !a.sansRoute).map(a => r.noeudDe.get(a.id)), joint = acces.length ? r.depuis(acces, brut, 200).cout : null;
  const toits = nuitsPossibles(zone, c.mode === 'tente' ? 'mixte' : c.mode, c.jours, c.saison === 'hiver', c.personnes, c.date).filter(l => l.type !== 'camping' && r.noeudDe.has(l.id));
  return toits.map(l => { const n = r.noeudDe.get(l.id), effort = marche ? marche[n] : Infinity, marge = zone.centre ? zone.rayonKm - distance(l.coord, zone.centre) / 1000 : Infinity, heures = effort <= Math.max(6, marge * 1.6) ? effort / c.rythme : NaN, notes = { qualite: noterQualite(l), cadre: noterCadre(l, zone, seuil), calme: noterCalme(l, zone, heures) }; notes.note = noteRefuge(notes); return { ...l, notes, atteignable: !!joint && joint[n] < Infinity, marche: Number.isFinite(heures) ? Math.round(heures * 4) / 4 : null, loin: zone.depart ? Math.round(distance(l.coord, zone.depart.coord) / 100) / 10 : null }; }).sort((a, b) => b.atteignable - a.atteignable || (b.notes.note ?? -1) - (a.notes.note ?? -1));
}
// Accroche les notes aux nuits et aux refuges voisins de chaque proposition.
export function accrocher(props, liste) {
  const par = new Map(liste.map(l => [l.id, l])); for (const p of props) { p.nuits = p.etapes.slice(0, -1).map(e => e.points.at(-1)).map(x => { const l = par.get(x.id); if (l) x.notes = l.notes; return x.notes?.note; }).filter(v => v != null); for (const x of p.autour || []) if (par.has(x.id)) x.notes = par.get(x.id).notes; p.refuges = p.nuits.length ? sur10(p.nuits.reduce((a, b) => a + b, 0) / p.nuits.length) : null; }
  liste.forEach(l => { l.dans = props.map((p, i) => [p, i]).filter(([p]) => p.etapes.slice(0, -1).some(e => e.points.at(-1).id === l.id)).map(([, i]) => i); }); return liste;
}
export const TRIS_REFUGES = { note: ['Pour toi', l => l.notes.note ?? -1], qualite: ['Qualité', l => l.notes.qualite.n ?? -1], cadre: ['Beauté', l => l.notes.cadre.n], calme: ['Moins de monde', l => l.notes.calme.n], haut: ['Plus hauts', l => l.alt || 0] };
export const avis = l => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${l.nom} ${l.coord[1].toFixed(5)},${l.coord[0].toFixed(5)}`)}`;
