// Mon matériel : ce que la personne possède, noté une fois dans « Profil ». Il remplit le sac de chaque séjour, et ce qu'elle a déclaré avoir dans le groupe.
// Calculs et stockage seulement, l'écran est dans materiel-vue.js. Tout reste sur le téléphone (`pm-materiel`), rangé par compte comme le reste (mien.js).
// Un objet : { id, type, nom, g, usages, pret }.
// - `type` : la même clé que l'objet de la liste du sac (sac.js) ; « autre » pour le reste, avec un nom obligatoire.
// - `g` : son vrai poids en grammes, ou null. `usages` : les activités où il sert. `pret` : la personne accepte de le prêter, faux tant qu'elle ne l'a pas dit.
import { ecrire, lireStock } from './stockage.js';
import { ACTIVITES } from './sac.js';
const CLE = 'pm-materiel', TOUTES = Object.keys(ACTIVITES), NEIGE = ['raquettes', 'skirando'], MARCHE = ['rando', 'balade', 'ferrata', 'raquettes'];
export const NOM_MAX = 40, POIDS_MAX = 30000, MAX = 120;
// nom, rubrique, activités où on le propose, puis : `noms` selon l'activité, `familles` d'activités qui se partagent le même objet, `verifier` ce que l'app ne peut pas savoir.
const T = (nom, cat, pour = TOUTES, plus = {}) => ({ nom, cat, pour, ...plus });
export const TYPES = {
  sac: T('Sac à dos', 'L’essentiel', TOUTES, { noms: { trail: 'Sac de trail' }, familles: [['rando', 'balade', 'ferrata'], ['trail'], ['alpi', 'raquettes', 'skirando']], verifier: 'Vérifie que le volume suffit.' }),
  chaus: T('Chaussures de montagne', 'L’essentiel', TOUTES, { noms: { trail: 'Chaussures de trail', alpi: 'Chaussures d’alpinisme', skirando: 'Chaussures de ski' }, familles: [MARCHE, ['trail'], ['alpi'], ['skirando']] }),
  batons: T('Bâtons', 'L’essentiel', TOUTES.filter(a => a !== 'skirando')),
  veste: T('Veste imperméable', 'Vêtements'), chaud: T('Polaire ou doudoune', 'Vêtements'), gants: T('Bonnet et gants', 'Vêtements'), pluie: T('Surpantalon imperméable', 'Vêtements'),
  casque: T('Casque', 'Technique et sécurité', ['ferrata', 'alpi', 'skirando']), baud: T('Baudrier', 'Technique et sécurité', ['ferrata', 'alpi'], { noms: { alpi: 'Baudrier, mousquetons, descendeur' }, familles: [['ferrata'], ['alpi']] }),
  longe: T('Longe de via ferrata', 'Technique et sécurité', ['ferrata']), longec: T('Longe courte de repos', 'Technique et sécurité', ['ferrata']), gantsv: T('Gants de via ferrata', 'Technique et sécurité', ['ferrata']),
  co: T('Corde', 'Technique et sécurité', ['alpi'], { verifier: 'Vérifie qu’elle convient à la course.' }), cramp: T('Crampons', 'Technique et sécurité', ['alpi', 'raquettes'], { noms: { raquettes: 'Crampons légers' }, familles: [['alpi'], ['raquettes']] }), piolet: T('Piolet', 'Technique et sécurité', ['alpi']), crev: T('Matériel de crevasse', 'Technique et sécurité', ['alpi']), lun4: T('Lunettes de catégorie 4', 'Technique et sécurité', ['alpi']),
  dva: T('DVA', 'Technique et sécurité', NEIGE), pelle: T('Pelle et sonde', 'Technique et sécurité', NEIGE), raq: T('Raquettes', 'Technique et sécurité', ['raquettes']), skis: T('Skis et bâtons', 'Technique et sécurité', ['skirando']), peaux: T('Peaux et couteaux', 'Technique et sécurité', ['skirando']), ki: T('Kit de réparation', 'Technique et sécurité', ['skirando']),
  te: T('Tente', 'Pour la nuit', TOUTES, { verifier: 'Vérifie le nombre de places et la saison.' }), duvet: T('Sac de couchage', 'Pour la nuit', TOUTES, { verifier: 'Vérifie sa température de confort.' }), matelas: T('Matelas', 'Pour la nuit', TOUTES, { verifier: 'Vérifie qu’il isole assez.' }), drap: T('Drap de sac', 'Pour la nuit'), re: T('Réchaud', 'Pour la nuit'), po: T('Popote', 'Pour la nuit'),
  frontale: T('Lampe frontale', 'Utile'), gourde: T('Gourde ou poche à eau', 'Utile'), thermos: T('Thermos', 'Utile', NEIGE), fi: T('Filtre à eau', 'Utile'), batterie: T('Batterie externe', 'Utile'), survie: T('Couverture de survie, sifflet', 'Utile'), ph: T('Pharmacie', 'Utile'), bo: T('Boussole et altimètre', 'Utile', ['alpi', ...NEIGE]), ba: T('Balise satellite', 'Utile'),
};
export const RUBRIQUES = ['L’essentiel', 'Vêtements', 'Technique et sécurité', 'Pour la nuit', 'Utile'];
export const nomType = (type, activite) => TYPES[type]?.noms?.[activite] || TYPES[type]?.nom || 'Autre objet';
// Le nom à montrer : celui que la personne a donné, sinon le type, selon l'activité où il sert.
export const nomObjet = o => o.nom || nomType(o.type, o.usages[0]);
export const usagesDe = (type, activite) => { const t = TYPES[type]; if (!t) return [activite]; return [...(t.familles?.find(f => f.includes(activite)) || t.pour)]; };

const propre = t => String(t ?? '').replace(/[\p{C}<>]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, NOM_MAX).trim();
const nouvelId = () => [...crypto.getRandomValues(new Uint8Array(6))].map(x => x.toString(16).padStart(2, '0')).join('');
// Rend l'objet remis au propre, ou null s'il n'y a rien à en tirer.
export function objetPropre(o) {
  if (!o || typeof o !== 'object' || (o.type !== 'autre' && !Object.hasOwn(TYPES, o.type))) return null; const nom = propre(o.nom), g = Math.round(+o.g), usages = TOUTES.filter(a => Array.isArray(o.usages) && o.usages.includes(a)); if (o.type === 'autre' && !nom) return null;
  return { id: typeof o.id === 'string' && /^[\w-]{4,40}$/.test(o.id) ? o.id : nouvelId(), type: o.type, nom, g: g > 0 && g <= POIDS_MAX ? g : null, usages: usages.length ? usages : o.type === 'autre' ? TOUTES : [...TYPES[o.type].pour], pret: o.pret === true };
}
export function listePropre(l) { const vus = new Set(); return (Array.isArray(l) ? l : []).map(objetPropre).filter(o => o && !vus.has(o.id) && vus.add(o.id)).slice(0, MAX); }
export function lireMateriel() { try { return listePropre(JSON.parse(lireStock(localStorage, CLE))?.objets); } catch { return []; } }
// Rend faux si le téléphone refuse d'écrire.
export const ecrireMateriel = l => ecrire(localStorage, CLE, l.length ? JSON.stringify({ v: 1, objets: listePropre(l) }) : null);
export function poserObjet(o) { const x = objetPropre(o); if (!x) return null; const l = lireMateriel(), k = l.findIndex(y => y.id === x.id); if (k >= 0) l[k] = x; else if (l.length >= MAX) return null; else l.push(x); return ecrireMateriel(l) ? x : null; }
export const retirerObjet = id => ecrireMateriel(lireMateriel().filter(o => o.id !== id));

// ---- Ce que ça change dans un sac ----
// Mes objets qui répondent à cette ligne du sac. Hors des activités habituelles du type (un casque pour une rando câblée), tout objet de ce type convient.
export const mienPour = (l, type, activite) => l.filter(o => o.type === type && (o.usages.includes(activite) || !TYPES[type].pour.includes(activite)));
// Le sac d'un séjour, comparé à mon matériel : `ai` par clé d'objet, `manque` ce qui reste à trouver, `ecart` la différence de poids avec l'estimation, hors matériel commun.
export function comparer(objets, l, activite) {
  const ai = {}, manque = []; let ecart = 0; for (const o of objets) { if (!Object.hasOwn(TYPES, o.id)) continue; const [x] = ai[o.id] = mienPour(l, o.id, activite); if (!x) { delete ai[o.id]; manque.push(o); } else if (x.g && !o.soi && !o.commun) ecart += x.g - o.g * o.n; }
  return { ai, manque, ecart };
}
// Ce que j'ai parmi le matériel commun du séjour, au format du sac du groupe : { te: 1, ph: 1 }.
export const pourGroupe = (communs, l) => Object.fromEntries(communs.map(o => [o.id, Math.min(9, l.filter(x => x.type === o.id).length)]).filter(([, n]) => n));
