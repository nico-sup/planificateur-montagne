// Le profil que les autres voient. Rien n'y entre qui ne soit choisi par la personne : pseudo, photo, activités. Aucun texte libre, donc ni adresse, ni numéro, ni insulte.
// Jamais ici : e-mail, prénom, taille, sexe, position, séjours, tracés. Un tracé dit souvent où l'on habite.
export const PRATIQUES = [['rando', 'Randonnée'], ['trail', 'Course, trail'], ['ferrata', 'Via ferrata'], ['alpi', 'Alpinisme'], ['raquettes', 'Raquettes'], ['skirando', 'Ski de rando'], ['skifond', 'Ski de fond'], ['escalade', 'Escalade'], ['renfo', 'Renforcement'], ['muscu', 'Musculation'], ['yoga', 'Yoga, étirements']];
// Ce que la personne aime, et ses loisirs : à cocher, jamais à écrire.
export const GOUTS = [['sommets', 'Les sommets'], ['lacs', 'Les lacs'], ['foret', 'La forêt'], ['neige', 'La neige'], ['animaux', 'Voir des animaux'], ['lever', 'Le lever du soleil'], ['refuge', 'Dormir en refuge'], ['bivouac', 'Le bivouac'], ['calme', 'Le calme'], ['decouvrir', 'Découvrir']];
export const LOISIRS = [['photo', 'Photo'], ['musique', 'Musique'], ['lecture', 'Lecture'], ['dessin', 'Dessin'], ['cuisine', 'Cuisine'], ['jardin', 'Jardinage'], ['voyage', 'Voyages'], ['jeux', 'Jeux'], ['danse', 'Danse'], ['velo', 'Vélo'], ['natation', 'Natation'], ['cinema', 'Cinéma']];
export const goutsPropres = l => [...GOUTS, ...LOISIRS].map(([k]) => k).filter(k => Array.isArray(l) && l.includes(k)), nomGout = k => [...GOUTS, ...LOISIRS].find(([x]) => x === k)?.[1] || '';
export const MOTIFS = [['photo', 'La photo est choquante'], ['usurpe', 'La personne se fait passer pour une autre'], ['pseudo', 'Le pseudo est insultant'], ['mineur', 'La personne semble mineure et en danger'], ['autre', 'Autre chose']];
export const COTE = 320, POIDS = 40000;
export const pratiquesPropres = l => PRATIQUES.map(([k]) => k).filter(k => Array.isArray(l) && l.includes(k));
export const nomPratique = k => PRATIQUES.find(([x]) => x === k)?.[1] || '';
// Un vrai JPEG, et rien d'autre dedans : ni lieu, ni date, ni modèle de téléphone. On le vérifie à l'envoi et à la réception.
export function jpegNu(o, max = POIDS) {
  if (!(o instanceof Uint8Array) || o.length < 100 || o.length > max || o[0] !== 0xff || o[1] !== 0xd8) return false;
  for (let i = 2; i + 4 <= o.length;) { if (o[i] !== 0xff) return false; const m = o[i + 1]; if (m === 0xda) return true; if ((m >= 0xe1 && m <= 0xef) || m === 0xfe) return false; i += 2 + (o[i + 2] << 8 | o[i + 3]); }
  return false;
}
// Ce qui est gravé en plus (certains téléphones ajoutent un bloc même à une image redessinée) est retiré, bloc par bloc.
export function denuder(o) {
  if (o[0] !== 0xff || o[1] !== 0xd8) return null; const l = [o.subarray(0, 2)]; let i = 2;
  while (i + 4 <= o.length && o[i] === 0xff) { const m = o[i + 1]; if (m === 0xda) { l.push(o.subarray(i)); const r = new Uint8Array(l.reduce((n, x) => n + x.length, 0)); let k = 0; for (const x of l) { r.set(x, k); k += x.length; } return r; } const n = 2 + (o[i + 2] << 8 | o[i + 3]); if (!((m >= 0xe1 && m <= 0xef) || m === 0xfe)) l.push(o.subarray(i, i + n)); i += n; }
  return null;
}
// Le plus grand carré, au centre : largeur, hauteur donnent où couper.
export const carre = (l, h) => { const c = Math.min(l, h); return { x: Math.round((l - c) / 2), y: Math.round((h - c) / 2), c }; };
// Une photo reçue du serveur, prête à s'afficher et à être gardée sur le téléphone.
export const en64 = o => { let s = ''; for (const x of o) s += String.fromCharCode(x); return `data:image/jpeg;base64,${btoa(s)}`; };
