// Les défis communs chez Firebase. Dans communs/{id} : ce qu'on compte et l'objectif ; dans membres/{compte} : un pseudo et un total. Ni lieu, ni tracé, ni date d'activité. Les droits sont dans firestore.rules.
import { collection, deleteDoc, doc, getDocs, limit, query, serverTimestamp, setDoc, updateDoc, writeBatch } from 'firebase/firestore';
import { communSain, MAX_MEMBRES } from './communs.js';
import { nouvelId } from './groupe.js';
const clair = t => Object.assign(new Error(t), { clair: true });
export function ouvrirCommuns({ db, moi, lireSimple, outils: { B, maBoite } }) {
  const C = id => doc(db, 'communs', id), M = (id, uid = moi()) => doc(db, 'communs', id, 'membres', uid), exige = async () => { const x = await maBoite(); if (!x) throw clair('Choisis d’abord ton pseudo.'); return x; };
  const part = (x, p) => ({ de: x.pseudo, b: x.boite, an: p.an, debut: p.debut, v: p.v, le: serverTimestamp() }), refuse = e => { if (e.code !== 'permission-denied') throw e; return null; };
  const communs = {
    creer: async (choix, but, p) => { const x = await exige(), id = nouvelId(), w = writeBatch(db); w.set(C(id), { choix, but, le: serverTimestamp() }); w.set(M(id), part(x, p)); w.set(B(x.boite, 'defis', id), { de: x.pseudo, par: x.boite, oui: true, le: serverTimestamp() }); await w.commit(); return id; },
    // Faux : déjà invité, ou plus ami.
    inviter: async (id, b) => { const x = await exige(); try { await setDoc(B(b, 'defis', id), { de: x.pseudo, par: x.boite, oui: false, le: serverTimestamp() }); return true; } catch (e) { refuse(e); return false; } },
    // Ceux que j'ai rejoints, et ceux où l'on m'invite.
    liste: async () => {
      const x = await maBoite(); if (!x) return null; const l = (await getDocs(query(collection(B(x.boite), 'defis'), limit(20)))).docs;
      const tout = (await Promise.all(l.map(async d => {
        const { de, oui } = d.data(), [c, m] = await Promise.all([lireSimple(`communs/${d.id}`).catch(refuse), getDocs(query(collection(C(d.id), 'membres'), limit(MAX_MEMBRES))).catch(refuse)]); if (!c?.exists() || !m) return null;
        const { choix, but } = c.data(), y = { id: d.id, de, oui, choix, but: Number(but), membres: m.docs.map(z => { const q = z.data(); return { uid: z.id, de: q.de, b: q.b, an: q.an, debut: q.debut, v: q.v }; }) }; return communSain(y) ? y : null;
      }))).filter(Boolean); return { moi: x.boite, l: tout.filter(c => c.oui), invites: tout.filter(c => !c.oui) };
    },
    rejoindre: async (id, p) => { const x = await exige(), w = writeBatch(db); w.set(M(id), part(x, p)); w.update(B(x.boite, 'defis', id), { oui: true }); await w.commit(); },
    noter: async (id, p) => { const x = await exige(); await updateDoc(M(id), part(x, p)); },
    refuser: async id => { const x = await exige(); await deleteDoc(B(x.boite, 'defis', id)); },
    quitter: async id => { const x = await exige(), w = writeBatch(db); w.delete(M(id)); w.delete(B(x.boite, 'defis', id)); await w.commit(); },
  };
  // Avant d'effacer un compte : ma place dans chaque défi, et mes invitations.
  const vider = async a => { const l = (await getDocs(query(collection(B(a), 'defis'), limit(20)))).docs; for (const d of l) { const w = writeBatch(db); w.delete(M(d.id)); w.delete(d.ref); await w.commit(); } if (l.length === 20) await vider(a); };
  return { communs, vider };
}
