// Ce qu'on met dans le sac, selon l'activité. Une seule source pour la fiche, le PDF et les tests.
export const ACTIVITES = {
  rando: { nom: 'Rando', long: 'Randonnée', saison: 'ete' }, balade: { nom: 'Balade', long: 'Balade', saison: 'ete' }, trail: { nom: 'Rando course', long: 'Rando course', saison: 'ete' },
  ferrata: { nom: 'Via ferrata', long: 'Rando et via ferrata', saison: 'ete' }, alpi: { nom: 'Alpinisme', long: 'Alpinisme', saison: 'ete' },
  raquettes: { nom: 'Raquettes', long: 'Raquettes', saison: 'hiver' }, skirando: { nom: 'Ski de rando', long: 'Ski de randonnée', saison: 'hiver' },
};
export const activiteDe = c => (ACTIVITES[c.activite] && ACTIVITES[c.activite].saison === (c.saison === 'hiver' ? 'hiver' : 'ete') ? c.activite : c.saison === 'hiver' ? 'raquettes' : 'rando');
// Ce que chaque activité accepte sur le chemin. Tout le reste garde les réglages de la rando.
const RANDO = { sac: 3, eviterCables: true, eviterFerrata: true, eviterGlacier: true };
export const REGLAGES = { rando: RANDO, trail: RANDO, balade: { ...RANDO, sac: 2 }, raquettes: { ...RANDO, sac: 2 }, skirando: { ...RANDO, sac: 2 }, ferrata: { ...RANDO, eviterCables: false, eviterFerrata: false }, alpi: { sac: 5, eviterCables: false, eviterFerrata: true, eviterGlacier: false } };
// Ce que l'app sait et ne sait pas faire pour chaque activité. Dit partout où l'activité compte.
export const LIMITES = {
  ferrata: 'Une via ferrata n’entre dans le tracé que si elle est reliée aux sentiers et cotée facile. Vérifie qu’elle est ouverte.',
  alpi: 'Le tracé reste sur les sentiers connus de la carte. Il ne valide ni une course, ni l’état d’un glacier : prépare-la avec un topo, et avec un guide si tu n’es pas autonome.',
  skirando: 'Le tracé évite les pentes de 30° et plus, comme en raquettes. Ce n’est pas un topo de descente, et il ne tient pas compte du bulletin d’avalanche du jour.',
};
export function sac(activite, x) {
  const l = [], cat = (nom, ...o) => { const q = o.flat().filter(Boolean); if (q.length) l.push({ nom, objets: q }); }, neige = activite === 'raquettes' || activite === 'skirando', leger = activite === 'trail', court = activite === 'balade';
  if (neige || x.hiver) cat('Neige et avalanche', 'DVA, porté et testé chaque matin', 'Pelle et sonde', "Une personne formée au secours en avalanche dans le groupe", activite === 'skirando' ? ['Skis, bâtons et fixations de randonnée', 'Peaux et couteaux, colle vérifiée', 'Chaussures de ski de rando', 'Casque', 'Kit de réparation : vis, fil de fer, colliers, multi-outil'] : ['Raquettes avec cales de montée', 'Bâtons à grandes rondelles', 'Crampons légers']);
  if (activite === 'alpi') cat('Alpinisme', 'Casque', 'Baudrier, 3 mousquetons à vis, descendeur, longe', 'Corde adaptée à la course', 'Crampons réglés sur tes chaussures, avec antibottes', 'Piolet', 'Matériel de secours en crevasse : broche, anneaux, poulie ou bloqueur', 'Lunettes de catégorie 4', 'Topo de la course et conditions récentes');
  if (activite === 'ferrata' || (x.ferrata && activite !== 'alpi')) cat('Via ferrata', 'Baudrier', 'Longe de via ferrata avec absorbeur, aux normes', 'Casque', 'Gants', 'Longe courte pour se reposer');
  else if (x.cables && activite !== 'alpi') cat('Passages équipés', 'Casque', 'Gants', 'Longe pour les moins à l’aise');
  cat('Sur soi', activite === 'skirando' ? null : activite === 'alpi' ? 'Chaussures d’alpinisme cramponnables' : leger ? 'Chaussures de trail à semelle accrocheuse' : court ? 'Chaussures de marche confortables' : 'Chaussures de montagne déjà portées', !neige && 'Bâtons', 'Veste imperméable à capuche', leger && 'Couche chaude légère, même en été', !leger && (x.haut || x.hiver || neige) && 'Doudoune, gants et bonnet', !leger && !(x.haut || x.hiver || neige) && 'Couche chaude', leger && x.haut && 'Gants et bonnet légers', 'Lunettes, crème solaire, casquette', (neige || activite === 'alpi') && 'Masque et gants de rechange');
  cat('Dans le sac', leger ? 'Sac de 12 à 20 L bien ajusté, 5 kg maximum' : court ? 'Sac de 15 à 20 L' : x.tente ? 'Sac de 45 à 60 L' : 'Sac de 30 à 40 L', leger ? 'Flasques : 1,5 L par personne, et pastilles pour traiter l’eau' : court ? 'Eau : 1,5 L par personne' : 'Eau : 2 L par personne', neige && 'Thermos', court ? 'Pique-nique' : 'Encas et repas de midi', 'Lampe frontale', 'Pharmacie, couverture de survie, sifflet', 'Batterie externe', x.loin ? 'Passeport, visa si besoin, assurance avec secours en montagne' : "Pièce d'identité, carte d'assurance maladie", 'Espèces');
  if (x.refuge && x.nuits) cat('Refuge', 'Drap de sac', "Bouchons d'oreilles", leger ? 'Une seule tenue de rechange, légère' : 'Vêtements de rechange légers', 'Carte de club alpin si tu en as une', 'Confirmation de réservation');
  if (x.tente && x.nuits) cat('Tente', 'Tente légère', `Sac de couchage (confort ${x.hiver ? '-15' : x.haut ? '-5' : '0'} °C)`, 'Matelas isolant', 'Réchaud, gaz, popote', 'Filtre à eau', 'Sacs pour rapporter les déchets');
  cat('Orientation', 'Trace GPX dans le téléphone et la montre', 'Carte téléchargée hors ligne', 'Carte papier', (activite === 'alpi' || neige) && 'Boussole et altimètre');
  return l;
}
