// Lecture et écriture qui ne plantent pas quand le navigateur refuse le stockage (navigation privée).
export const lireStock = (s, k) => { try { return s.getItem(k); } catch { return null; } };
// `suivre` : la sauvegarde veut savoir quel réglage vient de changer (sauvegarde.js).
let dire = () => {}; export const suivre = f => { dire = f; };
export const ecrire = (s, k, v) => { try { v == null ? s.removeItem(k) : s.setItem(k, v); if (s === globalThis.localStorage) dire(k); return true; } catch { return false; } };
