// Une nouvelle version est-elle en ligne ? Vérifié quand on revient dans l'app, jamais pendant un calcul, et c'est toi qui recharges.
export const lireMarque = html => html?.match(/app\.js\?v=([0-9a-f]{6,})/)?.[1] || null;
const DELAI = 10 * 6e4; let dernier = Date.now();
export function surveiller(proposer, libre, page = document, lire = () => fetch('./', { cache: 'no-cache' }).then(r => (r.ok ? r.text() : ''))) {
  const ici = lireMarque(page.querySelector('script[src*="app.js"]')?.getAttribute('src')); if (!ici) return null;
  const voir = async () => { if (page.visibilityState !== 'visible' || !libre() || Date.now() - dernier < DELAI) return false; dernier = Date.now(); const m = lireMarque(await lire().catch(() => '')); if (!m || m === ici || !libre()) return false; proposer(); return true; };
  page.addEventListener('visibilitychange', voir); return voir;
}
