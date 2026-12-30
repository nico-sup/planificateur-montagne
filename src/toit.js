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
// Ce que les randonneurs ont écrit sur une fermeture ou un usage réservé : cité tel quel, avec l'année. On ne devine rien à leur place.
const FERME = /(?<!\p{L})(ferm(é|ée|és|ées|eture)|cadenas\p{L}*|verrouill\p{L}*|réservée?s? (au|aux|pour le|pour les|à un) (berger|éleveur|alpagiste)s?|(détruite?|démolie?) par|en travaux|occupée? par (le|les|un) bergers?|n.est plus (gardé|gardienné)e?|aucun (accueil|hébergement)|n.existe plus|reconstruction (prévue|en cours))(?!\p{L})/iu;
// Écrit noir sur blanc : personne n'accueille plus, ou il n'y a plus de bâtiment. Ce refuge n'est alors jamais proposé.
const PLUS = /(?<!\p{L})(aucun (accueil|hébergement)|n.est plus (gardé|gardienné)e? jusqu.à nouvel ordre)(?!\p{L})/iu, DISPARU = /(?<!\p{L})(est (détruite?|démolie?) et n.existe plus|(refuge|gîte|cabane|chalet) n.existe plus)(?!\p{L})/iu;
const HORS = /(portes?|fenêtres?|volets?|cheminée|poêle|robinet|eau|fontaine|source|captage|route|piste|parking|télé\p{L}+|local ski|camping|cuisine|échelles?)[^,;:]{0,40}ferm|ferm(é|ée|és|ées|eture|er)[^,;:]{0,25}(portes?|échelles?|route|piste|parking)|bien (re)?fermer|sans cadenas|(non|pas|plus) (verrouill|cadenass|ferm|occup|réserv)|remplace|extension|modération|ancien(ne)? (refuge|bâtiment|cabane)|chalets? des? /iu;
const DOUTE = /trouvée? fermée?|fermée? à clé|cadenas|verrouill|réservée?s? (au|aux|pour)|occupée? par|toujours fermée?|toute l.année|jusqu.à nouvel ordre|indiquée? comme fermée?|suite à|statut|(détruite?|démolie?) par|en travaux/iu;
export function signalement(p) {
  const texte = [p.remarque?.valeur, p.proprio?.valeur, p.acces?.valeur].filter(x => typeof x === 'string').join('\n').replace(/\[[^\]]{1,40}\]/g, '').replace(/\*/g, '').replace(/https?:\/\/\S+/g, '');
  const l = texte.split(/(?<=[.!?])\s+|\n+/).map(x => x.trim()).filter(x => FERME.test(x) && !HORS.test(x)); if (!l.length) return {};
  const x = l.sort((a, b) => DOUTE.test(b) - DOUTE.test(a))[0], an = +String(p.date?.derniere_modif || '').slice(0, 4);
  return { signale: x.length > 190 ? `${x.slice(0, 187).replace(/\s+\S*$/, '')}…` : x, ...(an > 2000 ? { signaleAn: an } : {}), ...(DOUTE.test(x) ? { doute: true } : {}), ...(l.some(y => DISPARU.test(y)) ? { etat: 'Détruit' } : l.some(y => PLUS.test(y)) ? { etat: 'Fermé' } : {}) };
}
// « Jun 15-Sep 20 » d'OpenStreetMap : ouvert ce jour-là ? null quand l'écriture n'est pas claire.
const MOIS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
export function ouvertLe(heures, date) {
  const s = String(heures || '').replace(/"[^"]*"/g, '').trim(); if (!s) return null; if (/^(closed|off)$/i.test(s)) return false; if (/^24\/7$/.test(s)) return true; if (!date || /easter|week|\bwk\b/i.test(s)) return null;
  const [an, m, j] = date.split('-').map(Number), jour = m * 100 + j; let connu = false, ouvert = false;
  for (const regle of s.split(';')) for (const x of regle.matchAll(/(?:(\d{4})\s+)?\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\s?(\d{1,2})?(?!\d|:\d)\s*-\s*(?:(\d{4})\s+)?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\s?(\d{1,2})?(?!\d|:\d)/gi)) {
    const a = MOIS[x[2].toLowerCase()] * 100 + (+x[3] || 1), b = MOIS[x[5].toLowerCase()] * 100 + (+x[6] || 31), off = /\b(off|closed)\b/i.test(regle);
    if (off) { const dedans = x[1] && x[4] ? an * 1e4 + jour >= x[1] * 1e4 + a && an * 1e4 + jour <= x[4] * 1e4 + b : a <= b ? jour >= a && jour <= b : jour >= a || jour <= b; if (dedans) return false; continue; }
    connu = true; if (a <= b ? jour >= a && jour <= b : jour >= a || jour <= b) ouvert = true;
  }
  return connu ? ouvert : null;
}
export const estOuvert = l => !/ferm|détruit|ruine/i.test(l.etat || '') && !l.prive && !/^\s*(closed|off)\s*$/i.test(l.ouverture || '');
export const enRuine = l => !!l.ruine || RUINE.test(l.nom || '');
// Quatre murs, un toit, une porte ouverte : de quoi attendre la fin d'un orage.
export const abrite = l => estOuvert(l) && !enRuine(l) && !l.mur;
// De quoi y dormir à `n`. Capacité inconnue : possible, mais signalé.
export const couchage = (l, n = 1) => abrite(l) && (l.places == null || l.places >= n);
// Deux sources pour le même toit : la plus prudente gagne.
export function fusionToit(m, r) {
  m.places = m.type === 'cabane' && m.places != null && r.places != null ? Math.min(m.places, r.places) : m.places ?? r.places;
  m.etat = r.etat; if (r.signale) Object.assign(m, { signale: r.signale, signaleAn: r.signaleAn, doute: r.doute }); if (r.mur) m.mur = true; if (r.cle) m.cle = true;
}
export const places = (l, n = 1) => (l.places == null ? '' : l.places === 0 ? 'aucune place prévue pour dormir' : `${l.places} place${l.places > 1 ? 's' : ''}${l.places < n ? `, vous êtes ${n}` : ''}`);
// Fermé ce jour-là d'après ses dates publiées. Sans date connue : on ne dit rien.
export const fermeLe = (l, date) => !!l && !!date && ouvertLe(l.ouverture, date) === false;
// Ce qu'il faut savoir avant de compter sur cette nuit.
// `date` : la nuit prévue, si elle est connue.
export function avisNuit(l, n = 1, an = new Date().getFullYear(), date = '') {
  const a = [], libre = l.type === 'cabane' || l.confort?.garde === false; if (l.type === 'camping') return ['Emplacement de camping sur la carte. Vérifie ses dates et réserve en été.']; if (l.type === 'bivouac') return [l.regle?.texte || 'Règle de la tente non connue ici : demande avant de partir.', 'Ne compte pas sur un lit : prends de quoi dormir, cuisiner et boire.'];
  if (ouvertLe(l.ouverture, date) === false) a.push(`Fermé à cette date d’après OpenStreetMap (${l.ouverture.slice(0, 60)})${l.hiver ? ' : il peut rester un local ouvert, sans gardien' : ''}. Appelle avant d’y compter.`);
  if (l.signale) a.push(`Signalé sur refuges.info${l.signaleAn ? `, fiche de ${l.signaleAn}` : ''} : « ${l.signale} »`);
  if (l.cle) a.push('Clé à récupérer avant de monter : regarde la fiche du refuge.');
  if (libre) a.push(`${l.places ? `Sans gardien ni réservation : ses ${l.places} place${l.places > 1 ? 's' : ''} peu${l.places > 1 ? 'vent' : 't'} être prise${l.places > 1 ? 's' : ''}.` : 'Sans gardien, et capacité inconnue.'} Prends de quoi dormir dehors.`);
  if (libre && l.confort?.maj && an - l.confort.maj >= 5) a.push(`Dernières nouvelles en ${l.confort.maj} : vérifie son état avant de partir.`);
  return a;
}
// Ce qui accompagne le nom d'un repli : « non gardé, 2 places, vous êtes 6 ».
export const precision = p => { const l = [p.garde === false && 'non gardé', p.petit, p.complet && 'signalé complet par toi', p.ferme ? 'fermé à cette date' : p.doute && 'peut être fermé'].filter(Boolean); return l.length ? ` (${l.join(', ')})` : ''; };
