// Réserver un hébergement : du plus direct au plus indirect. On dit toujours d'où vient le lien.
const plus = (iso, n) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d; };
const LANGUES = {
  fr: { d: 'fr-FR', o: 'Demande de réservation', t: (n, p, j) => `Bonjour,\n\nNous serons ${p} et souhaitons réserver une nuit en demi-pension${j ? ` le ${j}` : ''} à ${n}.\nAvez-vous de la place ? Quel est le tarif, et faut-il un acompte ?\n\nMerci, bonne journée.` },
  it: { d: 'it-IT', o: 'Richiesta di prenotazione', t: (n, p, j) => `Buongiorno,\n\nsiamo in ${p} e vorremmo prenotare una notte in mezza pensione${j ? ` il ${j}` : ''} presso ${n}.\nC'è posto? Qual è il prezzo, e serve una caparra?\n\nGrazie e buona giornata.` },
  de: { d: 'de-DE', o: 'Reservierungsanfrage', t: (n, p, j) => `Guten Tag,\n\nwir sind ${p} Personen und möchten eine Nacht mit Halbpension${j ? ` am ${j}` : ''} reservieren: ${n}.\nHaben Sie Platz? Wie hoch ist der Preis, und ist eine Anzahlung nötig?\n\nVielen Dank und freundliche Grüsse.` },
  en: { d: 'en-GB', o: 'Booking request', t: (n, p, j) => `Hello,\n\nWe are ${p} people and would like to book one night with half board${j ? ` on ${j}` : ''} at ${n}.\nDo you have space? What is the price, and do you need a deposit?\n\nThank you.` },
};
const langue = pays => LANGUES[{ fr: 'fr', it: 'it', at: 'de', de: 'de', li: 'de' }[pays] || 'en'];
// Sous tente : on demande l'accord et la place, pas un lit.
const DEMANDE = {
  'fr-FR': ['Planter une tente', (n, p, j) => `Bonjour,\n\nNous serons ${p} et aimerions planter une petite tente près de ${n}${j ? ` le ${j}` : ''}, pour une nuit.\nEst-ce autorisé ? À quel endroit, à quelles heures, et faut-il réserver ou payer ?\nPouvons-nous prendre de l’eau et un repas chez vous ?\n\nMerci, bonne journée.`],
  'it-IT': ['Tenda per una notte', (n, p, j) => `Buongiorno,\n\nsiamo in ${p} e vorremmo montare una piccola tenda vicino a ${n}${j ? ` il ${j}` : ''}, per una notte.\nÈ permesso? In quale punto, a che ora, e bisogna prenotare o pagare?\n\nGrazie e buona giornata.`],
  'de-DE': ['Zelt für eine Nacht', (n, p, j) => `Guten Tag,\n\nwir sind ${p} Personen und möchten${j ? ` am ${j}` : ''} für eine Nacht ein kleines Zelt bei ${n} aufstellen.\nIst das erlaubt? Wo, zu welchen Zeiten, und muss man reservieren oder bezahlen?\n\nVielen Dank und freundliche Grüsse.`],
  'en-GB': ['Pitching a tent for one night', (n, p, j) => `Hello,\n\nWe are ${p} people and would like to pitch a small tent near ${n}${j ? ` on ${j}` : ''}, for one night.\nIs it allowed? Where, at what time, and do we need to book or pay?\n\nThank you.`],
};
function tente(p, g, personnes, j) {
  const l = [], nom = p.nom.replace(/ \(tente\)$/, ''), [objet, texte] = DEMANDE[g.d];
  if (p.tel) l.push({ texte: `Appeler le ${p.tel}`, url: `tel:${p.tel.split(/[;,/]/)[0].replace(/[^\d+]/g, '')}`, note: 'Demande si tu peux planter la tente, et où.' });
  if (p.mail) l.push({ texte: 'Demander par mail', url: `mailto:${p.mail.split(/[;,]/)[0].trim()}?subject=${encodeURIComponent(`${objet}, ${nom}${j ? `, ${j}` : ''}`)}&body=${encodeURIComponent(texte(nom, personnes, j))}` });
  if (p.regle?.source) l.push({ texte: 'Lire la règle', url: p.regle.source }); if (p.site) l.push({ texte: 'Site du refuge', url: p.site }); if (p.fiche) l.push({ texte: 'refuges.info', url: p.fiche }); return l;
}
export function reserver(p, { date, nuit = 0, personnes = 2, pays } = {}) {
  const l = [], g = langue(pays), j = date ? plus(date, nuit).toLocaleDateString(g.d, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : null;
  if (p.type === 'bivouac') return tente(p, g, personnes, j);
  if (p.type === 'cabane') return p.fiche ? [{ texte: 'Voir sur refuges.info', url: p.fiche }] : [];
  if (p.reserver) l.push({ texte: 'Réserver en ligne', url: p.reserver, note: 'Lien de réservation indiqué sur OpenStreetMap.' });
  if (p.site && p.site !== p.reserver) l.push({ texte: l.length ? 'Site du refuge' : 'Réserver sur le site', url: p.site, note: 'Site officiel indiqué sur la carte.' });
  if (p.tel) l.push({ texte: `Appeler le ${p.tel}`, url: `tel:${p.tel.split(/[;,/]/)[0].replace(/[^\d+]/g, '')}` });
  if (p.mail) l.push({ texte: 'Écrire un mail tout prêt', url: `mailto:${p.mail.split(/[;,]/)[0].trim()}?subject=${encodeURIComponent(`${g.o}, ${p.nom}${j ? `, ${j}` : ''}`)}&body=${encodeURIComponent(g.t(p.nom, personnes, j))}` });
  if (p.fiche) l.push({ texte: 'refuges.info', url: p.fiche });
  if (!p.reserver && !p.site) l.push({ texte: 'Chercher la réservation', url: `https://www.google.com/search?q=${encodeURIComponent(`${p.nom} réservation ${p.type === 'camping' ? 'camping' : 'refuge'}`)}`, note: "Aucun site officiel n'est indiqué sur la carte." });
  return l;
}
