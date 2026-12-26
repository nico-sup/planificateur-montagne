// Fiche de base, sans IA. L'IA complète ensuite ces mêmes champs.
export function ficheBase(t, c) {
  const nuits = t.etapes.length - 1, tente = c.mode !== 'refuge', refuge = c.mode !== 'tente';
  const ferrata = t.etapes.some(e => e.alertes.some(a => a.code === 'ferrata')), cables = t.etapes.some(e => e.alertes.some(a => a.code === 'cables'));
  const haut = t.bilan.max > 2500, cat = (nom, objets) => ({ nom, objets });
  return {
    resume: `${t.etapes.length} jour${t.etapes.length > 1 ? 's' : ''} ${t.bilan.estBoucle ? 'en boucle' : 'en traversée'}, entre ${t.bilan.min} et ${t.bilan.max} m.`,
    etapes: t.etapes.map(e => ({ terrain: decrireTerrain(e), pause: '', repli: "À préparer sur la carte : repère les descentes vers la vallée avant de partir." })),
    materiel: [
      cat('Sur soi', ['Chaussures de montagne déjà portées', 'Bâtons', 'Veste imperméable', haut ? 'Doudoune, gants et bonnet' : 'Couche chaude', 'Lunettes, crème solaire, casquette']),
      cat('Dans le sac', ['Eau : 2 L par personne', 'Encas et repas de midi', 'Lampe frontale', 'Pharmacie, couverture de survie, sifflet', 'Batterie externe', "Pièce d'identité, carte d'assurance maladie", 'Espèces']),
      ...(refuge ? [cat('Refuge', ['Drap de sac', "Bouchons d'oreilles", 'Vêtements de rechange légers'])] : []),
      ...(tente ? [cat('Tente', ['Tente légère', `Sac de couchage (confort ${haut ? '-5' : '0'} °C)`, 'Matelas isolant', 'Réchaud, gaz, popote', "Filtre à eau", 'Sacs pour rapporter les déchets'])] : []),
      ...(ferrata || cables ? [cat('Passages équipés', [...(ferrata ? ['Baudrier et longe de via ferrata'] : []), 'Casque', 'Gants'])] : []),
      cat('Orientation', ['Trace GPX dans le téléphone et la montre', 'Carte téléchargée hors ligne', 'Carte papier']),
    ],
    budget: [
      ...(nuits ? [{ poste: c.mode === 'tente' ? `${nuits} nuit${nuits > 1 ? 's' : ''} en camping` : `${nuits} nuit${nuits > 1 ? 's' : ''} en demi-pension`, montant: nuits * (c.mode === 'tente' ? 15 : 65), base: c.mode === 'tente' ? '15 € par nuit, moyenne supposée' : '65 € par nuit, moyenne supposée', estime: true, url: null }] : []),
      { poste: c.mode === 'tente' ? 'Repas' : 'Midis et encas', montant: t.etapes.length * (c.mode === 'tente' ? 20 : 14), base: 'Estimation', estime: true, url: null },
      { poste: 'Transport aller-retour', montant: 70, base: 'Valeur de départ, à remplacer par ton trajet', estime: true, url: null },
      ...(!t.bilan.estBoucle ? [{ poste: 'Retour au point de départ', montant: 30, base: 'Bus, taxi ou navette, à vérifier', estime: true, url: null }] : []),
      { poste: 'Imprévus', montant: 40, base: 'Marge', estime: true, url: null },
    ],
    risques: ["Orage : passer les cols le matin et renoncer si le temps se dégrade.", ...(haut ? ["Neige tardive possible au-dessus de 2 500 m : demander aux refuges."] : []), 'Urgences : 112.'],
    verifier: ["Ouverture et places des hébergements", 'État des sentiers et fermetures', 'Parking autorisé pour plusieurs nuits', ...(tente ? ['Règles de bivouac du parc et de la commune'] : []), ...(!t.bilan.estBoucle ? ["Transport entre l'arrivée et le départ"] : [])],
    sources: [], parIA: false,
  };
}
const dominant = o => Object.entries(o).sort((a, b) => b[1] - a[1]).filter(([, m]) => m > 0);
export function decrireTerrain(e) {
  const sols = dominant(e.terrain.sol), total = sols.reduce((a, [, m]) => a + m, 0);
  if (!total) return 'Nature du sol non renseignée.';
  const d = dominant(e.terrain.difficulte).filter(([k]) => k !== 'non renseigné').map(([k]) => k).sort().at(-1);
  const phrase = `${sols.filter(([, m]) => m / total > .05).map(([k, m]) => `${k} ${Math.round(m / total * 100)} %`).join(', ')}. ${d ? `Difficulté maximale renseignée : ${d}.` : 'Difficulté non renseignée.'}`;
  return phrase[0].toUpperCase() + phrase.slice(1);
}
export const total = f => Math.round(f.budget.reduce((a, l) => a + (Number(l.montant) || 0), 0));
