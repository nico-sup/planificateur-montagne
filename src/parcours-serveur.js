// La carte des itinéraires partagés. Les droits sont dans firestore.rules. Qui a publié quoi reste dans un document à part, que seul l'auteur lit.
import { collection, deleteDoc, doc, getDoc, getDocs, limit, query, runTransaction, serverTimestamp, setDoc, updateDoc, where, writeBatch } from 'firebase/firestore';
import { nouvelId } from './groupe.js';
import { LIMITE, lireParcours, MOTIFS, noteValable } from './parcours.js';
const clair = t => Object.assign(new Error(t), { clair: true });
export function ouvrirParcours({ db, moi, monPseudo, attendre }) {
  const D = (...x) => doc(db, ...x), P = id => D('parcours', id), A = id => D('parcoursAuteurs', id), N = id => D('parcoursNotes', `${moi()}_${id}`), pseudo = async () => { const p = await monPseudo(); if (!p) throw clair('Choisis d’abord ton pseudo.'); return p; };
  const miens = async uid => (await getDocs(query(collection(db, 'parcoursAuteurs'), where('uid', '==', uid)))).docs;
  const parcours = {
    publier: async (x, note) => {
      const de = await pseudo(), id = nouvelId(), b = writeBatch(db); b.set(P(id), { ...x, pseudo: de, total: note, nb: 1 }); b.set(A(id), { uid: moi(), le: serverTimestamp() }); b.set(N(id), { par: moi(), id, n: note }); b.set(D('envois', moi()), { dernier: serverTimestamp() });
      try { await b.commit(); } catch (e) { if (e.code === 'permission-denied') throw clair('Le partage n’est pas passé. Attends une minute, puis réessaie.'); throw e; } return id;
    },
    // Ce que l'auteur a écrit, et le tracé seulement s'il a choisi une autre distance cachée. Les notes des autres restent.
    modifier: async (id, { nom, texte, tags, trace, cases, cache }, aussiTrace = false) => updateDoc(P(id), { nom, texte, tags, ...(aussiTrace ? { trace, cases, cache } : {}), pseudo: await pseudo() }),
    retirer: async id => { const b = writeBatch(db); b.delete(P(id)); b.delete(A(id)); b.delete(N(id)); await b.commit(); },
    // 'la', 'parti', ou le motif si la modération l'a retiré.
    etat: async id => { const [p, a] = await Promise.all([getDoc(P(id)), getDoc(A(id)).catch(e => { if (e.code === 'permission-denied') return null; throw e; })]); return p.exists() ? 'la' : a?.exists() && a.data().retire ? a.data().retire : 'parti'; },
    autour: async cases => { await attendre(); moi(); // app rouverte à l'instant : la session se relit d'abord ; sans compte, le message le dit
      return (await getDocs(query(collection(db, 'parcours'), where('cases', 'array-contains-any', cases), limit(LIMITE)))).docs.map(d => lireParcours(d.id, d.data())).filter(Boolean); },
    // Ce qu'une personne à qui je suis abonné a choisi de partager.
    de: async pseudo => { await attendre(); moi(); return (await getDocs(query(collection(db, 'parcours'), where('pseudo', '==', pseudo), limit(LIMITE)))).docs.map(d => lireParcours(d.id, d.data())).filter(Boolean); },
    maNote: async id => { const d = await getDoc(N(id)); return d.exists() ? d.data().n : null; },
    // Une note par personne. La moyenne et la note changent ensemble, ou pas du tout. `null` : je retire la mienne.
    noter: async (id, n) => {
      if (n !== null && !noteValable(n)) throw clair('Choisis de 1 à 5 étoiles.'); if (n !== null) await pseudo();
      return runTransaction(db, async t => {
        const [p, a] = [await t.get(P(id)), await t.get(N(id))], avant = a.exists() ? a.data().n : null; if (!p.exists()) { if (n === null) { if (a.exists()) t.delete(N(id)); return null; } throw clair('Cet itinéraire n’est plus partagé.'); }
        const total = p.data().total + (n || 0) - (avant || 0), nb = p.data().nb + (n ? 1 : 0) - (avant ? 1 : 0); if (n !== avant) { if (n === null) t.delete(N(id)); else t.set(N(id), { par: moi(), id, n }); t.update(P(id), { total, nb }); } return { moyenne: nb ? total / nb : 0, nb };
      });
    },
    signaler: async (id, motif) => { if (!MOTIFS.some(([k]) => k === motif)) throw clair('Choisis un motif.'); const d = D('parcoursSignales', `${moi()}_${id}`); if (!(await getDoc(d)).exists()) await setDoc(d, { par: moi(), vise: id, motif, le: serverTimestamp() }); },
  };
  // Le pseudo affiché suit celui du compte.
  const renommer = async p => { for (const d of await miens(moi())) await updateDoc(P(d.id), { pseudo: p }).catch(e => { if (!/not-found|permission-denied/.test(e.code)) throw e; }); };
  // Avant d'effacer un compte : ses itinéraires, puis les notes données aux autres.
  const vider = async () => { for (const d of await miens(moi())) await parcours.retirer(d.id); for (const d of (await getDocs(query(collection(db, 'parcoursNotes'), where('par', '==', moi())))).docs) await parcours.noter(d.data().id, null); };
  return { parcours, renommer, vider };
}
// Côté modération : ce qui est signalé, et le retrait. L'auteur en lira le motif.
export function modererParcours(db) {
  const D = (...x) => doc(db, ...x), signales = async () => (await getDocs(query(collection(db, 'parcoursSignales'), limit(50)))).docs;
  const enlever = async (id, motif) => { const b = writeBatch(db); b.delete(D('parcours', id)); b.update(D('parcoursAuteurs', id), { retire: motif }); await b.commit(); };
  const finir = async id => { for (const d of (await getDocs(query(collection(db, 'parcoursSignales'), where('vise', '==', id), limit(50)))).docs) await deleteDoc(d.ref); };
  return {
    combien: async () => (await signales()).length,
    liste: async () => Promise.all((await signales()).map(async d => { const x = d.data(), p = await getDoc(D('parcours', x.vise)), y = p.exists() ? p.data() : null; return { genre: 'parcours', id: d.id, vise: x.vise, motif: x.motif, le: x.le?.toMillis?.() ?? null, messages: null, parcours: y && { nom: y.nom, texte: y.texte, pseudo: y.pseudo } }; })),
    retirer: async s => { if (s.parcours) await enlever(s.vise, s.motif); await finir(s.vise); }, classer: s => deleteDoc(D('parcoursSignales', s.id)),
    // Un pseudo retiré ne reste pas affiché sur la carte.
    retirerDe: async uid => { for (const d of (await getDocs(query(collection(db, 'parcoursAuteurs'), where('uid', '==', uid)))).docs) if (!d.data().retire) await enlever(d.id, 'insulte').catch(() => {}); },
  };
}
