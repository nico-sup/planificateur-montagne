// Amis et abonnés : qui est quoi, et ce que ce téléphone en retient. Calculs purs.
// Ami : l'accord des deux. Abonné : à sens unique, sans rien voir de plus que ce qui est déjà public. La position ne va jamais à un abonné.
import { ecrire, lireStock } from './stockage.js';
export const MAX_LIENS = 200;
// `miens` : ce que j'ai demandé, par boîte. `liens` : ce que les autres ont inscrit dans la mienne.
export function ranger(miens, liens) {
  const M = new Map(miens.map(x => [x.b, x])), L = new Map(liens.map(x => [x.b, x])), nom = (a, z) => (a.de.toLowerCase() < z.de.toLowerCase() ? -1 : 1);
  return {
    amis: miens.filter(x => x.type === 'ami' && L.get(x.b)?.type === 'ami').map(x => ({ ...x, ...L.get(x.b) })).sort(nom),
    demandes: liens.filter(x => x.type === 'ami' && M.get(x.b)?.type !== 'ami').sort((a, z) => z.le - a.le),
    attente: miens.filter(x => x.type === 'veut' || (x.type === 'ami' && L.get(x.b)?.type !== 'ami')).sort(nom),
    veulent: liens.filter(x => x.type === 'veut').sort((a, z) => z.le - a.le),
    suivis: miens.filter(x => x.type === 'suit').sort(nom),
    abonnes: liens.filter(x => x.type === 'suit').map(x => ({ ...x, retour: M.has(x.b) })).sort((a, z) => z.le - a.le),
  };
}
// Profil public ou privé, tel que ce téléphone l'a vu en dernier. Privé tant que la personne n'a rien choisi.
export const profilPublic = () => lireStock(localStorage, 'pm-public') === '1', noterPublic = oui => ecrire(localStorage, 'pm-public', oui ? '1' : '0');
// Les nombres du profil, lisibles sans réseau, et le jour où chaque timbre a été atteint.
const CLE = 'pm-cercle', RIEN = { amis: 0, abonnes: 0, suivis: 0, amisMax: 0, abonnesMax: 0, dates: {} }, PALIERS = { ami: ['amisMax', [1, 5]], abonne: ['abonnesMax', [1, 10, 50, 100]] };
export function lireCercle() { try { const x = JSON.parse(lireStock(localStorage, CLE)); return x && typeof x === 'object' ? { ...RIEN, ...x } : RIEN; } catch { return RIEN; } }
export function compterCercle(avant, r, jour) {
  const x = { amis: r.amis.length, abonnes: r.abonnes.length, suivis: r.suivis.length, amisMax: Math.max(avant.amisMax, r.amis.length), abonnesMax: Math.max(avant.abonnesMax, r.abonnes.length), dates: { ...avant.dates } };
  for (const [nom, [k, l]] of Object.entries(PALIERS)) for (const n of l) if (x[k] >= n) x.dates[`${nom}${n}`] ||= jour; return x;
}
export function noterCercle(r) { const x = compterCercle(lireCercle(), r, new Date().toLocaleDateString('sv-SE')); ecrire(localStorage, CLE, JSON.stringify(x)); return x; }
// Une invitation reçue : une forme bancale est ignorée.
export const appelSain = x => !!x && /^[\w-]{22}$/.test(x.id) && /^[\w-]{12}$/.test(x.code) && /^[\w-]{22}$/.test(x.cle) && ['rando', 'trail', 'ferrata', 'alpi', 'sejour'].includes(x.type);
