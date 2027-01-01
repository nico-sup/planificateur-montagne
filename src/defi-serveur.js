// Le défi montré sur le profil, et les « Bravo » entre amis. Le défi choisi, des jours, des nombres et des types, rien d'autre : ni lieu, ni tracé, ni heure. Les droits sont dans firestore.rules.
import { collection, deleteDoc, doc, getDocs, limit, query, serverTimestamp, setDoc, writeBatch } from 'firebase/firestore';
import { ecrireTypes, lirePublic } from './defi.js';
const FRAIS = 36 * 36e5;
export function ouvrirDefi({ db, moi, lireSimple, outils: { B, maBoite } }) {
  const D = uid => doc(db, 'publics', uid, 'defi', 'annee'), refuse = e => { if (e.code !== 'permission-denied') throw e; return null; };
  const defi = {
    montrer: r => setDoc(D(moi()), { an: r.an, jours: r.jours, types: ecrireTypes(r.types), total: r.total, choix: r.choix, but: r.but, ...(r.choix?.startsWith('perso:') ? { v: r.v, debut: r.debut } : {}) }),
    cacher: () => deleteDoc(D(moi())),
    // null : rien à voir, ou pas le droit.
    de: async uid => { const d = await lireSimple(`publics/${uid}/defi/annee`).catch(refuse); return d?.exists() ? lirePublic(d.data()) : null; },
    bravo: async b => { const x = await maBoite(); await setDoc(B(b, 'bravos', x.boite), { le: serverTimestamp() }); },
    // Ceux d'aujourd'hui et d'hier. Les plus vieux s'effacent en les lisant.
    bravos: async () => { const x = await maBoite(); if (!x) return []; const l = (await getDocs(query(collection(B(x.boite), 'bravos'), limit(50)))).docs, vieux = l.filter(d => Date.now() - (d.data().le?.toMillis?.() ?? 0) > FRAIS); if (vieux.length) { const w = writeBatch(db); vieux.forEach(d => w.delete(d.ref)); w.commit().catch(() => {}); } return l.filter(d => !vieux.includes(d)).map(d => d.id); },
  };
  // Avant d'effacer un compte : mon défi, les « Bravo » reçus, et ceux laissés chez mes amis.
  const vider = async a => { await defi.cacher(); const [m, l] = await Promise.all([getDocs(collection(B(a), 'miens')), getDocs(query(collection(B(a), 'bravos'), limit(50)))]), refs = [...l.docs.map(d => d.ref), ...m.docs.map(d => B(d.id, 'bravos', a))]; for (let i = 0; i < refs.length; i += 400) { const w = writeBatch(db); refs.slice(i, i + 400).forEach(r => w.delete(r)); await w.commit(); } };
  return { defi, vider };
}
