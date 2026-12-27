// Comptes, groupes et positions, chez Firebase. Chargé seulement quand on s'en sert. Les droits sont dans firestore.rules, jamais ici.
import { deleteApp, initializeApp } from 'firebase/app';
import { browserLocalPersistence, connectAuthEmulator, createUserWithEmailAndPassword, deleteUser, EmailAuthProvider, indexedDBLocalPersistence, initializeAuth, inMemoryPersistence, onAuthStateChanged, reauthenticateWithCredential, sendPasswordResetEmail, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { Bytes, collection, connectFirestoreEmulator, deleteDoc, doc, getDoc, getDocs, initializeFirestore, onSnapshot, query, serverTimestamp, setDoc, Timestamp, updateDoc, where, writeBatch } from 'firebase/firestore';
import { finPrevue, nouveauCode, nouvelId, resumer } from './groupe.js';
import { jourDe } from './calendrier.js';
import { profilPropre, rythmeConseille, VIDE } from './profil.js';

const MESSAGES = { 'auth/email-already-in-use': 'Un compte existe déjà avec cette adresse. Connecte-toi.', 'auth/invalid-email': 'Cette adresse e-mail n’est pas valable.', 'auth/weak-password': 'Mot de passe trop court : 8 caractères au moins.', 'auth/password-does-not-meet-requirements': 'Mot de passe trop simple. Allonge-le.', 'auth/invalid-credential': 'Adresse ou mot de passe incorrect.', 'auth/wrong-password': 'Adresse ou mot de passe incorrect.', 'auth/user-not-found': 'Adresse ou mot de passe incorrect.', 'auth/too-many-requests': 'Trop d’essais. Attends quelques minutes.', 'auth/network-request-failed': 'Pas de réseau. Réessaie plus tard.', unavailable: 'Pas de réseau. Réessaie plus tard.', 'permission-denied': 'Accès refusé : le lien a peut-être expiré, ou le partage est coupé.', 'resource-exhausted': 'Le service gratuit a atteint sa limite du jour. Le partage reprendra demain.' };
export const enClair = e => MESSAGES[e?.code] || (e?.clair ? e.message : 'Le service ne répond pas. Réessaie plus tard.');
const clair = texte => Object.assign(new Error(texte), { clair: true });

// Le séjour complet est compressé quand le téléphone sait le faire.
const passer = async (octets, flux) => new Uint8Array(await new Response(new Blob([octets]).stream().pipeThrough(flux)).arrayBuffer());
async function emballer(x) { const brut = new TextEncoder().encode(JSON.stringify(x)); return globalThis.CompressionStream ? { gz: true, octets: await passer(brut, new CompressionStream('gzip')) } : { gz: false, octets: brut }; }
async function deballer({ gz, donnees }) { const o = donnees.toUint8Array(); if (gz && !globalThis.DecompressionStream) throw clair('Ton navigateur est trop ancien pour ouvrir ce séjour. Mets-le à jour.'); return JSON.parse(new TextDecoder().decode(gz ? await passer(o, new DecompressionStream('gzip')) : o)); }
const LIMITE = 950000;

export function ouvrirServeur(config, { essai = '', nom = '[DEFAULT]' } = {}) {
  const app = initializeApp(config, nom), auth = initializeAuth(app, { persistence: globalThis.indexedDB ? [indexedDBLocalPersistence, browserLocalPersistence] : inMemoryPersistence }), db = initializeFirestore(app, {});
  if (essai) { connectAuthEmulator(auth, `http://${essai}:9099`, { disableWarnings: true }); connectFirestoreEmulator(db, essai, 8085); }
  const moi = () => { if (!auth.currentUser) throw clair('Connecte-toi d’abord.'); return auth.currentUser.uid; }, G = (id, ...x) => doc(db, 'groupes', id, ...x);
  const date = t => t?.toMillis?.() ?? null;

  // ---- Compte et profil ----
  const lireProfil = async () => { const d = await getDoc(doc(db, 'profils', moi())); return d.exists() ? profilPropre(d.data()) : null; };
  const ecrireProfil = async p => { const x = profilPropre(p); if (!x.prenom) throw clair('Il manque ton prénom.'); await setDoc(doc(db, 'profils', moi()), { ...x, maj: serverTimestamp() }); return x; };
  const noterGroupe = async (id, dedans) => { const p = await lireProfil(); if (!p) return; await ecrireProfil({ ...p, groupes: dedans ? [...p.groupes, id] : p.groupes.filter(g => g !== id) }); };
  const compte = {
    suivre: f => onAuthStateChanged(auth, u => f(u ? { uid: u.uid, email: u.email } : null)),
    inscrire: async (email, passe, profil) => { const p = profilPropre(profil); if (!p.prenom) throw clair('Il manque ton prénom.'); if (passe.length < 8) throw Object.assign(new Error(), { code: 'auth/weak-password' }); await createUserWithEmailAndPassword(auth, email.trim(), passe); return ecrireProfil({ ...VIDE, ...p }); },
    connecter: (email, passe) => signInWithEmailAndPassword(auth, email.trim(), passe),
    deconnecter: () => signOut(auth),
    // Même réponse, que l'adresse soit connue ou non : on ne révèle pas qui a un compte.
    oublie: async email => { try { await sendPasswordResetEmail(auth, email.trim()); } catch (e) { if (e.code !== 'auth/user-not-found') throw e; } },
    lireProfil, ecrireProfil,
    // Tout part : groupes créés, présence dans les autres, positions, profil, puis le compte.
    supprimer: async passe => {
      const u = auth.currentUser; moi(); await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, passe)); const p = await lireProfil();
      for (const id of p?.groupes || []) { const g = await getDoc(G(id)).catch(() => null); if (!g?.exists()) continue; await (g.data().chef === u.uid ? groupe.terminer(id, false) : groupe.quitter(id, false)); }
      await deleteDoc(doc(db, 'profils', u.uid)); await deleteUser(u);
    },
  };

  // ---- Groupe ----
  const lirePosition = d => { const x = d.data({ serverTimestamps: 'estimate' }); return { uid: d.id, prenom: x.prenom, p: [x.lon, x.lat], alt: x.alt, precision: x.precision, quand: date(x.quand), recu: date(x.recu), jour: x.jour, km: x.km, hors: x.hors, proches: x.proches, fil: x.fil }; };
  const lireGroupe = d => { const x = d.data(); return { id: d.id, nom: x.nom, chef: x.chef, proches: x.proches, debut: x.debut, fin: date(x.fin), jours: x.jours, trace: x.trace }; };
  const fiche = (p, code) => ({ prenom: p.prenom, rythme: rythmeConseille(p.sport) || 4, code, depuis: serverTimestamp() });
  const groupe = {
    // `sejour` : l'enregistrement complet, avec la seule proposition partagée.
    creer: async (sejour, { proches = false } = {}) => {
      const uid = moi(), p = await lireProfil(); if (!p) throw clair('Complète d’abord ton profil.'); const t = sejour.props[0], d = sejour.criteres.date || '', id = nouvelId(), code = nouveauCode(), r = resumer(t, d);
      let e = await emballer(sejour); if (e.octets.length > LIMITE) { const { planB, autour, photos, ...leger } = t; e = await emballer({ ...sejour, props: [leger] }); } if (e.octets.length > LIMITE || r.trace.length > 2e5) throw clair('Ce séjour est trop long pour être partagé.');
      const b = writeBatch(db); b.set(G(id), { nom: (t.nom || sejour.nom || 'Séjour').slice(0, 80), chef: uid, proches, debut: d, fin: Timestamp.fromDate(finPrevue(d, jourDe(t, t.etapes.length - 1) + 1)), jours: r.jours, trace: r.trace, cree: serverTimestamp() });
      b.set(G(id, 'prive', 'acces'), { code }); b.set(G(id, 'prive', 'sejour'), { gz: e.gz, donnees: Bytes.fromUint8Array(e.octets) }); b.set(G(id, 'membres', uid), fiche(p, code)); await b.commit(); await noterGroupe(id, true); return { id, code };
    },
    rejoindre: async (id, code) => { const uid = moi(), p = await lireProfil(); if (!p) throw clair('Complète d’abord ton profil.'); const deja = await getDoc(G(id, 'membres', uid)).catch(() => null); if (!deja?.exists()) await setDoc(G(id, 'membres', uid), fiche(p, code)); await noterGroupe(id, true); return lireGroupe(await getDoc(G(id))); },
    lire: async id => lireGroupe(await getDoc(G(id))),
    code: async id => (await getDoc(G(id, 'prive', 'acces'))).data().code,
    sejour: async id => deballer((await getDoc(G(id, 'prive', 'sejour'))).data()),
    ouvrirAuxProches: (id, oui) => updateDoc(G(id), { proches: oui }),
    // Une personne retirée connaît l'ancien code : il change aussitôt.
    retirer: async (id, uid) => { const b = writeBatch(db); b.delete(G(id, 'membres', uid)); b.delete(G(id, 'positions', uid)); b.set(G(id, 'prive', 'acces'), { code: nouveauCode() }); await b.commit(); },
    quitter: async (id, noter = true) => { const uid = moi(), b = writeBatch(db); b.delete(G(id, 'positions', uid)); b.delete(G(id, 'membres', uid)); await b.commit(); if (noter) await noterGroupe(id, false); },
    // Les positions d'abord : si le réseau coupe au milieu, plus rien ne reste visible.
    terminer: async (id, noter = true) => { moi(); await updateDoc(G(id), { proches: false }); for (const s of ['positions', 'membres']) { const l = (await getDocs(collection(db, 'groupes', id, s))).docs; const b = writeBatch(db); l.filter(d => d.id !== auth.currentUser.uid || s !== 'membres').forEach(d => b.delete(d.ref)); await b.commit(); } const b = writeBatch(db); for (const s of ['acces', 'sejour']) b.delete(G(id, 'prive', s)); b.delete(G(id, 'membres', auth.currentUser.uid)); b.delete(G(id)); await b.commit(); if (noter) await noterGroupe(id, false); },
    // En direct. Un proche ne demande que les positions ouvertes aux proches, les autres lui sont interdites.
    suivre: (id, vu, { invite = false } = {}) => {
      const e = { groupe: null, membres: [], positions: [], erreur: null, enLigne: false }, dire = x => { Object.assign(e, x); vu({ ...e }); }, rate = x => dire({ erreur: enClair(x) }), P = collection(db, 'groupes', id, 'positions');
      const l = [onSnapshot(G(id), { includeMetadataChanges: true }, d => (d.exists() ? dire({ groupe: lireGroupe(d), enLigne: !d.metadata.fromCache, erreur: null }) : d.metadata.fromCache ? null : dire({ groupe: null, erreur: 'Ce partage est terminé.' })), rate), onSnapshot(invite ? query(P, where('proches', '==', true)) : P, s => dire({ positions: s.docs.map(lirePosition) }), rate)];
      if (!invite) l.push(onSnapshot(collection(db, 'groupes', id, 'membres'), s => dire({ membres: s.docs.map(d => ({ uid: d.id, prenom: d.data().prenom, rythme: d.data().rythme })) }), rate)); return () => l.forEach(f => f());
    },
    envoyer: (id, x) => setDoc(G(id, 'positions', moi()), { prenom: x.prenom, lat: x.p[1], lon: x.p[0], alt: x.alt == null ? null : Math.round(x.alt), precision: Math.round(x.precision || 0), quand: Timestamp.fromMillis(x.quand), recu: serverTimestamp(), proches: !!x.proches, jour: x.jour ?? null, km: x.km ?? null, hors: !!x.hors, fil: x.fil || '' }),
    effacer: id => deleteDoc(G(id, 'positions', moi())),
  };
  return { compte, groupe, fermer: () => deleteApp(app) };
}
