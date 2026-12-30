// Prêt de matériel entre utilisateurs : ce qui se prête, sous quel nom, et à peu près où. Calculs seulement, rien ne part d'ici.
// Rien de ce qui est public n'est écrit à la main : ni nom, ni texte, ni adresse. Une annonce ne peut donc contenir ni insulte, ni numéro, ni nom de famille.

// ---- Ce qui se prête ----
// `sac` : les repères du sac (sac.js) auxquels l'objet répond. `secu` : la vie en dépend et l'usure ne se voit pas. Pas prêtable, et firestore.rules le refuse aussi.
export const PRETABLES = [
  { id: 'tente', nom: 'Tente', sac: ['te'] }, { id: 'duvet', nom: 'Sac de couchage', sac: ['duvet'] }, { id: 'matelas', nom: 'Matelas', sac: ['matelas'] },
  { id: 'rechaud', nom: 'Réchaud', sac: ['re'] }, { id: 'popote', nom: 'Popote', sac: ['po'] }, { id: 'filtre', nom: 'Filtre à eau', sac: ['fi'] },
  { id: 'sac', nom: 'Sac à dos', sac: ['sac'] }, { id: 'batons', nom: 'Bâtons', sac: ['batons'] }, { id: 'chaussures', nom: 'Chaussures', sac: ['chaus'] },
  { id: 'raquettes', nom: 'Raquettes', sac: ['raq'] }, { id: 'frontale', nom: 'Lampe frontale', sac: ['frontale'] }, { id: 'batterie', nom: 'Batterie externe', sac: ['batterie'] },
  { id: 'carte', nom: 'Carte papier', sac: ['ca'] },
  { id: 'casque', nom: 'Casque', sac: ['casque'], secu: true }, { id: 'baudrier', nom: 'Baudrier', sac: ['baud'], secu: true }, { id: 'longe', nom: 'Longe', sac: ['longe', 'longec'], secu: true },
  { id: 'corde', nom: 'Corde', sac: ['co'], secu: true }, { id: 'crampons', nom: 'Crampons', sac: ['cramp'], secu: true }, { id: 'piolet', nom: 'Piolet', sac: ['piolet'], secu: true },
  { id: 'dva', nom: 'DVA', sac: ['dva'], secu: true }, { id: 'pelle', nom: 'Pelle et sonde', sac: ['pelle'], secu: true },
];
const parId = new Map(PRETABLES.map(o => [o.id, o]));
export const seprete = id => !!parId.get(id) && !parId.get(id).secu;
export const objetsPropres = l => [...new Set(Array.isArray(l) ? l : [])].filter(seprete);
// Ce qui manque au sac et qu'on peut chercher. `sac` : les objets de sac.js ; `ai` : ce que j'ai déjà, en objets prêtables.
export const aChercher = (sac, ai = []) => PRETABLES.filter(o => !o.secu && !ai.includes(o.id) && sac.some(x => o.sac.includes(x.id))).map(o => o.id);
// Mon matériel (profil) vu d'ici : seulement ce que j'ai choisi de prêter. Le nom, la marque et le poids écrits à la main restent sur le téléphone.
export const aPreter = materiel => objetsPropres(materiel.filter(o => o.pret).map(o => PRETABLES.find(x => x.sac.includes(o.type))?.id));

// ---- Le nom de prêt ----
// Un nombre, jamais un texte : l'app en fait un nom, dans la langue de chacun. Il ne dit rien du prénom ni du compte.
const BETES = ['Marmotte', 'Hermine', 'Chouette', 'Mésange', 'Belette', 'Loutre', 'Bergeronnette', 'Martre', 'Perdrix', 'Buse', 'Coccinelle', 'Truite'], TONS = ['des lacs', 'des crêtes', 'du matin', 'des mélèzes', 'du vallon', 'des névés', 'du col', 'des alpages', 'de granit', 'du torrent'];
const BETES_EN = ['Marmot', 'Stoat', 'Owl', 'Bluetit', 'Weasel', 'Otter', 'Wagtail', 'Marten', 'Partridge', 'Buzzard', 'Ladybird', 'Trout'], TONS_EN = ['Lake', 'Ridge', 'Morning', 'Larch', 'Valley', 'Snow', 'Pass', 'Meadow', 'Granite', 'Torrent'];
export const NOMS = BETES.length * TONS.length * 90;
export const nomDePret = n => { if (!Number.isInteger(n) || n < 0 || n >= NOMS) return 'Quelqu’un'; const r = Math.floor(n / 90); if (globalThis.__anglais) return `${TONS_EN[r % TONS.length]} ${BETES_EN[Math.floor(r / TONS.length)]} ${10 + n % 90}`; return `${BETES[Math.floor(r / TONS.length)]} ${TONS[r % TONS.length]} ${10 + n % 90}`; };
const hasard = n => { const b = new Uint32Array(1); crypto.getRandomValues(b); return b[0] % n; };
export const nouveauNom = () => hasard(NOMS);
// L'identité de prêt : tirée au hasard, sans lien visible avec le compte.
const LETTRES = 'abcdefghijklmnopqrstuvwxyz234567';
export const nouveauCarnet = () => [...crypto.getRandomValues(new Uint8Array(20))].map(o => LETTRES[o & 31]).join('');
export const estCarnet = c => /^[a-z2-7]{20}$/.test(c || '');
// Une seule conversation par paire de personnes, quel que soit celui qui commence.
export const filDe = (a, b) => (a < b ? `${a}_${b}` : `${b}_${a}`);

// ---- À peu près où ----
// Le téléphone ne garde que le carreau de la carte, d'environ 11 km de côté. L'adresse n'est jamais demandée ; la commune sert à trouver le carreau et n'est pas publiée.
const DLAT = .1, DLON = .15;
export const carreau = ([lon, lat]) => `${Math.floor(lat / DLAT + 1e-9)}_${Math.floor(lon / DLON + 1e-9)}`;
const lire = z => String(z).split('_').map(Number);
// Le carreau et ses voisins, deux rangs autour : 25, sous la limite de 30 d'une recherche.
export function voisins(z) { const [i, j] = lire(z), l = []; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) l.push(`${i + a}_${j + b}`); return l; }
export function eloignement(z, y) { const [i, j] = lire(z), [k, l] = lire(y), dy = (i - k) * DLAT * 111, dx = (j - l) * DLON * 111 * Math.cos((i + .5) * DLAT * Math.PI / 180); return Math.round(Math.hypot(dx, dy) / 10) * 10; }
export const direEloignement = km => (km ? `Environ ${km} km` : 'Près de chez toi');
// Les annonces utiles d'abord : le plus d'objets cherchés, puis les plus proches.
export const classer = (l, zone, cherche, maintenant = Date.now()) => l.filter(x => x.fin > maintenant).map(x => ({ ...x, km: eloignement(zone, x.zone), utiles: x.objets.filter(o => cherche.includes(o)) })).filter(x => !cherche.length || x.utiles.length).sort((a, b) => b.utiles.length - a.utiles.length || a.km - b.km);
// La fin d'une annonce est arrondie au mois : elle ne dit pas quand la personne s'est servie de l'app.
export const finAnnonce = (d = new Date()) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 6, 1));

// ---- Avant d'envoyer, avant d'afficher ----
// Le serveur ne peut rien lire : c'est donc le téléphone qui surveille. Liste courte, à compléter avec les signalements.
export const TEXTE_MAX = 500, simple = t => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, ' ');
const GROSSIER = /\b(connards?|connasses?|salopes?|salauds?|encules?|putes?|pedes?|negres?|bougnoules?|youpins?|nique[rz]?|suce[rz]?|nudes?|ta gueule|fils de pute|je vais te (tuer|frapper|violer)|kill yourself|bitch|nigger|faggot|whore)\b/;
export const choquant = t => GROSSIER.test(simple(t));
export function prudence(t) {
  const l = []; if (/(?:\+|00)?\d(?:[\s.-]?\d){8,}/.test(t)) l.push('un numéro'); if (/[^\s@]+@[^\s@]+\.\w/.test(t)) l.push('une adresse e-mail'); if (/https?:|www\./i.test(t)) l.push('un lien');
  if (/\b\d{1,4}\s*(?:bis|ter)?,?\s+(?:rue|avenue|av|chemin|route|impasse|place|allee|boulevard|bd)\b/.test(simple(t))) l.push('une adresse'); if (/\b(iban|virement|paypal|lydia|western union|caution|acompte)\b/.test(simple(t))) l.push('de l’argent'); return l;
}
export const MOTIFS = [['insulte', 'Insultes ou menaces'], ['sexuel', 'Propos sexuels'], ['arnaque', 'Arnaque ou demande d’argent'], ['rendu', 'Matériel pas rendu ou abîmé'], ['mineur', 'Personne mineure'], ['autre', 'Autre chose']];
