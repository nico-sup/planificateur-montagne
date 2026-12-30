// Mon matériel : ce que la personne possède, noté une fois dans « Profil ». Il remplit le sac de chaque séjour, et ce qu'elle a déclaré avoir dans le groupe.
// Calculs et stockage seulement, l'écran est dans materiel-vue.js. Tout reste sur le téléphone (`pm-materiel`), rangé par compte comme le reste (mien.js).
// Un objet : { id, type, marque, nom, taille, g, usages, pret }. Plusieurs objets du même type sont possibles : un sac de 30 L et un de 50 L.
// - `type` : la même clé que l'objet de la liste du sac (sac.js) ; « autre » pour le reste, avec un nom obligatoire.
// - `marque`, `nom` (le modèle) et `taille` (litres, pointure, longueur… selon MESURES) : facultatifs, sur le téléphone seulement, jamais envoyés, ni au groupe ni au prêt.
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
// Ce qui distingue deux modèles : titre du champ, exemple, puis, pour un nombre, ses limites et la façon de l'écrire. Sans limites, c'est un texte court.
const M = (titre, ex, min, max, ecrit) => ({ titre, ex, min, max, ecrit }), TAILLE = M('Taille', 'M'), LITRES = M('Volume en litres', '1', .1, 20, v => `${v} L`), CM = (ex, a, b) => M('Longueur en centimètres', ex, a, b, v => `${v} cm`);
const MESURES = {
  sac: M('Volume en litres', '50', 1, 150, v => `${v} L`), chaus: M('Pointure', '42,5', 15, 55, v => `pointure ${v}`), batons: CM('120', 50, 170), piolet: CM('55', 30, 120), skis: CM('170', 80, 220), co: M('Longueur en mètres', '50', 5, 120, v => `${v} m`),
  te: M('Nombre de places', '2', 1, 12, v => `${v} ${v === '1' ? 'place' : 'places'}`), duvet: M('Température de confort en °C', '-5', -50, 25, v => `confort ${v} °C`), matelas: M('Isolation (valeur R)', '3,2', .5, 12, v => `R ${v}`),
  gourde: LITRES, thermos: LITRES, po: LITRES, batterie: M('Capacité en mAh', '10000', 500, 100000, v => `${v} mAh`), frontale: M('Puissance en lumens', '400', 5, 10000, v => `${v} lumens`),
  ...Object.fromEntries(['veste', 'chaud', 'gants', 'pluie', 'casque', 'baud', 'gantsv', 'cramp', 'raq'].map(k => [k, TAILLE])),
};
export const TAILLE_MAX = 20, mesureDe = type => MESURES[type] || M('Taille ou autre détail', '');
// Ce que la personne a tapé : null si c'est vide, undefined si ça ne va pas pour ce type.
export function lireTaille(type, v) {
  const m = mesureDe(type), t = propre(v).slice(0, TAILLE_MAX).trim(); if (!t) return null; if (!m.ecrit) return t;
  const n = Number(t.replace(/\s/g, '').replace(',', '.').replace(/^[−–]/, '-')); return Number.isFinite(n) && n >= m.min && n <= m.max ? Math.round(n * 100) / 100 : undefined;
}
export const direTaille = o => (o.taille == null ? '' : mesureDe(o.type).ecrit?.(o.taille.toLocaleString('fr-FR')) || String(o.taille));
export const RUBRIQUES = ['L’essentiel', 'Vêtements', 'Technique et sécurité', 'Pour la nuit', 'Utile'];
export const nomType = (type, activite) => TYPES[type]?.noms?.[activite] || TYPES[type]?.nom || 'Autre objet';
// Le nom à montrer : marque et modèle, sinon le type, selon l'activité où il sert.
export const modele = o => [o.marque, o.nom].filter(Boolean).join(' '), nomObjet = o => modele(o) || nomType(o.type, o.usages[0]);
// Avec sa taille, pour distinguer deux modèles : « Osprey Atmos, 50 L ». Vide si rien n'a été précisé.
export const precision = o => [modele(o), direTaille(o)].filter(Boolean).join(', '), nomComplet = o => [nomObjet(o), direTaille(o)].filter(Boolean).join(', ');
export const usagesDe = (type, activite) => { const t = TYPES[type]; if (!t) return [activite]; return [...(t.familles?.find(f => f.includes(activite)) || t.pour)]; };

const propre = t => String(t ?? '').replace(/[\p{C}<>]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, NOM_MAX).trim();
const nouvelId = () => [...crypto.getRandomValues(new Uint8Array(6))].map(x => x.toString(16).padStart(2, '0')).join('');
// Rend l'objet remis au propre, ou null s'il n'y a rien à en tirer.
export function objetPropre(o) {
  if (!o || typeof o !== 'object' || (o.type !== 'autre' && !Object.hasOwn(TYPES, o.type))) return null; const nom = propre(o.nom), g = Math.round(+o.g), usages = TOUTES.filter(a => Array.isArray(o.usages) && o.usages.includes(a)); if (o.type === 'autre' && !nom) return null;
  return { id: typeof o.id === 'string' && /^[\w-]{4,40}$/.test(o.id) ? o.id : nouvelId(), type: o.type, marque: propre(o.marque), nom, taille: lireTaille(o.type, o.taille) ?? null, g: g > 0 && g <= POIDS_MAX ? g : null, usages: usages.length ? usages : o.type === 'autre' ? TOUTES : [...TYPES[o.type].pour], pret: o.pret === true };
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
// Ce que la ligne du sac demande, lu dans son texte (sac.js) : « Sac de 30 à 40 L », « confort -5 °C ».
const demande = o => { const m = o.id === 'sac' ? /(\d+) à (\d+) L/.exec(o.nom) : o.id === 'duvet' ? /confort ([-−]?\d+) °C/.exec(o.nom) : null; return m && m.slice(1).map(v => +v.replace('−', '-')); };
// De combien ce modèle s'écarte de la demande. 0 : il convient, null : on ne sait pas. Négatif : trop petit, ou pas assez chaud.
export function ecartModele(o, x) { const d = demande(o); if (!d || typeof x.taille !== 'number') return null; return o.id === 'sac' ? (x.taille < d[0] ? x.taille - d[0] : Math.max(0, x.taille - d[1])) : Math.min(0, d[0] - x.taille); }
export function avis(o, x) {
  const e = ecartModele(o, x), d = demande(o); if (e === null) return TYPES[o.id].verifier || ''; if (o.id === 'duvet') return e ? `Pas assez chaud : confort ${d[0]} °C conseillé.` : TYPES.duvet.verifier;
  return e < 0 ? `Un peu petit, ${d[0]} à ${d[1]} L conseillés.` : e ? `Plus grand que conseillé (${d[0]} à ${d[1]} L).` : 'Bon volume pour ce séjour.';
}
// Mes modèles pour cette ligne, celui à prendre en premier : mon choix, sinon le plus adapté. Sans taille connue, il passe après ceux qui conviennent.
export function ranger(o, l, choix) { const note = x => { if (x.id === choix) return -1; const e = ecartModele(o, x); return e === null ? .5 : e < 0 ? 1000 - e : e; }; return [...l].sort((a, b) => note(a) - note(b)); }
// Le sac d'un séjour, comparé à mon matériel : `ai` par clé d'objet, le modèle à prendre en premier (`choix` : son repère, par clé d'objet), `manque` ce qui reste à trouver, `ecart` la différence de poids avec l'estimation, hors matériel commun.
export function comparer(objets, l, activite, choix = {}) {
  const ai = {}, manque = []; let ecart = 0; for (const o of objets) { if (!Object.hasOwn(TYPES, o.id)) continue; const [x] = ai[o.id] = ranger(o, mienPour(l, o.id, activite), choix[o.id]); if (!x) { delete ai[o.id]; manque.push(o); } else if (x.g && !o.soi && !o.commun) ecart += x.g - o.g * o.n; }
  return { ai, manque, ecart };
}
// Ce que j'ai parmi le matériel commun du séjour, au format du sac du groupe : { te: 1, ph: 1 }.
export const pourGroupe = (communs, l) => Object.fromEntries(communs.map(o => [o.id, Math.min(9, l.filter(x => x.type === o.id).length)]).filter(([, n]) => n));
