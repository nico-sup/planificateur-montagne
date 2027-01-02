// Ce qu'on met dans le sac, selon l'activité. Une seule source pour la fiche, le PDF et les tests.
export const ACTIVITES = {
  rando: { nom: 'Rando', long: 'Randonnée', saison: 'ete' }, balade: { nom: 'Balade', long: 'Balade', saison: 'ete' }, trail: { nom: 'Trail', long: 'Trail', saison: 'ete', hiver: true },
  ferrata: { nom: 'Via ferrata', long: 'Rando et via ferrata', saison: 'ete' }, alpi: { nom: 'Alpinisme', long: 'Alpinisme', saison: 'ete' },
  raquettes: { nom: 'Raquettes', long: 'Raquettes', saison: 'hiver' }, skirando: { nom: 'Ski de rando', long: 'Ski de randonnée', saison: 'hiver' },
};
// Le trail se fait aussi l'hiver. Les activités propres à la saison passent devant.
export const enSaison = (k, s) => !!ACTIVITES[k] && (ACTIVITES[k].saison === s || (s === 'hiver' && !!ACTIVITES[k].hiver));
export const activitesDe = s => Object.keys(ACTIVITES).filter(k => enSaison(k, s)).sort((a, b) => (ACTIVITES[b].saison === s) - (ACTIVITES[a].saison === s));
export const activiteDe = c => { const s = c.saison === 'hiver' ? 'hiver' : 'ete'; return enSaison(c.activite, s) ? c.activite : s === 'hiver' ? 'raquettes' : 'rando'; };
// Ce que l'app ne sait pas proposer en séjour, dit tel quel plutôt que de tracer au hasard.
export const SANS_SEJOUR = {
  skifond: ['Ski de fond', 'Ski de fond : l’app ne trace pas de séjour, car elle ne sait pas si les pistes damées sont ouvertes ni si elles relient des hébergements. Les pistes connues sont sur la carte.'],
  escalade: ['Escalade', 'Escalade : l’app ne connaît pas assez bien les voies ni leur cotation. Elle préfère ne rien te proposer. Choisis ta voie dans un topo récent, ou avec un guide.'],
};
// Ce que chaque activité accepte sur le chemin. Tout le reste garde les réglages de la rando.
const RANDO = { sac: 3, eviterCables: true, eviterFerrata: true, ferrataDure: false, eviterGlacier: true, technique: false };
export const REGLAGES = { rando: RANDO, trail: RANDO, balade: { ...RANDO, sac: 2 }, raquettes: { ...RANDO, sac: 2 }, skirando: { ...RANDO, sac: 2 }, ferrata: { ...RANDO, eviterCables: false, eviterFerrata: false }, alpi: { ...RANDO, sac: 5, eviterCables: false, eviterFerrata: true, eviterGlacier: false } };
// Ce que l'app sait et ne sait pas faire pour chaque activité. Dit partout où l'activité compte.
export const CONSEIL_PRO = 'Avant de partir, renseigne-toi auprès d’un guide, du bureau des guides ou du refuge';
// Le niveau technique, toujours choisi exprès. Aucun sentier au-dessus de la limite, même court.
// Rando : jusqu'à T4. Trail : T3 et T4. Alpinisme : T5. Via ferrata : passages cotés 3 ou 4 sur 6, ou sans cotation.
export const TECHNIQUE = { rando: { ...RANDO, sac: 4, eviterCables: false, technique: true }, trail: { ...RANDO, sac: 4, technique: true }, ferrata: { ...REGLAGES.ferrata, sac: 4, ferrataDure: true, technique: true }, alpi: { ...REGLAGES.alpi, technique: true } };
export const ALERTES = {
  rando: `Itinéraire technique, pour personnes expérimentées ou avec un guide. Sentiers jusqu’à T4 : on s’aide des mains, et une chute peut être grave. ${CONSEIL_PRO} : état du chemin, neige et météo.`,
  trail: `Parcours technique, pour personnes à l’aise en terrain de montagne. Sentiers T3 et T4, raides et exposés par endroits, où l’on ne court pas partout. ${CONSEIL_PRO} : état du chemin, neige et météo. Compte plus de temps que l’app sur ces passages.`,
  ferrata: `Itinéraire difficile, pour personnes expérimentées ou avec un guide. Passages cotés 3 ou 4 sur 6, ou de difficulté inconnue. ${CONSEIL_PRO} : état des câbles, neige, météo et retraite possible. L’app ne sait pas si la voie est ouverte, et ses horaires ne comptent pas le temps en plus dans les câbles.`,
  alpi: `Itinéraire alpin difficile, pour alpinistes autonomes ou avec un guide. Sentiers jusqu’à T5 : escalade facile, terrain exposé, souvent sans balisage. Ce n’est pas un topo de course. ${CONSEIL_PRO} : conditions du jour, neige, glacier et matériel.`,
};
const T5 = `Sentiers jusqu’à T5 : escalade facile, terrain exposé, souvent sans balisage, et une chute peut être mortelle. ${CONSEIL_PRO} : état du chemin, neige, météo et matériel.`;
export const ALERTES_T5 = { rando: `Itinéraire très difficile, pour personnes très expérimentées ou avec un guide. ${T5}`, trail: `Parcours très difficile, où l’on ne court pas partout, pour personnes très expérimentées. ${T5}` };
// Les cotations qu'on est venu chercher, ou null. Rando : exactement le niveau choisi, T4 ou T5. Trail : T3 et T4, ou T5. Alpinisme : T4 et T5, ou T5 seul au niveau technique.
export const viseDe = c => { const a = activiteDe(c); return a === 'alpi' ? { de: c.technique && c.sac >= 5 ? 5 : 4, a: 5 } : !c.technique || c.sac < 4 || !/^(rando|trail)$/.test(a) ? null : c.sac >= 5 ? { de: 5, a: 5 } : { de: a === 'trail' ? 3 : 4, a: 4 }; };
// L'alerte du séjour, ou null si rien de difficile n'a été demandé.
export const alerteDe = c => (c.technique ? (c.sac >= 5 && ALERTES_T5[activiteDe(c)]) || ALERTES[activiteDe(c)] || null : c.ferrataDure ? ALERTES.ferrata : null);
export const limiteDe = c => alerteDe(c) || limiteSaison(activiteDe(c), c.saison);
export const limiteSaison = (a, s) => (s === 'hiver' && a === 'trail' ? LIMITES.trailHiver : LIMITES[a]);
export const LIMITES = {
  trailHiver: 'Le tracé évite les pentes de 30° et plus, comme en raquettes. L’app ne sait pas si le chemin est tassé, enneigé ou verglacé, et elle ne tient pas compte du bulletin d’avalanche du jour. Compte plus de temps.',
  ferrata: 'Une via ferrata n’entre dans le tracé que si elle est reliée aux sentiers et cotée facile. Vérifie qu’elle est ouverte.',
  alpi: 'Le tracé reste sur les sentiers connus de la carte. Il ne valide ni une course, ni l’état d’un glacier : prépare-la avec un topo, et avec un guide si tu n’es pas autonome.',
  skirando: 'Le tracé évite les pentes de 30° et plus, comme en raquettes. Ce n’est pas un topo de descente, et il ne tient pas compte du bulletin d’avalanche du jour.',
};

// ---- Le poids ----
// La règle, dans l'ordre : 1. chaque activité a son niveau de matériel (0 confort, 1 léger, 2 ultra-léger) ; 2. si le sac dépasse la cible du séjour,
// on allège d'abord ce qui fait gagner le plus ; 3. ce qui sert à tous se porte à plusieurs. Ce qui protège (`fixe`) n'est jamais allégé pour tenir la cible, ni retiré.
const NIVEAU = { balade: 0, rando: 1, trail: 2, ferrata: 1, alpi: 1, raquettes: 1, skirando: 1 };
export const REGLES = {
  balade: 'Confort d’abord : la journée est courte, le sac reste petit.',
  rando: 'Léger : une seule tenue de rechange, petits formats, serviette microfibre.',
  trail: 'Ultra-léger : textile qui sèche vite, mini serviette microfibre, rien en double.',
  ferrata: 'Léger sur les vêtements, pour garder de la place au baudrier, à la longe et au casque.',
  alpi: 'Léger sur les vêtements et la toilette, jamais sur la corde, les crampons ou les habits chauds.',
  raquettes: 'Léger sur le confort, jamais sur le chaud ni sur le matériel d’avalanche.',
  skirando: 'Léger sur le confort, jamais sur le chaud ni sur le matériel d’avalanche.',
};
// Cible en kilos, eau et nourriture comprises : sortie d'un jour, nuits sous un toit, nuits avec tente ou en abri non gardé.
const CIBLES = { balade: [4, 7, 11], rando: [5.5, 8, 13], trail: [3.5, 5, 8], ferrata: [8, 10, 15], alpi: [11, 13, 17.5], raquettes: [7.5, 9.5, 16], skirando: [7.5, 9.5, 16] };
const virgule = (v, d = 1) => v.toLocaleString('fr-FR', { maximumFractionDigits: d }), pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
export const direPoids = g => (g < 950 ? `${Math.max(5, Math.round(g / (g < 100 ? 5 : 10)) * (g < 100 ? 5 : 10))} g` : `${virgule(g / 1000)} kg`);
// Température de la nuit au point de couchage le plus haut : moyenne du mois au niveau de la mer, moins 6 °C par 1 000 m, un peu plus froid vers le nord.
const MER = [3, 4, 6, 8, 12, 15, 17, 17, 14, 11, 6, 4];
export function nuitFroide({ mois, hiver, nuitAlt, lat = 45 }) { const base = Math.abs(lat) < 30 ? 22 : (mois ? MER[mois - 1] : hiver ? 3 : 14) - Math.max(0, Math.abs(lat) - 46) * .5; return Math.round(base - (nuitAlt || 0) * .006); }

// Un objet : `v` ses versions, de la plus confortable à la plus légère, en grammes ; une version nulle veut dire « laisse-le à la maison ».
// `soi` : porté sur toi, hors du sac. `pour` : un seul pour tant de personnes, donc à partager. Les poids sont des ordres de grandeur.
function objets(activite, x) {
  const l = []; let cat = ''; const o = (id, v, plus = {}) => l.push({ id, cat, v: v.map(y => (Array.isArray(y) ? y : [y, 0])), n: 1, ...plus }), F = { fixe: true }, S = { soi: true };
  const neige = activite === 'raquettes' || activite === 'skirando' || !!x.hiver, trail = activite === 'trail', balade = activite === 'balade', alpi = activite === 'alpi', nuits = x.nuits || 0, jours = nuits + 1, dehors = !!(x.tente && nuits), seul = x.sansGardien || 0, couche = dehors || seul > 0, sousToit = !!(x.refuge && nuits), froid = neige || alpi || x.haut || x.demi, T = nuitFroide(x), confort = Math.min(10, Math.floor((T - 5) / 5) * 5);
  if (neige) {
    cat = 'Neige et avalanche'; o('dva', ['DVA, porté et testé chaque matin'], S); o('pelle', [['Pelle et sonde, une par personne', 950]], F); o('forme', ['Une personne formée au secours en avalanche dans le groupe'], S);
    if (activite === 'skirando') { o('skis', ['Skis, bâtons et fixations de randonnée'], S); o('chaus', ['Chaussures de ski de rando'], S); o('peaux', [['Peaux et couteaux, colle vérifiée', 750]], F); o('casque', [['Casque', 350]], F); o('ki', [['Kit de réparation : vis, fil de fer, colliers, multi-outil', 350]], { ...F, pour: 6 }); }
    else if (trail) { o('cramp', [['Crampons légers pour chaussures de trail', 400]], F); o('batons', ['Bâtons à grandes rondelles'], S); }
    else { o('raq', ['Raquettes avec cales de montée'], S); o('batons', ['Bâtons à grandes rondelles'], S); o('cramp', [['Crampons légers', 400]], F); }
  }
  if (alpi) {
    cat = 'Alpinisme'; o('casque', [['Casque', 300]], F); o('baud', [['Baudrier, 3 mousquetons à vis, descendeur, longe', 850]], F); o('co', [['Corde adaptée à la course', 2600]], { ...F, pour: 3 }); o('cramp', [['Crampons réglés sur tes chaussures, avec antibottes', 850]], F); o('piolet', [['Piolet', 450]], F); o('crev', [['Matériel de secours en crevasse : broche, anneaux, poulie ou bloqueur', 500]], F); o('lun4', ['Lunettes de catégorie 4'], S); o('to', [['Topo de la course et conditions récentes', 60]], { ...F, pour: 6 });
  }
  if (activite === 'ferrata' || (x.ferrata && !alpi)) { cat = 'Via ferrata'; o('baud', [['Baudrier', 400]], F); o('longe', [['Longe de via ferrata avec absorbeur, aux normes', 550]], F); o('casque', [['Casque', 300]], F); o('gantsv', [['Gants de via ferrata', 80]], F); o('longec', [['Longe courte pour se reposer', 120]], F); }
  else if (x.cables && !alpi) { cat = 'Passages équipés'; o('casque', [['Casque', 300]], F); o('gantsv', [['Gants', 80]], F); o('longec', [['Longe pour les moins à l’aise', 200]], F); }
  cat = 'Sur toi';
  if (activite !== 'skirando') o('chaus', [alpi ? 'Chaussures d’alpinisme cramponnables' : trail ? 'Chaussures de trail à semelle accrocheuse' : balade ? 'Chaussures de marche confortables' : 'Chaussures de montagne déjà portées'], S);
  o('tenue', [neige || alpi ? 'Première couche chaude, pantalon de montagne' : trail ? 'T-shirt respirant ultra-léger, short ou collant de trail' : 'T-shirt technique ou en laine fine, pantalon de marche : pas de coton'], S); if (!neige) o('batons', [trail ? 'Bâtons légers, pliables' : 'Bâtons'], S); o('soleil', ['Lunettes, casquette'], S);
  cat = 'Vêtements';
  o('veste', [['Veste imperméable à capuche', 480], ['Veste imperméable légère, à capuche', 330], ['Veste imperméable ultra-légère, à capuche et coutures étanches', 190]], F);
  o('chaud', froid ? [['Doudoune chaude', 480], ['Doudoune légère', 330], ['Doudoune ultra-légère', 220]] : [['Polaire', 400], ['Polaire fine', 260], ['Couche chaude ultra-légère, même en été', 180]], F);
  if (froid) o('gants', [['Bonnet et gants chauds', 180], ['Bonnet et gants', 130], ['Bonnet et gants fins', 70]], F); if (neige || alpi) o('gants2', [['Masque et gants de rechange', 260]], F);
  if (froid) o('pluie', [['Surpantalon imperméable', 300], ['Surpantalon imperméable léger', 200], ['Surpantalon de pluie ultra-léger', 110]], F);
  if (nuits) {
    o('rechange', [['Deux tenues de rechange', 900], ['Une seule tenue de rechange, qui sèche vite', 450], ['Une seule tenue de rechange, en textile ultra-léger', 220]]);
    const p = Math.min(nuits, 2); o('chaussettes', [[`Chaussettes de rechange, ${pluriel(p, 'paire')}`, 80 * p], ['Chaussettes de rechange, 1 paire : on lave le soir', 60], ['Chaussettes fines de rechange, 1 paire', 35]]); o('sandales', [['Sandales pour le soir', 450], ['Sandales ultra-légères pour le soir', 220], null]);
  } else if (neige || alpi || x.demi) o('chaussettes', [['Chaussettes de rechange, 1 paire', 80]]);
  if (sousToit || couche) {
    cat = 'Pour la nuit';
    if (sousToit) o('drap', [['Drap de sac en coton', 380], ['Drap de sac en microfibre', 220], ['Drap de sac en soie', 120]]); o('bouchons', [['Bouchons d’oreilles', 5]]);
    if (dehors) { o('te', x.hiver ? [['Tente 4 saisons pour 2', 3400], ['Tente 4 saisons légère pour 2', 2600]] : [['Tente pour 2', 3000], ['Tente légère pour 2', 2000], ['Tente ultra-légère pour 2', 1200]], { pour: 2 }); }
    if (couche) {
      const d = 550 + Math.max(0, 10 - confort) * 38; o('duvet', [1.35, 1, .75].map((k, i) => [`Sac de couchage${['', ' en duvet', ' en duvet ultra-léger'][i]}, confort ${confort} °C`, Math.round(d * k / 10) * 10]));
      o('matelas', confort <= -10 ? [['Matelas isolant pour la neige', 800], ['Matelas gonflable isolant pour la neige', 550]] : [['Matelas isolant', 750], ['Matelas gonflable léger', 450], ['Matelas mousse court ou gonflable ultra-léger', 300]]);
      o('re', [['Réchaud et gaz', 750], ['Petit réchaud et gaz', 480], ['Réchaud ultra-léger et petite cartouche', 330]], { pour: 3 }); o('po', [['Popote', 700], ['Popote légère', 400], ['Une casserole en titane', 150]], { pour: 3 }); o('bol', [['Bol, tasse et couverts', 220], ['Tasse et cuillère', 90], ['Une cuillère longue', 15]]);
    }
  }
  cat = 'Eau et repas'; const litres = (trail || balade || neige ? 1.5 : 2) + (!neige && x.max && x.max < 1600 && (!x.mois || (x.mois > 5 && x.mois < 10)) ? .5 : 0);
  o('eau', [[`Eau : ${virgule(litres)} L au départ`, litres * 1000]], F); if (neige) o('thermos', [['Thermos', 350]], F); o('gourde', [['Gourde', 250], ['Poche à eau ou bouteille légère', 140], ['Flasques souples', 60]]);
  if (couche) o('fi', [['Filtre à eau', 350], ['Petit filtre à eau', 90]], { pour: 4 }); else if (!balade) o('pastilles', [['Pastilles pour traiter l’eau', 15]], F);
  const portes = Math.min(jours, couche ? 4 : 3), ravit = jours > portes ? ', puis ravitaillement en route' : '';
  if (balade && !nuits) o('repas', [['Pique-nique', 500]], F); else if (dehors) o('repas', [900, 750, 620].map((g, i) => [`${['Repas et encas', 'Repas secs et encas', 'Repas lyophilisés et encas denses'][i]} pour ${pluriel(portes, 'jour')}${ravit}`, g * portes]));
  else o('repas', [500, 380, 280].map((g, i) => [`${['Midis et encas', 'Midis secs et encas', 'Barres et encas denses'][i]} pour ${pluriel(portes, 'jour')}${ravit}`, g * portes + seul * 350]));
  cat = 'Toilette et santé';
  if (nuits) { o('serviette', [['Serviette de toilette', 350], ['Serviette microfibre', 130], ['Mini serviette microfibre', 40]]); o('toilette', [['Trousse de toilette', 450], ['Toilette en petits formats', 200], ['Brosse à dents, mini savon', 60]]); }
  o('creme', [['Crème solaire et baume à lèvres', 130], ['Crème solaire en petit format et baume à lèvres', 60], ['Crème solaire en mini format', 35]]); o('survie', [['Couverture de survie, sifflet', 75]], F); o('soins', [['Tes médicaments, pansements anti-ampoules', 60]], F); o('ph', [['Pharmacie de groupe, avec tire-tique', 450]], { ...F, pour: 6 });
  if (!neige && (x.lat || 0) > 58 && (!x.mois || (x.mois > 5 && x.mois < 9))) o('moustique', [['Moustiquaire de tête et répulsif', 90]], F);
  cat = 'Utile'; o('frontale', [[neige || couche ? 'Lampe frontale et piles de rechange' : 'Lampe frontale chargée', 110], ['Lampe frontale chargée', 80], ['Lampe frontale mini', 50]], F);
  o('batterie', nuits > 1 ? [['Batterie externe 20 000 mAh', 380], ['Batterie externe 10 000 mAh', 210]] : [['Batterie externe 10 000 mAh', 210], ['Petite batterie externe 5 000 mAh', 110]], F);
  o('papiers', [[`${x.loin || x.pays === 'gb' ? 'Passeport, visa si besoin, assurance avec secours en montagne' : `Pièce d’identité, carte d’assurance maladie${x.pays && !['fr', 'ad'].includes(x.pays) ? ' européenne' : ''}`}, ${x.pays === 'ch' ? 'francs suisses' : 'espèces'}`, 60]], F); if (sousToit) o('resa', [['Confirmation de réservation, carte de club alpin', 10]], F); o('dechets', [['Sac pour rapporter les déchets', 10]], F);
  cat = 'Orientation'; o('gpx', ['Trace GPX et carte hors ligne dans le téléphone'], S); o('ca', [['Carte papier du secteur', 90]], { ...F, pour: 4 }); if (alpi || neige) o('bo', [['Boussole et altimètre', 80]], { ...F, pour: 4 }); if (x.loin) o('ba', [['Balise satellite', 120]], { ...F, pour: 8 });
  if (!alpi && !neige && x.neves) { cat = 'Restes de neige'; o('cramp', [['Crampons légers, si les refuges parlent encore de neige', 380]], F); }
  // Le sac lui-même vient en dernier dans le calcul, mais en premier dans la liste.
  cat = 'Le sac'; const L = trail ? (dehors ? ['25 à 35 L', 600] : nuits ? ['15 à 20 L', 380] : ['8 à 12 L', 250]) : balade && !nuits ? ['15 à 20 L', 550] : couche ? ['45 à 60 L', 1300] : alpi || neige ? ['35 à 40 L', 1150] : nuits ? ['30 à 40 L', 1050] : ['20 à 30 L', 800];
  o('sac', trail ? [[`Sac de trail bien ajusté, ${L[0]}`, L[1]]] : [[`Sac de ${L[0]}`, Math.round(L[1] * 1.35 / 10) * 10], [`Sac léger de ${L[0]}`, L[1]], [`Sac ultra-léger de ${L[0]}`, Math.round(L[1] * .65 / 10) * 10]]); l.unshift(l.pop());
  return l;
}
// La liste prête à afficher. `personnes` : ceux qui se partagent le matériel commun.
export function preparer(activite, x) {
  const p = Math.max(1, x.personnes || 1), base = NIVEAU[activite] ?? 1, l = objets(activite, x).map(o => ({ ...o, n: o.pour ? Math.ceil(p / o.pour) : 1, niv: Math.min(base, o.v.length - 1) }));
  const g = (o, k = o.niv) => (o.v[k]?.[1] || 0) * o.n / (o.pour ? p : 1), somme = f => l.reduce((a, o) => a + f(o), 0), cible = (CIBLES[activite] || CIBLES.rando)[x.nuits ? (x.tente || x.sansGardien ? 2 : 1) : 0] * 1000;
  // Alléger : un objet à la fois, celui qui fait gagner le plus à chacun, jusqu'à tenir la cible.
  for (;;) { if (somme(o => g(o)) <= cible) break; const [m] = l.filter(o => !o.fixe && !o.soi && o.niv < o.v.length - 1).sort((a, b) => (g(b) - g(b, b.niv + 1)) - (g(a) - g(a, a.niv + 1))); if (!m) break; m.niv++; m.allege = true; }
  const garde = l.filter(o => o.v[o.niv][0]).map(o => ({ id: o.id, cat: o.cat, nom: o.v[o.niv][0], g: o.v[o.niv][1], n: o.n, soi: !!o.soi, commun: !!o.pour, allege: !!o.allege })), propre = garde.filter(o => !o.commun).reduce((a, o) => a + o.g, 0), commun = garde.filter(o => o.commun).reduce((a, o) => a + o.g * o.n, 0);
  return { objets: garde, laisse: l.filter(o => !o.v[o.niv][0]).map(o => o.v[0][0]), cible, propre, commun, part: commun / p, poids: propre + commun / p, gain: Math.max(0, somme(o => g(o, 0)) - somme(o => g(o))), personnes: p, regle: REGLES[activite] };
}
// Par catégories, en texte simple : pour la fiche enregistrée et le PDF.
export function sac(activite, x) { const m = new Map(); for (const o of preparer(activite, x).objets) m.set(o.cat, [...(m.get(o.cat) || []), `${o.nom}${o.commun ? ` (${o.n > 1 ? `${o.n} pour le groupe` : 'pour le groupe'})` : ''}`]); return [...m].map(([nom, objets]) => ({ nom, objets })); }
// Ce qui, dans ce séjour, change la liste.
export function raisons(activite, x) {
  const l = []; if (x.nuits) l.push(`${pluriel(x.nuits, 'nuit')} ${x.tente ? (x.refuge ? 'en refuge ou sous tente' : 'sous tente') : 'en refuge'}`); else l.push('Sans nuit dehors'); if (x.max) l.push(`Point haut à ${Math.round(x.max).toLocaleString('fr-FR')} m`);
  l.push({ hiver: 'Hiver', printemps: 'Printemps', automne: 'Automne' }[x.hiver ? 'hiver' : x.demi] || 'Été'); if (x.nuits && x.nuitAlt) l.push(`Environ ${nuitFroide(x)} °C dehors la nuit`); if (x.sansGardien) l.push(`${pluriel(x.sansGardien, 'nuit')} sans gardien`); if (x.neves) l.push('Restes de neige possibles'); if (x.ferrata) l.push('Via ferrata sur le tracé'); else if (x.cables) l.push('Passages câblés'); return l;
}

// ---- Qui prend quoi ----
// Dans la fiche chiffrée de chaque membre, en quelques lettres : « te1ph1 » = une tente et la pharmacie.
export const lirePrises = t => Object.fromEntries([...String(t || '').slice(0, 90).matchAll(/([a-z]{2})([1-9])/g)].map(m => [m[1], +m[2]]));
export const ecrirePrises = o => Object.entries(o).filter(([k, n]) => /^[a-z]{2}$/.test(k) && n > 0).map(([k, n]) => k + Math.min(9, n)).join('').slice(0, 90);
