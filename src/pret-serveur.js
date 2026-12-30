// Prêt de matériel chez Firebase : l'annonce, les conversations chiffrées, bloquer, signaler, tout effacer. Les droits sont dans firestore.rules.
// Personne d'autre ne voit l'identifiant du compte : tout se passe sous un « carnet », une identité tirée au hasard.
import { Bytes, collection, deleteDoc, doc, getDoc, getDocs, limit, onSnapshot, orderBy, query, serverTimestamp, setDoc, Timestamp, updateDoc, where, writeBatch } from 'firebase/firestore';
import { choquant, classer, estCarnet, filDe, finAnnonce, nouveauCarnet, nouveauNom, objetsPropres, TEXTE_MAX, voisins } from './pret.js';
import { cleCommune, codeCommun, fermerTexte, nouvellePaire, ouvrirTexte, sceller, trousseauPret } from './pret-coffre.js';
const clair = t => Object.assign(new Error(t), { clair: true }), JOUR = 864e5, DUREE = 30 * JOUR, octets = u => Bytes.fromUint8Array(u);
// Sans réseau, Firebase rend une liste vide : « personne » serait faux.
const enLigne = r => { if (r.metadata.fromCache) throw Object.assign(new Error('hors réseau'), { code: 'unavailable' }); return r; };
export function ouvrirPret({ db, auth, cles = trousseauPret(), moderation = null }) {
  const D = (...x) => doc(db, ...x), moi = () => { const u = auth.currentUser; if (!u) throw clair('Connecte-toi d’abord.'); return u.uid; }, fin = () => Timestamp.fromMillis(Date.now() + DUREE);
  const carnet = async () => { const d = await getDoc(D('pretComptes', moi())); return d.exists() ? d.data().carnet : null; }, exige = async () => { const c = await carnet(); if (!c) throw clair('Active d’abord le prêt de matériel.'); return c; };
  // Le oui se donne ici, une fois, et se reprend avec `effacer`.
  const activer = async ({ majeur, regles }) => {
    if (!majeur) throw clair('Le prêt entre utilisateurs est réservé aux adultes.'); if (!regles) throw clair('Accepte d’abord les règles du prêt.'); const u = auth.currentUser; moi(); if (u.isAnonymous || !u.emailVerified) throw clair('Il faut un compte avec une adresse e-mail confirmée.'); await u.getIdToken(true);
    const deja = await carnet(); if (deja) return deja; const c = nouveauCarnet(), b = writeBatch(db); b.set(D('pretComptes', u.uid), { carnet: c, majeur: true, regles: 1, depuis: serverTimestamp() }); b.set(D('carnets', c), { uid: u.uid, dernier: Timestamp.fromMillis(0) }); await b.commit(); return c;
  };
  const paire = async c => { let p = await cles.lire(`moi|${c}`); if (!p) { p = await nouvellePaire(); await cles.garder(`moi|${c}`, p); } return p; };
  const lireAnnonce = d => { const x = d.data(); return { carnet: d.id, nom: x.nom, zone: x.zone, objets: objetsPropres(x.objets), cle: x.cle.toUint8Array(), fin: x.fin.toMillis() }; };
  const annonce = {
    mienne: async () => { const c = await carnet(); if (!c) return null; const d = await getDoc(D('annonces', c)); return d.exists() ? lireAnnonce(d) : null; },
    // Rien à prêter : l'annonce disparaît.
    publier: async ({ zone, objets, nom }) => { const c = await exige(), l = objetsPropres(objets); if (!l.length) { await deleteDoc(D('annonces', c)); return null; } const p = await paire(c), x = { nom: nom ?? (await annonce.mienne())?.nom ?? nouveauNom(), zone, objets: l, cle: octets(p.publique), fin: Timestamp.fromDate(finAnnonce()) }; await setDoc(D('annonces', c), x); return x.nom; },
    retirer: async () => deleteDoc(D('annonces', await exige())),
    chercher: async (zone, cherche = []) => { const c = await exige(), [r, bl] = await Promise.all([getDocs(query(collection(db, 'annonces'), where('zone', 'in', voisins(zone)), limit(30))), getDocs(collection(db, 'bloques', c, 'qui'))]).then(l => l.map(enLigne)), non = new Set([c, ...bl.docs.map(d => d.id)]); return classer(r.docs.filter(d => !non.has(d.id)).map(lireAnnonce), zone, cherche); },
  };
  // La clé d'une conversation, refaite à partir de ce que ce téléphone sait.
  const secret = async (k, c) => {
    const f = await getDoc(D('conversations', k)); if (!f.exists()) throw clair('Cette conversation est terminée.'); const x = f.data(), autre = x.a === c ? x.b : x.a, mien = x.par === c, p = await cles.lire(mien ? `fil|${k}` : `moi|${c}`); if (!p) throw clair('Cette conversation a commencé sur un autre téléphone. Elle ne peut pas s’ouvrir ici.');
    const sienne = (mien ? x.cleAutre : x.clePar).toUint8Array(); if (!mien && vers(p.publique) !== vers(x.cleAutre.toUint8Array())) throw clair('Cette conversation a commencé sur un autre téléphone. Elle ne peut pas s’ouvrir ici.'); return { cle: await cleCommune(p.privee, sienne, p.publique, k), code: await codeCommun(p.publique, sienne), autre, x };
  }, vers = o => String(o), lieu = (k, m, de) => `${k}|${m}|${de}`;
  const propre = t => { const x = String(t || '').trim().slice(0, TEXTE_MAX); if (!x) throw clair('Écris d’abord ton message.'); if (choquant(x)) throw clair('Ce message contient des mots blessants. Reformule-le.'); return x; };
  const poserMessage = async (b, k, c, cle, contenu) => { const r = doc(collection(db, 'conversations', k, 'messages')); b.set(r, { de: c, corps: octets(await fermerTexte(cle, lieu(k, r.id, c), contenu)), le: serverTimestamp() }); };
  const fil = {
    // Un seul premier message : la suite attend une réponse. Les objets demandés voyagent dans le message chiffré.
    ouvrir: async (a, texte, { nom, objets = [], du = '', au = '' } = {}) => {
      const c = await exige(), k = filDe(c, a.carnet), t = propre(texte); if (!estCarnet(a.carnet) || a.carnet === c) throw clair('Cette annonce n’existe plus.'); const p = await nouvellePaire(), cle = await cleCommune(p.privee, a.cle, p.publique, k), b = writeBatch(db), [x, y] = k.split('_');
      b.update(D('carnets', c), { dernier: serverTimestamp() }); b.set(D('conversations', k), { a: x, b: y, par: c, clePar: octets(p.publique), cleAutre: octets(a.cle), ouverte: false, fin: fin() }); await poserMessage(b, k, c, cle, { t, nom, objets: objetsPropres(objets), du, au }); for (const q of [x, y]) b.set(D('pretBoites', q, 'fils', k), { le: serverTimestamp() });
      await cles.garder(`fil|${k}`, p); try { await b.commit(); } catch (e) { await cles.oublier(`fil|${k}`); throw e; } return k;
    },
    // `piece` : une proposition ou une signature d'accord (accord.js), chiffrée comme le reste.
    repondre: async (k, texte, piece = null) => { const c = await exige(), t = propre(texte), { cle, autre, x } = await secret(k, c), b = writeBatch(db); b.update(D('conversations', k), { fin: fin(), ouverte: x.ouverte || x.par !== c }); await poserMessage(b, k, c, cle, piece ? { t, piece } : { t }); b.set(D('pretBoites', autre, 'fils', k), { le: serverTimestamp() }); await b.commit(); },
    // En direct. Un message illisible ou choquant reste à sa place, caché : la personne décide de le voir ou de le signaler.
    suivre: async (k, vu, rate = () => {}) => { const c = await exige(), { cle, code, autre } = await secret(k, c); let tour = 0; return onSnapshot(query(collection(db, 'conversations', k, 'messages'), orderBy('le', 'desc'), limit(100)), async r => { const n = ++tour, l = await Promise.all(r.docs.map(async d => { const y = d.data({ serverTimestamps: 'estimate' }), base = { id: d.id, moi: y.de === c, le: y.le.toMillis() }; try { const z = await ouvrirTexte(cle, lieu(k, d.id, y.de), y.corps.toUint8Array()); return { ...base, texte: String(z.t).slice(0, TEXTE_MAX), nom: z.nom, objets: objetsPropres(z.objets), du: z.du, au: z.au, piece: z.piece && typeof z.piece === 'object' ? z.piece : null, cache: y.de !== c && choquant(z.t) }; } catch { return { ...base, illisible: true }; } })); if (n === tour) vu({ messages: l.reverse(), code, autre }); }, rate); },
    // Un prêt en cours garde sa conversation ouverte jusqu'au retour.
    prolonger: async k => { const d = await getDoc(D('conversations', k)); if (d.exists() && d.data().fin.toMillis() > Date.now() && d.data().fin.toMillis() < Date.now() + DUREE / 2) await updateDoc(d.ref, { fin: fin() }); },
    // Montrer son profil lève l'anonymat envers cette seule personne. Les règles du serveur refusent le compte d'un autre.
    montrer: async k => setDoc(D('conversations', k, 'profils', await exige()), { uid: moi() }),
    // Qui s'est montré : { mien, sien }, `sien` étant le compte de l'autre.
    profils: async (k, vu, rate = () => {}) => { const c = await exige(); return onSnapshot(collection(db, 'conversations', k, 'profils'), r => vu({ mien: r.docs.some(d => d.id === c), sien: r.docs.find(d => d.id !== c)?.data().uid ?? null }), rate); },
    liste: async () => { const c = await carnet(); if (!c) return []; const r = enLigne(await getDocs(query(collection(db, 'pretBoites', c, 'fils'), limit(50)))); return r.docs.map(d => ({ id: d.id, autre: d.id.split('_').find(x => x !== c), le: d.data().le.toMillis() })).sort((a, b) => b.le - a.le); },
    // Effacée pour les deux : messages d'abord, puis la conversation.
    effacer: async k => { const c = await exige(); for (;;) { const r = await getDocs(query(collection(db, 'conversations', k, 'messages'), limit(100))).catch(e => { if (e.code === 'permission-denied') return { docs: [] }; throw e; }); if (!r.docs.length) break; const b = writeBatch(db); r.docs.forEach(d => b.delete(d.ref)); await b.commit(); } for (const q of k.split('_')) await deleteDoc(D('conversations', k, 'profils', q)).catch(e => { if (e.code !== 'permission-denied') throw e; }); await deleteDoc(D('conversations', k)).catch(e => { if (e.code !== 'permission-denied') throw e; }); await deleteDoc(D('pretBoites', c, 'fils', k)); await cles.oublier(`fil|${k}`); },
  };
  // Bloquer retire aussi le profil montré à cette personne.
  const bloquer = async autre => { const c = await exige(); await setDoc(D('bloques', c, 'qui', autre), { le: serverTimestamp() }); await deleteDoc(D('conversations', filDe(c, autre), 'profils', c)).catch(e => { if (e.code !== 'permission-denied') throw e; }); }, debloquer = async autre => deleteDoc(D('bloques', await exige(), 'qui', autre));
  const bloques = async () => { const c = await carnet(); return c ? (await getDocs(collection(db, 'bloques', c, 'qui'))).docs.map(d => d.id) : []; };
  // Les messages joints le sont par choix, et fermés avec la clé de la modération : une fuite ne les montre pas.
  // Rend `false` si des messages étaient à joindre et n'ont pas pu l'être : pas encore de clé de modération.
  const cleModeration = async () => { if (moderation) return moderation; const d = await getDoc(D('moderation', 'cle')); return d.exists() ? d.data().cle.toUint8Array() : null; };
  const signaler = async (autre, motif, messages = []) => { const c = await exige(), id = `${c}_${autre}`, k = messages.length ? await cleModeration() : null; await setDoc(D('signalements', id), { par: c, vise: autre, motif, decision: '', corps: k ? octets(await sceller(k, id, { messages: messages.slice(-20).map(({ moi: m, texte, le }) => ({ moi: m, texte, le })) })) : null, le: serverTimestamp() }); await bloquer(autre); return !messages.length || !!k; };
  // Ce que mon signalement est devenu : '' en attente, 'exclu', 'sans', ou null s'il n'y en a pas.
  const reponse = async autre => { const c = await exige(), d = await getDoc(D('signalements', `${c}_${autre}`)); return d.exists() ? d.data().decision ?? '' : null; };
  // Exclu du prêt : la raison et la date, pour pouvoir contester.
  const exclu = async () => { const d = await getDoc(D('pretBannis', moi())); return d.exists() ? { motif: d.data().motif || '', le: d.data().le?.toMillis() || null } : null; };
  // Conversations dépassées : effacées à l'ouverture suivante de l'app, par l'une ou l'autre des deux personnes. Le serveur ne sait pas le faire seul sans formule payante.
  const menage = async () => { for (const f of await fil.liste()) { const d = await getDoc(D('conversations', f.id)).catch(e => (e.code === 'permission-denied' ? null : undefined)); if (d === undefined) continue; if (!d?.exists() || d.data().fin.toMillis() < Date.now()) await fil.effacer(f.id); } };
  // Tout ce que le prêt sait de moi, sauf les signalements : ils protègent les autres et sont effacés par la modération.
  const effacer = async () => { const c = await carnet(); if (!c) return; await deleteDoc(D('annonces', c)); for (const f of await fil.liste()) await fil.effacer(f.id); for (const d of (await getDocs(collection(db, 'bloques', c, 'qui'))).docs) await deleteDoc(d.ref); const b = writeBatch(db); b.delete(D('carnets', c)); b.delete(D('pretComptes', moi())); await b.commit(); await cles.oublier(`moi|${c}`); };
  return { carnet, activer, annonce, fil, bloquer, debloquer, bloques, signaler, reponse, exclu, menage, effacer };
}
