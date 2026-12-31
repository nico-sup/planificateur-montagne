// Les téléphones à prévenir. Un document par téléphone, nommé par le jeton d'Apple. L'envoi se fait dans functions/, les droits sont dans firestore.rules.
import { collection, deleteDoc, doc, getDocs, query, serverTimestamp, setDoc, where } from 'firebase/firestore';
export function ouvrirNotifs({ db, maBoite }) {
  const T = jeton => doc(db, 'telephones', jeton);
  return {
    // Rend faux sans pseudo : personne ne peut encore m'écrire.
    noter: async (jeton, { langue, choix }) => { const x = await maBoite(); if (!x) return false; await setDoc(T(jeton), { boite: x.boite, langue, choix, le: serverTimestamp() }); return true; },
    // Déjà effacé, ou repris par un autre compte sur ce téléphone : rien à faire.
    oublier: jeton => deleteDoc(T(jeton)).catch(e => { if (e.code !== 'permission-denied') throw e; }),
    vider: async b => { for (const d of (await getDocs(query(collection(db, 'telephones'), where('boite', '==', b)))).docs) await deleteDoc(d.ref); await deleteDoc(doc(db, 'avertis', b)); },
  };
}
