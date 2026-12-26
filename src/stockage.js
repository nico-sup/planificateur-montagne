// Lecture et écriture qui ne plantent pas quand le navigateur refuse le stockage (navigation privée).
export const lireStock = (s, k) => { try { return s.getItem(k); } catch { return null; } };
export const ecrire = (s, k, v) => { try { v == null ? s.removeItem(k) : s.setItem(k, v); return true; } catch { return false; } };
