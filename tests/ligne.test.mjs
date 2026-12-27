// Ligne haute ou chemin de vallée : sur un petit réseau à deux itinéraires.
import test from 'node:test'; import assert from 'node:assert/strict';
import { Reseau, fiabilite, praticable } from '../src/reseau.js'; import { nettoyer, nommerLignes, tracerEtape } from '../src/planner.js'; import { direLigne, SANS_TRACE_MAX } from '../src/ligne.js'; import { plansB } from '../src/planb.js';
const KX = 78.8, KY = 111.2, geo = (x, y) => [6.3 + x / KX, 45 + y / KY];
// Vallée à 1 650 m, crête à 2 250 m au nord. Le chemin du bas est plus court et presque plat : c'est lui que choisit le calcul ordinaire.
const alt = (lon, lat) => Math.max(1640, Math.min(2250, 1650 + (lat - 45) * KY * 400)), relief = { alt, pente: () => 15, penteProche: () => 15 , versant() { return [this.pente(), this.penteProche()]; }};
function monde({ basse = { highway: 'track' }, haute = {}, trou = {}, longueurTrou = .3 } = {}) {
  let id = 1; const noeuds = {}, ways = [], voie = (pts, tags) => { const nodes = [], geometry = []; pts.forEach(([x, y], i) => { const k = i === 0 || i === pts.length - 1 ? `${x}|${y}` : `n${++id}`; const [lon, lat] = geo(x, y); nodes.push(noeuds[k] ??= ++id); geometry.push({ lon, lat }); }); ways.push({ type: 'way', id: ++id, nodes, geometry, tags }); };
  const T2 = { highway: 'path', sac_scale: 'mountain_hiking', trail_visibility: 'good', ...haute }, h = 1.5, m = 7 - longueurTrou / 2, n = 7 + longueurTrou / 2;
  voie([[0, 0], [7, -.02], [14, 0]], basse);
  voie([[0, 0], [1, h / 2], [2, h]], T2); voie([[2, h], [4, h], [m, h]], T2); voie([[m, h], [n, h]], { highway: 'path', sac_scale: 'demanding_mountain_hiking', trail_visibility: 'no', ...trou }); voie([[n, h], [10, h], [12, h]], T2); voie([[12, h], [13, h / 2], [14, 0]], T2);
  const lieux = [{ id: 'R1', type: 'refuge', nom: 'Refuge A', coord: geo(0, 0), alt: 2100 }, { id: 'R2', type: 'refuge', nom: 'Refuge B', coord: geo(14, 0), alt: 2100 }, { id: 'R3', type: 'refuge', nom: 'Refuge C', coord: geo(14, 0), alt: 2100 }], r = new Reseau(); r.ajouter({ elements: ways });
  return { lieux, spots: [{ type: 'sommet', nom: 'Signal Perché', coord: geo(4, 1.5) }], equipes: [], glaciers: [], reseau: r.construire(lieux, relief) };
}
const base = { zone: 'x', jours: 4, kmMin: 5, kmMax: 25, dplusJour: 1000, rythme: 4 }, aller = async (m, o = {}) => { const c = nettoyer({ ...base, ...o }), z = monde(m), e = await tracerEtape(['R1', 'R2'], z, c); nommerLignes([{ etapes: [e] }], z); return { e, z, c }; }, enHaut = e => e.max > 2200;
test('ligne haute : prise quand elle tient largement dans les critères', async () => {
  const { e, z, c } = await aller(); assert.ok(enHaut(e), `max ${e.max}`); assert.ok(e.ligne.prise); assert.deepEqual(e.ligne.par, ['Signal Perché']); assert.match(direLigne(e.ligne), /^Ligne haute par Signal Perché : \d+,\d km de vallée en moins.*avec de la marge/);
  // Le passage sans trace est annoncé, et le chemin du bas reste proposé en plan B.
  const a = e.alertes.find(x => x.code === 'sanstrace'); assert.ok(a && !a.grave); assert.match(a.texte, /300 m sans trace au sol/); const [b] = plansB({ etapes: [e] }, z, c)[0]; assert.equal(b.type, 'bas'); assert.ok(b.max < 1700); assert.match(b.nom, /chemin du bas|Sans dépasser/);
});
test('ligne haute : écartée si la montée est trop proche de l’objectif, et la raison est dite', async () => { const { e } = await aller({}, { dplusJour: 500 }); assert.ok(!enHaut(e)); assert.equal(e.ligne.prise, false); assert.match(direLigne(e.ligne), /Je garde le chemin du bas, car elle demande .*m de montée \(maximum : 500 m\)/); assert.ok(!e.alertes.some(a => a.code === 'sanstrace')); });
test('ligne haute : écartée si la distance frôle le maximum', async () => { const { e } = await aller({}, { kmMin: 5, kmMax: 16 }); assert.ok(!enHaut(e)); assert.match(direLigne(e.ligne), /maximum de 16 km/); });
test('ligne haute : jamais au-dessus du niveau, sur glacier, câblée ou délicate', async () => {
  for (const haute of [{ sac_scale: 'alpine_hiking' }, { safety_rope: 'yes' }, { highway: 'via_ferrata' }]) assert.ok(!enHaut((await aller({ haute })).e), JSON.stringify(haute));
  assert.ok(!enHaut((await aller({}, { sac: 2 })).e), 'T3 refusé à un niveau T2');
  const c = nettoyer({ ...base, eviterGlacier: false }), z = monde(), k = z.reseau.aretes.filter(a => a.z > 2240); k[0].delicat = true; k[0].glacier = 0; const e = await tracerEtape(['R1', 'R2'], z, c); assert.ok(!enHaut(e)); assert.match(direLigne(e.ligne), /passage délicat/); k[0].delicat = false; k[0].glacier = 100; const g = await tracerEtape(['R1', 'R2'], monde(), nettoyer(base)); assert.ok(enHaut(g)); const f = await tracerEtape(['R1', 'R2'], z, nettoyer({ ...base, eviterGlacier: true })); assert.ok(!enHaut(f));
});
test('sans trace au sol : seulement coté T3 au plus, court, et jamais l’hiver', async () => {
  assert.ok(!praticable({ highway: 'path', trail_visibility: 'no' })); assert.ok(!praticable({ highway: 'path', trail_visibility: 'no', sac_scale: 'alpine_hiking' })); assert.ok(praticable({ highway: 'path', trail_visibility: 'no', sac_scale: 'demanding_mountain_hiking' })); assert.equal(fiabilite({ highway: 'path', trail_visibility: 'no', sac_scale: 'demanding_mountain_hiking', surface: 'rock' }), 0);
  assert.ok(!enHaut((await aller({ longueurTrou: SANS_TRACE_MAX / 1000 + .1 })).e)); const z = monde(), k = z.reseau.aretes.findIndex(a => z.reseau.voies[a.v].trail_visibility === 'no'); assert.ok(k >= 0); assert.equal(z.reseau.poids(nettoyer({ ...base, saison: 'hiver' }), 0).dir[k], Infinity); assert.equal(z.reseau.poids(nettoyer({ ...base, sac: 2 }), 0).dir[k], Infinity); assert.ok(Number.isFinite(z.reseau.poids(nettoyer(base), 0).dir[k]));
});
test('ligne haute : rien à dire quand le chemin direct est déjà haut', async () => { const { e } = await aller({ basse: { highway: 'path', sac_scale: 'difficult_alpine_hiking' } }); assert.ok(enHaut(e)); assert.equal(e.ligne, undefined); });
