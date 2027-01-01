// La modération, pour la seule personne inscrite à la main dans moderateurs/{uid} : lire les signalements, exclure, rétablir. Les droits sont dans firestore.rules.
// Les messages joints sont fermés avec une clé née sur son téléphone : ni Firebase, ni une fuite ne les montrent.
import { Bytes, collection, deleteDoc, doc, getDoc, getDocs, limit, orderBy, query, serverTimestamp, setDoc, updateDoc, where, writeBatch } from 'firebase/firestore';
import { desceller, nouvellePaire, trousseauPret } from './pret-coffre.js';
import { modererFeed } from './feed-serveur.js';
import { modererParcours } from './parcours-serveur.js';
const GARDE = 180 * 864e5, pareil = (a, b) => !!a && !!b && String(a) === String(b);
export function ouvrirModeration({ db, auth, cles = trousseauPret() }) {
  const D = (...x) => doc(db, ...x), moi = () => auth.currentUser?.uid || '', ici = () => `modo|${moi()}`, date = x => x?.toMillis?.() ?? null, carte = modererParcours(db), fil = modererFeed(db);
  const publique = async () => { const d = await getDoc(D('moderation', 'cle')); return d.exists() ? d.data().cle.toUint8Array() : null; };
  const suisJe = async () => !!moi() && (await getDoc(D('moderateurs', moi()))).exists();
  // 'ici' : ce téléphone ouvre les messages joints ; 'ailleurs' : la clé est sur un autre ; 'aucune' : pas encore créée.
  const etatCle = async () => { const [p, k] = await Promise.all([publique(), cles.lire(ici())]); return !p ? 'aucune' : pareil(k?.publique, p) ? 'ici' : 'ailleurs'; };
  const creerCle = async () => { const p = await nouvellePaire(); await cles.garder(ici(), p); await setDoc(D('moderation', 'cle'), { cle: Bytes.fromUint8Array(p.publique), le: serverTimestamp() }); };
  const joints = async (id, corps) => { if (!corps) return null; const k = await cles.lire(ici()); try { return (await desceller(k.privee, k.publique, id, corps.toUint8Array())).messages; } catch { return 'illisible'; } };
  const liste = async () => {
    const [a, b] = await Promise.all([getDocs(query(collection(db, 'signalements'), where('decision', '==', ''), limit(50))), getDocs(query(collection(db, 'profilsSignales'), limit(50)))]);
    const l = [...await Promise.all(a.docs.map(async d => { const x = d.data(); return { genre: 'pret', id: d.id, vise: x.vise, motif: x.motif, le: date(x.le), messages: await joints(d.id, x.corps) }; })), ...b.docs.map(d => { const x = d.data(); return { genre: 'profil', id: d.id, vise: x.vise, motif: x.motif, le: date(x.le), messages: null }; }), ...await carte.liste(), ...await fil.liste()];
    return l.sort((x, y) => y.le - x.le);
  };
  const combien = async () => { const [a, b] = await Promise.all([getDocs(query(collection(db, 'signalements'), where('decision', '==', ''), limit(50))), getDocs(query(collection(db, 'profilsSignales'), limit(50)))]); return a.size + b.size + await carte.combien() + await fil.combien(); };
  // La réponse reste lisible par la personne qui a signalé ; les messages joints, eux, disparaissent tout de suite.
  const repondre = (id, decision) => updateDoc(D('signalements', id), { decision, corps: null });
  const classer = s => (['post', 'commentaire'].includes(s.genre) ? fil.classer(s) : s.genre === 'parcours' ? carte.classer(s) : s.genre === 'pret' ? repondre(s.id, 'sans') : deleteDoc(D('profilsSignales', s.id)));
  // Tous les signalements en attente contre la même personne reçoivent la même réponse.
  const memes = async (nom, s) => (await getDocs(query(collection(db, nom), where('vise', '==', s.vise), limit(50)))).docs;
  const exclurePret = async s => {
    const c = await getDoc(D('carnets', s.vise)); if (c.exists()) { const b = writeBatch(db); b.set(D('pretBannis', c.data().uid), { motif: s.motif, le: serverTimestamp() }); b.delete(D('annonces', s.vise)); await b.commit(); }
    for (const d of await memes('signalements', s)) if (!d.data().decision) await repondre(d.id, 'exclu'); return c.exists();
  };
  const retirerPhoto = async s => { const b = writeBatch(db); b.set(D('exclus', s.vise), { motif: s.motif, le: serverTimestamp() }); b.delete(D('publics', s.vise)); await b.commit(); await finirProfil(s); };
  // La place du pseudo reste occupée : personne ne pourra le reprendre. Sa boîte de réception disparaît avec lui.
  const retirerPseudo = async s => { const d = await getDoc(D('identites', s.vise)); if (d.exists()) { const b = writeBatch(db); b.delete(d.ref); if (d.data().boite) b.delete(D('boites', d.data().boite)); await b.commit(); } await carte.retirerDe(s.vise); await finirProfil(s); };
  const finirProfil = async s => { for (const d of await memes('profilsSignales', s)) await deleteDoc(d.ref); };
  const exclus = async () => (await Promise.all(['pretBannis', 'exclus'].map(async nom => (await getDocs(query(collection(db, nom), limit(100)))).docs.map(d => ({ nom, uid: d.id, motif: d.data().motif || '', le: date(d.data().le) }))))).flat().sort((a, b) => b.le - a.le);
  const retablir = x => deleteDoc(D(x.nom, x.uid));
  // Les réponses de plus de six mois ne servent plus à personne.
  const menage = async () => { for (const d of (await getDocs(query(collection(db, 'signalements'), orderBy('le'), limit(50)))).docs) if (d.data().decision && date(d.data().le) < Date.now() - GARDE) await deleteDoc(d.ref); };
  // Ma photo retirée par la modération : la raison et la date.
  const photoExclue = async () => { const d = await getDoc(D('exclus', moi())); return d.exists() ? { motif: d.data().motif || '', le: date(d.data().le) } : null; };
  return { photoExclue, suisJe, etatCle, creerCle, liste, combien, classer, exclurePret, retirerPhoto, retirerPseudo, retirerParcours: carte.retirer, retirerPost: fil.retirer, photoPost: fil.photo, exclus, retablir, menage };
}
