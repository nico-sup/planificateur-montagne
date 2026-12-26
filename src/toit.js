// Est-ce un vrai toit, et pour ce groupe ? Règle unique pour les nuits, les plans B et les abris.
// Une cabane sans réservation, en ruine, sans mur ou trop petite ne doit jamais être le seul endroit où dormir.
const RUINE = /(?<!\p{L})(ruin(e|es|é|ée|és|ées|s|ed|a|ata|ato|ate|ati)?|ruder[ei]|dirut[aoei]|dirocc?at[aoei]|effondrée?s?|détruite?s?|écroulée?s?|derruid[ao]|verfallen)(?!\p{L})/iu;
const oui = v => v === 'yes';
// Ce que les étiquettes d'OpenStreetMap disent de l'état du bâtiment. Rien de spécial : aucun champ ajouté.
export const etatOsm = t => ({
  ...(oui(t.ruins) || oui(t.abandoned) || oui(t.disused) || /^ruins?$/.test(t.building || t.historic || '') ? { ruine: true } : {}),
  ...(/^(private|no)$/.test(t.access || '') || oui(t.locked) ? { prive: true } : {}), ...(t.shelter_type === 'lean_to' ? { mur: true } : {}),
});
export function etatRi(p) {
  const id = p.etat?.id, i = p.info_comp || {}, dit = typeof p.etat?.valeur === 'string' && p.etat.valeur, n = p.places?.valeur;
  return { etat: dit || { fermeture: 'Fermé', detruit: 'Détruit' }[id] || '', ...(i.manque_un_mur?.valeur === 'Oui' ? { mur: true } : {}), ...(id === 'cle_a_recuperer' ? { cle: true } : {}),
    // « 0 place pour dormir » veut dire quelque chose pour une cabane. Pour un refuge gardé, c'est une fiche incomplète.
    places: p.type?.id === 7 && n !== '' && n != null && Number(n) === 0 ? 0 : Number(n) || null };
}
export const estOuvert = l => !/ferm|détruit|ruine/i.test(l.etat || '') && !l.prive;
export const enRuine = l => !!l.ruine || RUINE.test(l.nom || '');
// Quatre murs, un toit, une porte ouverte : de quoi attendre la fin d'un orage.
export const abrite = l => estOuvert(l) && !enRuine(l) && !l.mur;
// De quoi y dormir à `n`. Capacité inconnue : possible, mais signalé.
export const couchage = (l, n = 1) => abrite(l) && (l.places == null || l.places >= n);
// Deux sources pour le même toit : la plus prudente gagne.
export function fusionToit(m, r) {
  m.places = m.type === 'cabane' && m.places != null && r.places != null ? Math.min(m.places, r.places) : m.places ?? r.places;
  m.etat = r.etat; if (r.mur) m.mur = true; if (r.cle) m.cle = true;
}
export const places = (l, n = 1) => (l.places == null ? '' : l.places === 0 ? 'aucune place prévue pour dormir' : `${l.places} place${l.places > 1 ? 's' : ''}${l.places < n ? `, vous êtes ${n}` : ''}`);
// Ce qu'il faut savoir avant de compter sur cette nuit.
export function avisNuit(l, n = 1, an = new Date().getFullYear()) {
  const a = [], libre = l.type === 'cabane' || l.confort?.garde === false; if (l.type === 'camping') return a;
  if (l.cle) a.push('Clé à récupérer avant de monter : regarde la fiche du refuge.');
  if (libre) a.push(`${l.places ? `Sans gardien ni réservation : ses ${l.places} place${l.places > 1 ? 's' : ''} peu${l.places > 1 ? 'vent' : 't'} être prise${l.places > 1 ? 's' : ''}.` : 'Sans gardien, et capacité inconnue.'} Prends de quoi dormir dehors.`);
  if (libre && l.confort?.maj && an - l.confort.maj >= 5) a.push(`Dernières nouvelles en ${l.confort.maj} : vérifie son état avant de partir.`);
  return a;
}
