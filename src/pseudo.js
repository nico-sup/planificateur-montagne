// Le pseudo : un identifiant unique, pour reconnaître la bonne personne quand il y a plusieurs Nicolas.
// Ce fichier ne dépend ni du serveur ni de l'écran. L'unicité, elle, est garantie par firestore.rules : ici, on ne fait qu'aider à écrire.
export const MIN = 3, MAX = 30;
// Les mêmes que dans firestore.rules : personne ne doit pouvoir se faire passer pour l'app ou pour les secours.
export const RESERVES = ['upfar', 'altisente', 'admin', 'support', 'moderation', 'moderateur', 'officiel', 'secours', 'sos', 'invite'];
// Tout en minuscules, sans accent : « Nicolas » et « nicolas » sont le même pseudo.
export const propre = t => String(t || '').normalize('NFD').replace(/\p{M}/gu, '').trim().replace(/^@/, '').toLowerCase().replace(/[\s-]+/g, '_').replace(/[^a-z0-9._]/g, '');
export function souciPseudo(p) {
  if (p.length < MIN) return `${MIN} caractères au moins : lettres sans accent, chiffres, point ou tiret bas.`;
  if (p.length > MAX) return `${MAX} caractères au plus.`;
  if (/^\.|\.$|\.\./.test(p)) return 'Pas de point au début, à la fin, ni deux de suite.';
  if (!/[a-z0-9]/.test(p)) return 'Mets au moins une lettre ou un chiffre.';
  return RESERVES.includes(p) ? 'Ce pseudo est réservé. Choisis-en un autre.' : null;
}
// Les adresses d'Instagram qui ne sont pas un profil.
const AILLEURS = ['p', 'reel', 'reels', 'tv', 'explore', 'accounts', 'direct', 'share', 's', 'about', 'legal', 'web', 'popular'];
// Ce que la personne a écrit ou collé : { pseudo, insta, souci }. Un lien Instagram ne prouve rien : on n'en garde que l'identifiant.
export function lirePseudo(texte) {
  const t = String(texte || '').trim(), m = t.match(/(?:^|[^\w-])(?:instagram\.com|instagr\.am)\/([^\s?#]*)/i), non = souci => ({ pseudo: '', insta: !!m, souci });
  if (m) { let l = m[1].split('/').filter(Boolean); if (['_u', 'stories'].includes(l[0]?.toLowerCase())) l = l.slice(1); const p = (l[0] || '').toLowerCase(); if (!p || AILLEURS.includes(p) || !/^[a-z0-9._]+$/.test(p)) return non('Ce lien n’est pas celui d’un profil. Dans Instagram, ouvre ton profil, puis « Partager le profil » et « Copier le lien ».'); return { pseudo: p, insta: true, souci: souciPseudo(p) }; }
  if (/[/\\]|^www\.|.@.+\./i.test(t)) return non('Écris un pseudo, ou colle le lien de ton profil Instagram.');
  const pseudo = propre(t); return { pseudo, insta: false, souci: souciPseudo(pseudo) };
}
// Quelques idées proches quand le pseudo est pris. Le serveur dira lesquelles sont libres.
export const idees = (p, hasard = Math.random) => { const b = p.slice(0, MAX - 8).replace(/[._]+$/, ''), n = () => 10 + Math.floor(hasard() * 90); return [...new Set([`${b}.rando`, `${b}_${n()}`, `${b}.alpi`, `${b}_${n()}`])].filter(x => !souciPseudo(x)); };
// Deux personnes du groupe ont le même prénom : leur pseudo s'ajoute partout où le prénom s'affiche. `connus` : le pseudo de chacun, lu sur le serveur et non déclaré par la personne.
const pareil = t => propre(t).replace(/_/g, '');
export function nommer({ membres = [], positions = [], ...reste }, connus) {
  const n = new Map(); for (const m of membres) n.set(pareil(m.prenom), (n.get(pareil(m.prenom)) || 0) + 1);
  const dit = x => { const p = connus(x.uid); return p && n.get(pareil(x.prenom)) > 1 ? `${x.prenom} @${p}` : x.prenom; };
  return { ...reste, membres: membres.map(m => ({ ...m, pseudo: connus(m.uid) || null, prenom: dit(m) })), positions: positions.map(x => ({ ...x, prenom: dit(x) })) };
}
