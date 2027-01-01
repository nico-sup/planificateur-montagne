// À qui sont les données de ce téléphone. Chaque compte a les siennes : en partant on range, en revenant on retrouve, et la personne d'après ne voit rien.
import { ecrire, lireStock } from './stockage.js';
const MOI = 'pm-moi', INVITE = 'pm-invite', PROFIL = 'pm-profil', CORPS = 'pm-corps', RANGE = 'pm-range', PSEUDO = 'pm-pseudo', PORTRAIT = 'pm-portrait';
// Réglages de l'appareil, communs à tous : ils habillent aussi l'écran d'entrée.
const APPAREIL = [RANGE, 'pm-theme', 'pm-univers', 'pm-mode', 'pm-carte-vraie', 'pm-aide', 'pm-tuto', 'pm-langue', 'pm-notifs-tel'];
// Jamais rangé : la connexion elle-même, la clé payante de l'assistant, la dernière position et ce qui était en train de se faire.
const JETES = [MOI, INVITE, PROFIL, 'pm-cle', 'pm-fix', 'pm-partage', 'pm-partage-fin', 'pm-gens', PSEUDO, PORTRAIT, 'pm-masques', 'pm-ou', 'pm-reprise', 'pm-guide'];
const cles = s => { try { return Object.keys(s).filter(k => k.startsWith('pm-')); } catch { return []; } }, json = k => { try { return JSON.parse(lireStock(localStorage, k)); } catch { return null; } };
// Un navigateur qui refuse tout stockage n'a rien à ranger.
export const uidGarde = () => { try { return lireStock(localStorage, MOI); } catch { return null; } }, profilGarde = () => { const p = json(PROFIL); return p?.prenom ? p : null; };
// Entré sans compte : son identité ne vit que sur ce téléphone, il ne pourra pas la retrouver ailleurs.
export const estInvite = () => lireStock(localStorage, INVITE) === '1', noterInvite = oui => ecrire(localStorage, INVITE, oui ? '1' : null);
export const noterProfil = p => ecrire(localStorage, PROFIL, p ? JSON.stringify(p) : null);
// Le pseudo est gardé à part du profil : le serveur le relit à chaque connexion.
export const pseudoGarde = () => { try { return lireStock(localStorage, PSEUDO); } catch { return null; } }, noterPseudo = p => ecrire(localStorage, PSEUDO, p || null);
// Ma photo, telle que les autres la voient. Une image gardée ici s'affiche sans réseau.
export const portraitGarde = () => { try { const x = lireStock(localStorage, PORTRAIT); return /^data:image\/jpeg;base64,/.test(x || '') ? x : null; } catch { return null; } }, noterPortrait = x => ecrire(localStorage, PORTRAIT, x || null);
// Taille, sexe et sport sont rangés avec les réglages de la personne. Ils ne partent que dans sa sauvegarde, qu'elle seule lit, jamais dans son profil.
export const corpsGarde = () => json(CORPS), noterCorps = ({ taille, genre, sport }) => ecrire(localStorage, CORPS, JSON.stringify({ taille, genre, sport }));
function partir(garder) {
  const uid = uidGarde(), a = {}; for (const k of cles(localStorage)) { if (APPAREIL.includes(k)) continue; if (garder && !JETES.includes(k)) a[k] = lireStock(localStorage, k); ecrire(localStorage, k, null); } for (const k of cles(sessionStorage)) ecrire(sessionStorage, k, null);
  const r = json(RANGE) || {}; if (uid) { delete r[uid]; if (garder && Object.keys(a).length) r[uid] = a; } ecrire(localStorage, RANGE, Object.keys(r).length ? JSON.stringify(r) : null);
}
export const ranger = () => partir(true), jeter = () => partir(false);
// Rend vrai si quelqu'un vient d'arriver sur ce téléphone.
export function reprendre(uid) {
  if (!uid || uidGarde() === uid) return false; const r = json(RANGE) || {}, a = r[uid]; if (a) { for (const k of Object.keys(a)) ecrire(localStorage, k, a[k]); delete r[uid]; ecrire(localStorage, RANGE, Object.keys(r).length ? JSON.stringify(r) : null); }
  ecrire(localStorage, MOI, uid); return true;
}
