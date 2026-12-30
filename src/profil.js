// Profil facultatif : il ne sert qu'à régler l'allure de départ et le matériel. Taille, sexe et sport restent sur le téléphone ; le groupe n'en voit que le prénom et l'allure.
export const SPORTS = [['rare', 'Rarement', 3.2], ['hebdo', 'Une fois par semaine', 3.2], ['souvent', '2 à 3 fois par semaine', 4], ['intense', '4 fois ou plus', 5.5]];
export const GENRES = [['femme', 'Femme'], ['homme', 'Homme'], ['autre', 'Autre'], ['', 'Ne pas dire']];
export const VIDE = { prenom: '', taille: null, genre: '', sport: '', groupes: [] };
// Ce que le téléphone garde passe avant ce qu'un ancien compte avait laissé au serveur.
export const avecCorps = (p, corps) => { const { taille, genre, sport } = profilPropre({ ...p, ...corps }); return { ...p, taille, genre, sport }; };
export function profilPropre(p = {}) {
  const taille = Math.round(+String(p.taille ?? '').replace(',', '.')); return { prenom: String(p.prenom || '').trim().replace(/\s+/g, ' ').slice(0, 30), taille: taille >= 100 && taille <= 230 ? taille : null, genre: GENRES.some(([k]) => k === p.genre) ? p.genre : '', sport: SPORTS.some(([k]) => k === p.sport) ? p.sport : '', groupes: Array.isArray(p.groupes) ? [...new Set(p.groupes.filter(g => /^[\w-]{22}$/.test(g)))].slice(-50) : [] };
}
// Point de départ prudent, à corriger avec une vraie sortie. Une fréquence de sport ne dit rien de l'habitude de la montagne.
export const rythmeConseille = sport => SPORTS.find(([k]) => k === sport)?.[2] ?? null;
export const niveauConseille = sport => ({ rare: 0, hebdo: 0, souvent: 1, intense: 2 })[sport] ?? null;
export function conseils(p) {
  const l = []; if (p.taille) { const b = Math.round(p.taille * .7 / 5) * 5; l.push(`Bâtons : autour de ${b} cm, coude à angle droit. Un peu plus court en montée, un peu plus long en descente.`); }
  if (p.genre === 'femme') l.push('Sac de couchage : fie-toi à la température « confort ».'); if (p.genre === 'homme') l.push('Sac de couchage : regarde la température « limite de confort », et garde de la marge.');
  return l;
}
// Un mot de passe se devine surtout quand il est court, banal, ou tiré de l'adresse. Le reste est affaire de goût.
const BANALS = ['motdepasse', 'password', 'azertyuiop', 'qwertyuiop', 'montagne', 'altisente', '1234567890', '0123456789', 'chamonix', 'jetaime', 'doudou', 'bonjour', 'soleil', 'loulou', 'iloveyou'];
export function faiblesse(passe, email = '', prenom = '') {
  const p = String(passe || ''); if (p.length < 10) return 'Mot de passe trop court : 10 caractères au moins.'; const n = p.toLowerCase().replace(/[^a-z0-9]/g, ''), moi = [email.split('@')[0], prenom].map(x => x.toLowerCase().replace(/[^a-z0-9]/g, '')).filter(x => x.length > 2);
  if (new Set(p.toLowerCase()).size < 5) return 'Mot de passe trop répétitif : varie les caractères.'; let r = n; for (const x of [...BANALS, ...moi]) r = r.replaceAll(x, ''); return r.replace(/^\d{1,4}$/, '').length < 3 && r.length < n.length ? 'Mot de passe trop facile à deviner. Ajoute deux ou trois mots sans rapport.' : null;
}
