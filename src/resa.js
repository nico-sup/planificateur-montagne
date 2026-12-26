// Réserver un hébergement : du plus direct au plus indirect. On dit toujours d'où vient le lien.
const plus = (iso, n) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d; };
const LANGUES = {
  fr: { d: 'fr-FR', o: 'Demande de réservation', t: (n, p, j) => `Bonjour,\n\nNous serons ${p} et souhaitons réserver une nuit en demi-pension${j ? ` le ${j}` : ''} à ${n}.\nAvez-vous de la place ? Quel est le tarif, et faut-il un acompte ?\n\nMerci, bonne journée.` },
  it: { d: 'it-IT', o: 'Richiesta di prenotazione', t: (n, p, j) => `Buongiorno,\n\nsiamo in ${p} e vorremmo prenotare una notte in mezza pensione${j ? ` il ${j}` : ''} presso ${n}.\nC'è posto? Qual è il prezzo, e serve una caparra?\n\nGrazie e buona giornata.` },
  de: { d: 'de-DE', o: 'Reservierungsanfrage', t: (n, p, j) => `Guten Tag,\n\nwir sind ${p} Personen und möchten eine Nacht mit Halbpension${j ? ` am ${j}` : ''} reservieren: ${n}.\nHaben Sie Platz? Wie hoch ist der Preis, und ist eine Anzahlung nötig?\n\nVielen Dank und freundliche Grüsse.` },
  en: { d: 'en-GB', o: 'Booking request', t: (n, p, j) => `Hello,\n\nWe are ${p} people and would like to book one night with half board${j ? ` on ${j}` : ''} at ${n}.\nDo you have space? What is the price, and do you need a deposit?\n\nThank you.` },
};
const langue = pays => LANGUES[{ fr: 'fr', it: 'it', at: 'de', de: 'de', li: 'de' }[pays] || 'en'];
export function reserver(p, { date, nuit = 0, personnes = 2, pays } = {}) {
  const l = [], g = langue(pays), j = date ? plus(date, nuit).toLocaleDateString(g.d, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : null;
  if (p.type === 'cabane') return p.fiche ? [{ texte: 'Voir sur refuges.info', url: p.fiche, note: 'Cabane non gardée : pas de réservation en général.' }] : [];
  if (p.reserver) l.push({ texte: 'Réserver en ligne', url: p.reserver, note: 'Lien de réservation indiqué sur OpenStreetMap.' });
  if (p.site && p.site !== p.reserver) l.push({ texte: l.length ? 'Site du refuge' : 'Réserver sur le site', url: p.site, note: 'Site officiel indiqué sur la carte.' });
  if (p.tel) l.push({ texte: `Appeler le ${p.tel}`, url: `tel:${p.tel.split(/[;,/]/)[0].replace(/[^\d+]/g, '')}` });
  if (p.mail) l.push({ texte: 'Écrire un mail tout prêt', url: `mailto:${p.mail.split(/[;,]/)[0].trim()}?subject=${encodeURIComponent(`${g.o}, ${p.nom}${j ? `, ${j}` : ''}`)}&body=${encodeURIComponent(g.t(p.nom, personnes, j))}` });
  if (p.fiche) l.push({ texte: 'refuges.info', url: p.fiche });
  if (!p.reserver && !p.site) l.push({ texte: 'Chercher la réservation', url: `https://www.google.com/search?q=${encodeURIComponent(`${p.nom} réservation ${p.type === 'camping' ? 'camping' : 'refuge'}`)}`, note: "Aucun site officiel n'est indiqué sur la carte." });
  return l;
}
