// Tout retrouver après avoir supprimé l'app : ce que le téléphone garde part aussi dans le compte, sauf si la personne arrête. Calculs et état seulement ; l'envoi est dans sauvegarde-serveur.js, l'écran dans sauvegarde-vue.js.
// Seul le compte lit sa sauvegarde (firestore.rules). Elle n'est pas chiffrée de bout en bout : ce que l'app promet de chiffrer (clés de groupe, messages et accords de prêt) n'y entre donc jamais, ni les clés payantes.
import { ecrire, lireStock, suivre } from './stockage.js';
const CLE = 'pm-sauve';
// Les réglages et les listes du petit stockage qui font partie de « tout ». Tout le reste est propre au téléphone, secret, ou déjà chez le serveur.
export const SUIVIS = ['materiel', 'materiel-activite', 'corps', 'carnet', 'cartes-vues', 'cercle', 'public', 'criteres', 'calques', 'carte-rayon', 'carte-vraie', 'carte-3d', 'theme', 'univers', 'mode', 'aide', 'tuto', 'vise', 'surprise', 'type-libre', 'allure-sortie', 'depart', 'trace', 'trace-mode', 'sejour', 'sejour-fini', 'ouverts', 'ronds', 'distance-cachee', 'parcours-masques', 'a-faire', 'feed-bravos', 'feed-masques', 'feed-vu', 'profil-neuf', 'defi', 'gouts', 'rappels'].map(k => `pm-${k}`);
const json = t => { try { return JSON.parse(t); } catch { return null; } }, objet = x => !!x && typeof x === 'object' && !Array.isArray(x), liste = t => { const l = json(t); return Array.isArray(l) ? l.filter(objet) : []; };

// ---- L'état : accord, retour fait, ce qui est déjà parti, ce qui est à effacer ----
// `oui` : true, false, ou absent si elle n'a pas encore démarré. `su` : le refus est noté dans le compte. `info` : la personne a été prévenue. `pret` : ce que le compte gardait est revenu ici ; avant cela, rien ne part, pour ne jamais écraser une sauvegarde pleine avec un téléphone vide.
const VIDE = { faits: {}, retraits: [] };
export const lireEtat = () => { const x = json(lireStock(globalThis.localStorage, CLE)); return objet(x) ? { ...VIDE, ...x } : { ...VIDE }; };
export const noterEtat = plus => { const x = { ...lireEtat(), ...plus }; ecrire(localStorage, CLE, JSON.stringify(x)); return x; };
export const oublierEtat = () => ecrire(localStorage, CLE, null);

// ---- Ce qui a changé ----
const sales = new Set(); let prevenir = () => {};
export const surChangement = f => { prevenir = f; };
export const salir = cle => { sales.add(cle); prevenir(); };
// Un retrait est toujours dit, jamais deviné : une base du téléphone qui ne répond pas ressemblerait à une liste vide, et viderait la sauvegarde.
export const retirerCopie = cle => { sales.delete(cle); const e = lireEtat(); if (e.faits[cle] && !e.retraits.includes(cle)) { noterEtat({ retraits: [...e.retraits, cle] }); prevenir(); } };
suivre(k => { if (SUIVIS.includes(k)) salir('reglages'); if (k === 'pm-cles') prevenir(); });

// Assez pour savoir si un contenu a changé, sans le garder en double.
export function empreinte(t) { let a = 0x811c9dc5, b = 5381; for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193); b = (Math.imul(b, 33) + c) | 0; } return `${(a >>> 0).toString(36)}.${(b >>> 0).toString(36)}.${t.length.toString(36)}`; }

// ---- Les morceaux : un par séjour, un par activité, un pour les réglages ----
export const cleSejour = id => `s${id}`, cleActivite = id => `a${id}`;
export const lireReglages = () => Object.fromEntries(SUIVIS.map(k => [k.slice(3), lireStock(localStorage, k)]).filter(([, v]) => v != null));
export const nuSejour = ({ compte, ...s }) => s, nuActivite = ({ compte, present, ...a }) => a;
// `tout` : au démarrage, chaque chose est comparée. Ensuite, seulement ce qui a bougé.
export function aEnvoyer({ sejours, activites, reglages }, faits, tout = true) {
  const l = [], voir = (cle, x) => { if (!tout && !sales.has(cle)) return; const t = JSON.stringify(x), e = empreinte(t); if (faits[cle]?.[0] === e) sales.delete(cle); else l.push({ cle, e, texte: t }); };
  voir('reglages', reglages); for (const a of activites) voir(cleActivite(a.id), nuActivite(a)); for (const s of sejours) if (!s.provisoire) voir(cleSejour(s.id), nuSejour(s)); return l;
}
export const propre = cle => sales.delete(cle);

// ---- Le retour ----
// Un téléphone vide reprend tous les réglages. Sur un téléphone qui a déjà servi, rien n'est remplacé : les listes se complètent, et un réglage manquant revient.
const LISTES = ['materiel', 'carnet', 'cartes-vues', 'cercle', 'defi'];
export function unirReglages(ici, la, vide) {
  const r = {}; for (const k of SUIVIS.map(x => x.slice(3))) { if (typeof la[k] !== 'string') continue; if (ici[k] == null || (vide && !LISTES.includes(k))) { r[k] = la[k]; continue; }
    if (k === 'materiel') { const l = liste(ici[k]), ids = new Set(l.map(x => x.id)); r[k] = JSON.stringify([...l, ...liste(la[k]).filter(x => !ids.has(x.id))]); }
    if (k === 'carnet') { const l = liste(ici[k]), cles = new Set(l.map(x => x.cle)); r[k] = JSON.stringify([...l, ...liste(la[k]).filter(x => !cles.has(x.cle))]); }
    if (k === 'cartes-vues') { const a = json(ici[k]), b = json(la[k]); if (Array.isArray(a) && Array.isArray(b)) r[k] = JSON.stringify([...new Set([...a, ...b])]); }
    if (k === 'defi') { const a = json(ici[k]), b = json(la[k]); if (objet(a) && objet(b)) r[k] = JSON.stringify({ ...b, ...a, dates: { ...a.dates, ...b.dates } }); }
    if (k === 'cercle') { const a = json(ici[k]), b = json(la[k]); if (objet(a) && objet(b)) r[k] = JSON.stringify({ ...a, amisMax: Math.max(a.amisMax || 0, b.amisMax || 0), abonnesMax: Math.max(a.abonnesMax || 0, b.abonnesMax || 0), dates: { ...a.dates, ...b.dates } }); } }
  return r;
}

// ---- Les clés des groupes ----
// Jamais dans le compte : le serveur pourrait alors lire les groupes. Elles restent dans le trousseau du téléphone (coffreTel, natif.js), qui survit à la suppression de l'app.
export const lireCles = () => lireStock(localStorage, 'pm-cles') || '';
export function unirCles(ici, la) { const bon = t => { const x = json(t); return objet(x) ? Object.fromEntries(Object.entries(x).filter(([id, c]) => /^[\w-]{22}$/.test(id) && /^[\w-]{22}$/.test(c))) : {}; }, r = { ...bon(la), ...bon(ici) }; return Object.keys(r).length ? JSON.stringify(r) : null; }
