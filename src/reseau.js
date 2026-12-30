// Moteur d'itinéraire local : tous les sentiers OpenStreetMap de la zone, chargés une fois, calculés sur l'appareil.
import { distance, dansAnneau, distanceLigne } from './geo.js';
import { viseDe } from './sac.js';
export const SAC = { hiking: 1, mountain_hiking: 2, demanding_mountain_hiking: 3, alpine_hiking: 4, demanding_alpine_hiking: 5, difficult_alpine_hiking: 6 };
const VOIES = 'path|footway|track|steps|bridleway|cycleway|via_ferrata|pedestrian|service|unclassified|residential|living_street|tertiary|secondary|primary';
export const requeteReseau = b => { const z = [b.sud, b.ouest, b.nord, b.est].map(v => v.toFixed(5)).join(',');
  return `[out:json][timeout:90];(way["highway"~"^(${VOIES})$"](${z});way["piste:type"~"^(hike|skitour)$"](${z}););out body geom qt;relation["route"~"^(hiking|foot)$"]["network"~"^(iwn|nwn|rwn)$"](${z})->.r;way(r.r)(${z});out ids qt;`; };
const UTILES = ['highway', 'name', 'ref', 'sac_scale', 'trail_visibility', 'surface', 'tracktype', 'access', 'foot', 'motorroad', 'tunnel', 'via_ferrata_scale', 'safety_rope', 'assisted_trail', 'rungs', 'ladder', 'informal', 'seasonal', 'piste:type', 'winter_service', 'bridge'];
const PRIVE = /^(no|private|customers|agricultural|forestry|military)$/;
export const cables = t => t.safety_rope === 'yes' || t.assisted_trail === 'yes' || t.rungs === 'yes' || t.ladder === 'yes';
export const ferrata = t => t.highway === 'via_ferrata' || !!t.via_ferrata_scale;
// Cotation d'une via ferrata, de 0 à 6 : « 3 », « K3 », « C » ou « B/C » (la plus dure compte). null : la carte n'en dit rien.
export const FACILE_MAX = 2, DURE_MAX = 4, NOMS_COTE = ['très facile', 'facile', 'peu difficile', 'assez difficile', 'difficile', 'très difficile', 'extrêmement difficile'];
export function cote(t) { const v = String(t.via_ferrata_scale || '').toUpperCase(), l = /^[K\dA-F/+., -]+$/.test(v) && v.match(/\d|[A-F]/g)?.map(x => (/\d/.test(x) ? +x : x.charCodeAt(0) - 64)).filter(n => n <= 6); return l && l.length ? Math.max(...l) : null; }
export const direCote = n => (n == null ? 'difficulté inconnue' : `cotée ${n} sur 6, ${NOMS_COTE[n]}`);
// Réglage courant : seulement ce que la carte cote facile. Réglage difficile : jusqu'à 4, et ce qu'elle ne cote pas, toujours signalé.
const CROISER = 3; // km-effort ajoutés pour revenir à un carrefour ou à un col déjà traversé : un détour raisonnable passe devant
export const ferrataPermise = (t, c) => { const n = cote(t); return !c.eviterFerrata && (c.ferrataDure ? n == null || n <= DURE_MAX : n != null && n <= FACILE_MAX); };
export const praticable = t => {
  if (t.foot ? PRIVE.test(t.foot) : PRIVE.test(t.access || '')) return false;
  if (t.motorroad === 'yes' || (/^(primary|secondary|tertiary)$/.test(t.highway) && t.tunnel === 'yes')) return false;
  // Sans trace au sol : gardé seulement si le passage est coté T3 au plus. Les poids n'en laissent passer que de courts, et c'est signalé.
  return t.trail_visibility !== 'no' || (SAC[t.sac_scale] || 9) <= 3;
};
// Ce qu'OpenStreetMap sait vraiment du chemin : 2 bien documenté, 1 partiel, 0 à vérifier.
export function fiabilite(t, pente = 0) {
  if (/^(primary|secondary|tertiary|unclassified|residential|living_street|service|pedestrian)$/.test(t.highway)) return 2;
  const vu = t.trail_visibility || '';
  let n = (t.sac_scale ? 2 : 0) + (/excellent|good/.test(vu) ? 2 : /intermediate/.test(vu) ? 1 : /bad|horrible|^no$/.test(vu) ? -3 : 0) + (t.grand ? 2 : 0) + (t.surface || t.tracktype ? 1 : 0) + (t.highway === 'track' ? 2 : 0) + (t.name || t.ref ? 1 : 0) - (t.informal === 'yes' ? 2 : 0);
  if (!t.sac_scale && t.highway !== 'track' && pente > 38) n -= 2; // versant raide et aucune cotation : prudence
  return n >= 3 ? 2 : n >= 1 ? 1 : 0;
}
// Réponse du serveur réduite à l'utile : trois fois moins de mémoire, sur l'appareil comme dans sa réserve.
export const compacter = ({ elements }) => ({ grands: elements.filter(e => e.type === 'way' && !e.nodes).map(e => e.id), voies: elements.filter(e => e.nodes && e.geometry).map(e => {
  const t = {}, g = []; for (const k of UTILES) if (e.tags?.[k]) t[k] = e.tags[k]; for (const p of e.geometry) g.push(p ? p.lon : null, p ? p.lat : null); return { id: e.id, n: e.nodes, g, t };
}) });
// Un tronçon entre deux carrefours. Sa géométrie tient dans un seul tableau d'entiers : lon, lat au millionième, altitude au décimètre.
export class Troncon {
  constructor(o, c) { Object.assign(this, o); const g = this.g = new Int32Array(c.length * 3); let x0 = 9e9, y0 = 9e9, x1 = -9e9, y1 = -9e9, zmax = -9e9; c.forEach(([x, y, z], i) => { g[3 * i] = Math.round(x * 1e6); g[3 * i + 1] = Math.round(y * 1e6); g[3 * i + 2] = Math.round(z * 10); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); zmax = Math.max(zmax, z); }); this.x0 = x0; this.y0 = y0; this.x1 = x1; this.y1 = y1; this.zmax = zmax; }
  get taille() { return this.g.length / 3; }
  point(i) { const g = this.g; return [g[3 * i] / 1e6, g[3 * i + 1] / 1e6, g[3 * i + 2] / 10]; }
  get milieu() { return this.point(this.taille >> 1); }
  get c() { return Array.from({ length: this.taille }, (_, i) => this.point(i)); }
  pres([x, y], dx, dy = dx) { return x > this.x0 - dx && x < this.x1 + dx && y > this.y0 - dy && y < this.y1 + dy; }
}
class Tas {
  k = []; v = [];
  vider() { this.k.length = this.v.length = 0; return this; }
  get taille() { return this.v.length; }
  mettre(k, v) { let i = this.v.length; this.k.push(k); this.v.push(v); while (i) { const p = (i - 1) >> 1; if (this.k[p] <= k) break; this.k[i] = this.k[p]; this.v[i] = this.v[p]; i = p; } this.k[i] = k; this.v[i] = v; }
  prendre() { const r = this.v[0], c = this.k[0], k = this.k.pop(), v = this.v.pop(), n = this.v.length; if (n) { let i = 0; for (;;) { let f = 2 * i + 1; if (f >= n) break; if (f + 1 < n && this.k[f + 1] < this.k[f]) f++; if (this.k[f] >= k) break; this.k[i] = this.k[f]; this.v[i] = this.v[f]; i = f; } this.k[i] = k; this.v[i] = v; } this.cle = c; return r; }
}
const boitesDe = glaciers => glaciers.map(a => { let b = [9e9, 9e9, -9e9, -9e9]; for (const q of a) b = [Math.min(b[0], q[0]), Math.min(b[1], q[1]), Math.max(b[2], q[0]), Math.max(b[3], q[1])]; return [a, b]; }), delicatsDe = equipes => equipes.filter(e => e.type === 'passage délicat').map(e => e.ligne[0]);
// Mesure un tronçon : un point tous les 30 m, avec son altitude, sa pente et ce qui l'entoure.
function tronçon(P, de, a, v, relief, glaciers, delicats) {
  const c = [], six = v => Math.round(v * 1e6) / 1e6, pose = (x, y) => c.push([six(x), six(y), Math.round(relief.alt(x, y) * 10) / 10]); let m = 0, haut = 0, bas = 0, g = 0, raide = 0, expose = 0, pmax = 0, ref = null, zs = 0, x0 = 9e9, y0 = 9e9, x1 = -9e9, y1 = -9e9;
  pose(P[0][0], P[0][1]); for (let i = 1; i < P.length; i++) { const [ax, ay] = P[i - 1], [bx, by] = P[i], n = Math.max(1, Math.ceil(distance(P[i - 1], P[i]) / 30)); for (let k = 1; k <= n; k++) pose(ax + (bx - ax) * k / n, ay + (by - ay) * k / n); }
  for (const q of c) { if (q[0] < x0) x0 = q[0]; if (q[0] > x1) x1 = q[0]; if (q[1] < y0) y0 = q[1]; if (q[1] > y1) y1 = q[1]; }
  // Seuls les glaciers et les passages délicats dont le cadre touche celui du tronçon sont regardés de près.
  const glaces = glaciers.filter(([, b]) => b[0] < x1 && b[2] > x0 && b[1] < y1 && b[3] > y0), my40 = .0005, mx40 = my40 / Math.max(.05, Math.cos(y0 * Math.PI / 180));
  for (let i = 1; i < c.length; i++) {
    const d = distance(c[i - 1], c[i]), mx = (c[i - 1][0] + c[i][0]) / 2, my = (c[i - 1][1] + c[i][1]) / 2, [s, pres] = relief.versant(mx, my); m += d; zs += d * (c[i][2] + c[i - 1][2]) / 2; if (s > pmax) pmax = s;
    if (s >= 30) raide += d; if (pres >= 33) expose += d;
    if (glaces.length && glaces.some(([a, b]) => mx > b[0] && mx < b[2] && my > b[1] && my < b[3] && dansAnneau([mx, my], a))) g += d;
  }
  ref = c[0][2]; for (const q of c) if (q[2] - ref >= 4) { haut += q[2] - ref; ref = q[2]; } else if (ref - q[2] >= 4) { bas += ref - q[2]; ref = q[2]; }
  if (!(m > 0) || !Number.isFinite(haut + bas + zs)) return null;
  return new Troncon({ de, a, v, m, haut, bas, glacier: g, raide, expose, pmax, z: zs / m, delicat: delicats.some(q => q[0] > x0 - mx40 && q[0] < x1 + mx40 && q[1] > y0 - my40 && q[1] < y1 + my40 && distanceLigne(q, c) < 40) }, c);
}
export class Reseau {
  lon = []; lat = []; voies = []; index = new Map(); vus = new Map(); morceaux = []; tas = new Tas();
  // Une réponse Overpass est lue puis oubliée : la mémoire du téléphone reste légère.
  ajouter(json) {
    const { voies, grands } = json.voies ? json : compacter(json);
    for (const e of voies) {
      if (this.vus.has(e.id)) continue; const t = Object.defineProperty({ ...e.t }, 'id', { value: e.id }); this.vus.set(e.id, t); // numéro de la voie, pour reconnaître un circuit balisé
      if (!praticable(t)) continue;
      const v = this.voies.push(t) - 1; let p = [];
      const finir = () => { if (p.length > 1) this.morceaux.push({ p, v }); p = []; };
      e.n.forEach((n, i) => { const x = e.g[2 * i], y = e.g[2 * i + 1]; if (x == null) return finir(); let j = this.index.get(n); if (j == null) { j = this.lon.push(x) - 1; this.lat.push(y); this.index.set(n, j); } p.push(j); });
      finir();
    }
    for (const id of grands) { const t = this.vus.get(id); if (t) t.grand = true; } // la liste des grands itinéraires arrive après les chemins
  }
  xy(i) { return [this.lon[i], this.lat[i]]; }
  // Accroche chaque lieu au chemin le plus proche relié au reste du réseau, puis découpe en tronçons entre carrefours.
  construire(lieux, relief, glaciers = [], equipes = []) {
    this.index = this.vus = null; // chaque brouillon est rendu dès qu'il ne sert plus : c'est ici que la mémoire culmine
    const pere = Int32Array.from(this.lon, (_, i) => i), rac = i => { while (pere[i] !== i) i = pere[i] = pere[pere[i]]; return i; };
    for (const { p } of this.morceaux) for (let i = 1; i < p.length; i++) pere[rac(p[i])] = rac(p[i - 1]);
    const taille = new Map(); this.lon.forEach((_, i) => { const r = rac(i); taille.set(r, (taille.get(r) || 0) + 1); });
    const mini = Math.min(400, this.lon.length * .02); let grille = new Map(); const pas = .005, cle = (x, y) => Math.floor(x / pas) * 100000 + Math.floor(y / pas);
    this.morceaux.forEach(({ p }, m) => { if (taille.get(rac(p[0])) < mini) return; for (let i = 1; i < p.length; i++) { const [ax, ay] = this.xy(p[i - 1]), [bx, by] = this.xy(p[i]); for (let x = Math.floor(Math.min(ax, bx) / pas); x <= Math.floor(Math.max(ax, bx) / pas); x++) for (let y = Math.floor(Math.min(ay, by) / pas); y <= Math.floor(Math.max(ay, by) / pas); y++) { const k = x * 100000 + y; let l = grille.get(k); if (!l) grille.set(k, l = []); l.push(m, i); } } });
    const inserts = new Map(), noeudDe = new Map();
    for (const l of lieux) {
      const [x, y] = l.coord, kx = Math.cos(y * Math.PI / 180); let mieux = null, d = 300;
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) { const c = grille.get(cle(x + dx * pas, y + dy * pas)); if (c) for (let q = 0; q < c.length; q += 2) {
        const { p, v } = this.morceaux[c[q]], a = this.xy(p[c[q + 1] - 1]), b = this.xy(p[c[q + 1]]), ux = (b[0] - a[0]) * kx, uy = b[1] - a[1], n = ux * ux + uy * uy, t = n ? Math.max(0, Math.min(1, ((x - a[0]) * kx * ux + (y - a[1]) * uy) / n)) : 0, pt = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], e = distance([x, y], pt) + (ferrata(this.voies[v]) ? 200 : 0);
        if (e < d) { d = e; mieux = { m: c[q], i: c[q + 1], t, pt }; }
      } }
      if (!mieux) continue;
      const p = this.morceaux[mieux.m].p; let n;
      if (mieux.t < .02) n = p[mieux.i - 1]; else if (mieux.t > .98) n = p[mieux.i];
      else { n = this.lon.push(mieux.pt[0]) - 1; this.lat.push(mieux.pt[1]); let l2 = inserts.get(mieux.m); if (!l2) inserts.set(mieux.m, l2 = []); l2.push({ i: mieux.i, t: mieux.t, n }); }
      noeudDe.set(l.id, n);
    }
    grille = null; taille.clear(); for (const [m, l] of inserts) { l.sort((a, b) => b.i - a.i || b.t - a.t); for (const { i, n } of l) this.morceaux[m].p.splice(i, 0, n); }
    const usage = new Uint8Array(this.lon.length); for (const { p } of this.morceaux) p.forEach((n, i) => { usage[n] = Math.min(9, usage[n] + (i && i < p.length - 1 ? 1 : 2)); }); for (const n of noeudDe.values()) usage[n] = 9;
    const boites = boitesDe(glaciers), delicats = delicatsDe(equipes);
    this.aretes = [];
    for (let m = 0; m < this.morceaux.length; m++) { const { p, v } = this.morceaux[m]; this.morceaux[m] = null; for (let i = 1, a = 0; i < p.length; i++) if (usage[p[i]] > 1 || i === p.length - 1) { const t = tronçon(p.slice(a, i + 1).map(j => this.xy(j)), p[a], p[i], v, relief, boites, delicats); if (t) this.aretes.push(t); a = i; } }
    // Numérotation compacte des carrefours : le calcul des trajets devient presque instantané, même sur un téléphone.
    const num = new Map(), no = x => { let y = num.get(x); if (y == null) num.set(x, y = num.size); return y; };
    for (const a of this.aretes) { a.de = no(a.de); a.a = no(a.a); }
    this.nb = num.size; this.relier();
    this.noeudDe = new Map([...noeudDe].filter(([, n]) => num.has(n)).map(([l, n]) => [l, num.get(n)])); this.lon = this.lat = this.morceaux = null;
    return this;
  }
  relier() {
    const n = this.nb; this.debut = new Int32Array(n + 1); for (const a of this.aretes) { this.debut[a.de + 1]++; if (a.a !== a.de) this.debut[a.a + 1]++; }
    for (let i = 0; i < n; i++) this.debut[i + 1] += this.debut[i];
    // À plat, tout ce que le calcul des trajets relit sans cesse : tronçon signé et carrefour d'arrivée de chaque lien, position de chaque carrefour.
    const total = this.debut[n], pos = this.debut.slice(); this.liens = new Int32Array(total); this.vers = new Int32Array(total); this.px = new Float64Array(n); this.py = new Float64Array(n);
    this.aretes.forEach((a, i) => { const g = a.g, f = g.length - 3; let q = pos[a.de]++; this.liens[q] = i + 1; this.vers[q] = a.a; if (a.a !== a.de) { q = pos[a.a]++; this.liens[q] = -i - 1; this.vers[q] = a.de; } this.px[a.de] = g[0] / 1e6; this.py[a.de] = g[1] / 1e6; this.px[a.a] = g[f] / 1e6; this.py[a.a] = g[f + 1] / 1e6; });
  }
  // Un endroit choisi après coup (hameau, bivouac, refuge absent de la carte) : relié au sentier le plus proche, coupé à cet endroit. Rend faux si rien ne passe à moins de `max` mètres.
  brancher(l, { relief, glaciers = [], equipes = [] }, max = 600) {
    const pere = Int32Array.from({ length: this.nb }, (_, i) => i), rac = i => { while (pere[i] !== i) i = pere[i] = pere[pere[i]]; return i; }, taille = new Int32Array(this.nb); for (const a of this.aretes) pere[rac(a.a)] = rac(a.de); for (let i = 0; i < this.nb; i++) taille[rac(i)]++;
    const dy = max / 110570, dx = max / (111320 * Math.cos(l.coord[1] * Math.PI / 180)), mini = Math.min(400, this.nb * .02); let mieux = null, d = max;
    this.aretes.forEach((a, i) => { if (!a.pres(l.coord, dx, dy) || taille[rac(a.de)] < mini || ferrata(this.voies[a.v])) return; const e = distanceLigne(l.coord, a.c); if (e < d) { d = e; mieux = i; } }); if (mieux == null) return false;
    const a = this.aretes[mieux], c = a.c; let j = 0, m = Infinity; c.forEach((q, i) => { const e = distance(q, l.coord); if (e < m) { m = e; j = i; } });
    const n = this.nb, b = boitesDe(glaciers), k = delicatsDe(equipes), un = j && j < c.length - 1 && tronçon(c.slice(0, j + 1), a.de, n, a.v, relief, b, k), deux = un && tronçon(c.slice(j), n, a.a, a.v, relief, b, k);
    if (un && deux) { this.aretes[mieux] = un; this.aretes.push(deux); this.nb++; this.relier(); this.noeudDe.set(l.id, n); } else this.noeudDe.set(l.id, j * 2 < c.length ? a.de : a.a);
    return true;
  }
  // Coût de marche ressenti, en « km-effort ». Infini : interdit par les critères, sans exception.
  poids(c, seuil) {
    const n = this.aretes.length, dir = new Float64Array(n), inv = new Float64Array(n), hiver = c.saison === 'hiver', vise = hiver ? null : viseDe(c), plafond = c.technique ? c.sac : Math.max(c.sac, Math.min(5, c.sac + 1)); // jamais de T6 par tolérance
    this.aretes.forEach((a, i) => {
      const t = this.voies[a.v], s = SAC[t.sac_scale] || 0, h = t.highway || '', route = /^(primary|secondary|tertiary|unclassified|residential|living_street|service|pedestrian)$/.test(h); let k = 1;
      if (s > plafond || (!h && !hiver)) k = Infinity; else if (s > c.sac) k *= 12; // un cran au-dessus : seulement si c'est court, et signalé
      if (ferrata(t) && (hiver || !ferrataPermise(t, c))) k = Infinity;
      if (cables(t) && c.eviterCables) k = Infinity;
      if (a.glacier > 15 && c.eviterGlacier) k = Infinity;
      if (a.delicat) k *= 1.5;
      if (/bad|horrible/.test(t.trail_visibility || '')) k *= 1.6;
      if (t.trail_visibility === 'no') k = hiver || !s || s > Math.min(3, c.sac) || a.m > 500 || a.delicat ? Infinity : k * 2.5;
      if (!s && !route && h !== 'track') k *= a.pmax > 38 ? 1.7 : 1.1;
      if (/^(primary|secondary)$/.test(h)) k *= 2.5; else if (route) k *= 1.5;
      // Le terrain qu'on est venu chercher attire : alpin en alpinisme, technique quand on l'a demandé.
      if (vise && s <= c.sac && s >= Math.min(4, vise.de)) k *= s >= vise.de ? .5 : .8;
      if (t.grand) k *= 1.12;
      if (a.z < seuil) k *= 1.12;
      if (hiver) { if (a.raide > 20) k = Infinity; else if (a.expose > 60) k *= 1 + 5 * a.expose / a.m; if (/hike|skitour/.test(t['piste:type'] || '')) k *= .7; if (s > 2) k *= 4; }
      const km = a.m / 1000; dir[i] = k * (km + a.haut / 100); inv[i] = k * (km + a.bas / 100);
    });
    return { dir, inv };
  }
  // Plus court chemin depuis un carrefour, dans la limite de `max`, ou jusqu'à `but`. `malus` : tronçons déjà parcourus.
  depuis(n, w, max = 60, malus = null, but = -1, facteur = 3) { // `n` : un carrefour, ou plusieurs départs à la fois
    return this.calculer(n, w, max, malus, but, facteur, new Float32Array(this.nb), new Int32Array(this.nb));
  }
  // Pareil, sur une ardoise réutilisée : le résultat est à lire tout de suite, le calcul suivant l'efface. Évite des centaines de Mo de brouillons.
  essai(n, w, max = 60, malus = null, but = -1, facteur = 3) {
    if (this.ardoise?.[0].length !== this.nb) this.ardoise = [new Float32Array(this.nb), new Int32Array(this.nb)];
    return this.calculer(n, w, max, malus, but, facteur, ...this.ardoise);
  }
  calculer(n, w, max, malus, but, facteur, cout, par) {
    const { dir, inv } = w, revus = malus?.noeuds; cout.fill(Infinity); const t = this.tas.vider(), { debut, liens, vers } = this;
    if (but >= 0 && !Array.isArray(n)) return this.viser(n, w, max, malus, but, facteur, cout, par);
    for (const x of Array.isArray(n) ? n : [n]) { cout[x] = 0; t.mettre(0, x); }
    while (t.taille) {
      const u = t.prendre(), k = t.cle; if (k > cout[u]) continue; if (k > max || u === but) break;
      for (let q = debut[u]; q < debut[u + 1]; q++) { const s = liens[q], v = vers[q], i = (s > 0 ? s : -s) - 1; let x = s > 0 ? dir[i] : inv[i]; if (malus?.has(i)) x *= facteur; else if (revus?.has(v) && v !== but) x += CROISER; x = Math.fround(x + k); if (x < cout[v]) { cout[v] = x; par[v] = s; t.mettre(x, v); } }
    }
    return { cout, par, de: n };
  }
  // Vers un but connu : on explore d'abord ce qui s'en approche. Ce qui reste n'est jamais surestimé (le tronçon le moins cher du réseau, en ligne droite), donc le trajet trouvé reste le meilleur.
  viser(n, w, max, malus, but, facteur, cout, par) {
    const { dir, inv } = w, revus = malus?.noeuds, t = this.tas, { debut, liens, vers, px, py } = this;
    if (w.mini == null) { let m = Infinity; this.aretes.forEach((a, i) => { const x = Math.min(dir[i], inv[i]) / a.m; if (x < m) m = x; }); w.mini = Math.min(m, .01) * .995; }
    const by = py[but], bx = px[but], ky = 110500 * w.mini, kx = ky * Math.cos(Math.min(89, Math.abs(by) + 1.5) * Math.PI / 180), reste = v => { const x = (px[v] - bx) * kx, y = (py[v] - by) * ky; return Math.sqrt(x * x + y * y); };
    cout[n] = 0; t.mettre(reste(n), n); const fait = this.fait?.length === this.nb ? this.fait.fill(0) : (this.fait = new Uint8Array(this.nb));
    while (t.taille) {
      const u = t.prendre(); if (fait[u]) continue; fait[u] = 1; if (t.cle > max || u === but) break; const k = cout[u];
      for (let q = debut[u]; q < debut[u + 1]; q++) { const s = liens[q], v = vers[q]; if (fait[v]) continue; const i = (s > 0 ? s : -s) - 1; let x = s > 0 ? dir[i] : inv[i]; if (malus?.has(i)) x *= facteur; else if (revus?.has(v) && v !== but) x += CROISER; x = Math.fround(x + k); if (x < cout[v]) { cout[v] = x; par[v] = s; t.mettre(x + reste(v), v); } }
    }
    return { cout, par, de: n };
  }
  chemin(arbre, fin) {
    if (!(arbre.cout[fin] < Infinity)) return null; const l = [];
    for (let n = fin; n !== arbre.de;) { const s = arbre.par[n]; l.push(s); const a = this.aretes[Math.abs(s) - 1]; n = s > 0 ? a.de : a.a; }
    return l.reverse();
  }
  // Trajet qui passe par des tronçons imposés, dans l'ordre. Le chemin déjà pris coûte `facteur` fois plus : on ne revient pas sur ses pas s'il existe autre chose.
  enPassant(de, a, via, w, max, deja = new Set(), facteur = 3) {
    const l = []; let n = de; const aller = but => { if (n === but) return true; const c = this.chemin(this.essai(n, w, max, deja, but, facteur), but); if (!c) return false; for (const s of c) deja.add(Math.abs(s) - 1); l.push(...c); n = but; return true; };
    for (const s of via) { const e = this.aretes[Math.abs(s) - 1]; if (!aller(s > 0 ? e.de : e.a)) return null; if (Math.abs(l.at(-1)) !== Math.abs(s)) { l.push(s); deja.add(Math.abs(s) - 1); n = s > 0 ? e.a : e.de; } }
    return aller(a) ? l : null;
  }
  longueur(chemin) { let m = 0; for (const s of chemin) m += this.aretes[Math.abs(s) - 1].m; return m; }
  // Mètres parcourus deux fois sur un même trajet : la marque d'un aller-retour.
  repete(chemin) { const vus = new Set(); let m = 0; for (const s of chemin) { const i = Math.abs(s) - 1; if (vus.has(i)) m += this.aretes[i].m; else vus.add(i); } return m; }
  // Pareil, en comptant aussi ce qui a été marché les jours d'avant.
  dejaVu(chemin, pris) { let m = this.repete(chemin); for (const i of new Set(chemin.map(s => Math.abs(s) - 1))) if (pris.has(i)) m += this.aretes[i].m; return m; }
  // Carrefours déjà traversés où ce trajet revient par un autre sentier. Un col compte double.
  croise(chemin, pris) { const l = pris.noeuds; if (!l?.size) return 0; let n = 0; chemin.forEach((s, k) => { if (k === chemin.length - 1 || pris.has(Math.abs(s) - 1)) return; const a = this.aretes[Math.abs(s) - 1], v = s > 0 ? a.a : a.de; if (l.has(v)) n += this.pres?.has(v) ? 2 : 1; }); return n; }
  // Les carrefours d'un même col vont ensemble : passer à côté, c'est y repasser.
  situerCols(cols) { if (this.pres) return; this.pres = new Map(); const { px, py } = this; for (const c of cols) { const ky = 110570, kx = 111320 * Math.cos(c.coord[1] * Math.PI / 180), g = []; for (let i = 0; i < this.nb; i++) if (Math.abs(py[i] - c.coord[1]) * ky < 120 && Math.hypot((px[i] - c.coord[0]) * kx, (py[i] - c.coord[1]) * ky) < 120) g.push(i); for (const i of g) this.pres.set(i, [...(this.pres.get(i) || []), ...g]); } }
  passer(chemin, noeuds) { for (const s of chemin) { const a = this.aretes[Math.abs(s) - 1]; for (const v of [a.de, a.a]) { noeuds.add(v); for (const q of this.pres?.get(v) || []) noeuds.add(q); } } }
  // Même forme qu'une réponse du serveur : coordonnées, tronçons et étiquettes, plus fiabilité et pente pour la carte.
  trace(chemin) {
    const coords = [], segments = [], qualite = [];
    for (const s of chemin) {
      const a = this.aretes[Math.abs(s) - 1], t = this.voies[a.v], c = s > 0 ? a.c : a.c.reverse(), i0 = Math.max(0, coords.length - 1);
      coords.push(...(coords.length ? c.slice(1) : c)); segments.push({ m: a.m, tags: t.grand ? { ...t, route_hiking_rwn: 'yes' } : t });
      qualite.push({ i0, i1: coords.length - 1, fiable: fiabilite(t, a.pmax), pente: Math.round(a.pmax), raide: a.raide, expose: a.expose, glacier: a.glacier, ...(a.delicat ? { delicat: true } : {}), m: a.m });
    }
    for (const q of [coords[0], coords.at(-1)]) if (!q) throw new Error('Trace vide');
    return { coords, segments, qualite, altitudes: 'relief' };
  }
}
