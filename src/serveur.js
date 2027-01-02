// Comptes, groupes et positions, chez Firebase. Chargé seulement quand on s'en sert. Les droits sont dans firestore.rules, jamais ici.
// Séjour, prénoms, allures et positions partent chiffrés (coffre.js) : le serveur ne sait que qui est dans quel groupe, et quand on écrit.
import { deleteApp, initializeApp } from 'firebase/app';
import { browserLocalPersistence, connectAuthEmulator, createUserWithEmailAndPassword, deleteUser, EmailAuthProvider, indexedDBLocalPersistence, initializeAuth, inMemoryPersistence, linkWithCredential, onAuthStateChanged, reauthenticateWithCredential, sendEmailVerification, sendPasswordResetEmail, signInAnonymously, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { Bytes, collection, connectFirestoreEmulator, deleteDoc, doc, getDoc, getDocs, initializeFirestore, onSnapshot, query, serverTimestamp, setDoc, Timestamp, updateDoc, where, writeBatch } from 'firebase/firestore';
import { finPrevue, nouveauCode, nouvelId, nouvelleCle, positionSaine, resumer } from './groupe.js';
import { estCle, fermer, fermerJson, ouvrir, ouvrirJson, trousseau, vers64, depuis64url } from './coffre.js';
import { faiblesse } from './profil.js';
import { ouvrirPret } from './pret-serveur.js';
import { ouvrirModeration } from './moderation-serveur.js';
import { allegerDuo, lireChoix } from './duo-garde.js';
import { ecrirePrises, lirePrises } from './sac.js';
import { ecrirePlus, lireAi, lirePlus } from './sac-groupe.js';
import { ouvrirEnvois } from './envoi-serveur.js';
import { ouvrirAmis } from './amis-serveur.js';
import { ouvrirCommuns } from './communs-serveur.js';
import { ouvrirDefi } from './defi-serveur.js';
import { ouvrirNotifs } from './notifs-serveur.js';
import { ouvrirFeed } from './feed-serveur.js';
import { ouvrirParcours } from './parcours-serveur.js';
import { ouvrirSauvegarde } from './sauvegarde-serveur.js';
import { goutsPropres, jpegNu, MOTIFS, pratiquesPropres } from './public.js';
import { nommer, souciPseudo } from './pseudo.js';
import { lireVoix, lireVote, resumeOption } from './vote.js';
import { jourDe } from './calendrier.js';
import { profilPropre, rythmeConseille, VIDE } from './profil.js';

const FERME = 'Le mode invité n’est pas encore ouvert sur le serveur. Crée un compte pour entrer.';
const MESSAGES = { 'auth/admin-restricted-operation': FERME, 'auth/operation-not-allowed': FERME, 'auth/credential-already-in-use': 'Un compte existe déjà avec cette adresse.', 'auth/email-already-in-use': 'Un compte existe déjà avec cette adresse. Connecte-toi.', 'auth/invalid-email': 'Cette adresse e-mail n’est pas valable.', 'auth/weak-password': 'Mot de passe trop court : 10 caractères au moins.', 'auth/password-does-not-meet-requirements': 'Mot de passe trop simple. Allonge-le.', 'auth/invalid-credential': 'Adresse ou mot de passe incorrect.', 'auth/wrong-password': 'Adresse ou mot de passe incorrect.', 'auth/user-not-found': 'Adresse ou mot de passe incorrect.', 'auth/too-many-requests': 'Trop d’essais. Attends quelques minutes.', 'auth/network-request-failed': 'Pas de réseau. Réessaie plus tard.', unavailable: 'Pas de réseau. Réessaie plus tard.', 'permission-denied': 'Accès refusé : le lien a peut-être expiré, ou le partage est coupé.', 'resource-exhausted': 'Le service gratuit a atteint sa limite du jour. Le partage reprendra demain.' };
export const enClair = e => MESSAGES[e?.code] || (e?.clair ? e.message : 'Le service ne répond pas. Réessaie plus tard.');
const clair = texte => Object.assign(new Error(texte), { clair: true });

// Le séjour complet est compressé quand le téléphone sait le faire.
const passer = async (octets, flux) => new Uint8Array(await new Response(new Blob([octets]).stream().pipeThrough(flux)).arrayBuffer());
async function emballer(x) { const brut = new TextEncoder().encode(JSON.stringify(x)); return globalThis.CompressionStream ? { gz: true, octets: await passer(brut, new CompressionStream('gzip')) } : { gz: false, octets: brut }; }
async function deballer(gz, o) { if (gz && !globalThis.DecompressionStream) throw clair('Ton navigateur est trop ancien pour ouvrir ce séjour. Mets-le à jour.'); return JSON.parse(new TextDecoder().decode(gz ? await passer(o, new DecompressionStream('gzip')) : o)); }
const LIMITE = 950000;

// Hors réseau, Firebase garde l'écriture et n'en dit rien : au bout de 15 s on le dit.
const presser = (p, delai = 15000) => { let m; return Promise.race([p, new Promise((_, non) => { m = setTimeout(() => non(Object.assign(new Error('hors réseau'), { code: 'unavailable' })), delai); })]).finally(() => clearTimeout(m)); };
// Envoyer ou recevoir un séjour entier prend du temps en montagne : ces trois-là ont leur propre patience.
const LONGS = { publier: 9e4, modifier: 9e4, photo: 6e4, tous: 3e4, supprimer: 6e4, creer: 9e4, courir: 6e4, liste: 3e4, rejoindre: 12e4, sejour: 2e5, porter: 6e4, equiper: 6e4, voter: 6e4, proposer: 9e4, envoyer: 9e4, ouvrir: 9e4, recus: 4e4, retenir: 9e4, effacer: 6e4, menage: 6e4 }, presserTout = o => Object.fromEntries(Object.entries(o).map(([k, f]) => [k, (...x) => presser(f(...x), LONGS[k])]));
// Safari garde parfois pour lui ce que Firebase envoie au fil de l'eau : là, on lui demande des réponses entières.
const safari = () => { const n = globalThis.navigator?.userAgent || ''; return /AppleWebKit/.test(n) && !/Chrome|Chromium|Android/.test(n); };
const poster1 = async (url, corps, entetes) => { const q = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...entetes }, body: JSON.stringify(corps) }); return { status: q.status, data: await q.json().catch(() => null) }; };

// `poster` : dans l'application, l'envoi passe par le téléphone, car Android ralentit le réseau de la page après 5 minutes écran éteint.
export function ouvrirServeur(config, { essai = '', nom = '[DEFAULT]', poster = poster1, cles = trousseau(), clesEnvois, sport = () => null } = {}) {
  const app = initializeApp(config, nom), auth = initializeAuth(app, { persistence: globalThis.indexedDB ? [indexedDBLocalPersistence, browserLocalPersistence] : inMemoryPersistence }), db = initializeFirestore(app, safari() ? { experimentalForceLongPolling: true } : {});
  auth.languageCode = 'fr';
  if (essai) { connectAuthEmulator(auth, `http://${essai}:9099`, { disableWarnings: true }); connectFirestoreEmulator(db, essai, 8085); }
  const moi = () => { if (!auth.currentUser) throw clair('Connecte-toi d’abord.'); return auth.currentUser.uid; }, G = (id, ...x) => doc(db, 'groupes', id, ...x);
  const date = t => t?.toMillis?.() ?? null;

  const pret = ouvrirPret({ db, auth }), moderation = ouvrirModeration({ db, auth });

  // ---- Compte et profil ----
  const lireProfil = async () => { const d = await getDoc(doc(db, 'profils', moi())); return d.exists() ? profilPropre(d.data()) : null; };
  // Taille, sexe et sport ne partent jamais : un nouveau profil les laisse vides, car les règles d'accès les attendent. Ce qu'un ancien compte y a laissé n'est pas touché.
  const ecrireProfil = async p => { const x = profilPropre(p); if (!x.prenom) throw clair('Il manque ton prénom.'); const d = doc(db, 'profils', moi()), y = { prenom: x.prenom, groupes: x.groupes, maj: serverTimestamp() }; await ((await getDoc(d)).exists() ? updateDoc(d, y) : setDoc(d, { ...VIDE, ...y })); return { prenom: x.prenom, groupes: x.groupes }; };
  const noterGroupe = async (id, dedans) => { const p = await lireProfil(); if (!p) return; await ecrireProfil({ ...p, groupes: dedans ? [...p.groupes, id] : p.groupes.filter(g => g !== id) }); };
  // ---- Pseudo ----
  // Deux écritures d'un coup, la place et son propriétaire. Les règles refusent tout si la place est prise, même à la même seconde.
  const refuse = e => { if (e.code === 'permission-denied') return null; throw e; }, pseudoDe = async uid => { const d = await lireSimple(`identites/${uid}`); return d.exists() ? d.data().pseudo : null; }, monPseudo = async () => { await auth.authStateReady(); return pseudoDe(moi()); }, pseudoLibre = async p => !(await lireSimple(`pseudos/@${p}`)).exists();
  const occuper = (p, boite) => ({ update: { name: `${RACINE}/pseudos/@${p}`, fields: { boite: v(boite) } }, updateTransforms: [{ fieldPath: 'depuis', setToServerValue: 'REQUEST_TIME' }] }), rendre = p => ({ delete: `${RACINE}/pseudos/@${p}` });
  async function choisirPseudo(p) {
    const s = souciPseudo(p); if (s) throw clair(s); const x = await lireSimple(`identites/${moi()}`), { pseudo: avant, boite: b } = x.exists() ? x.data() : {}; if (avant === p) return p; const neuve = b ? null : await naitre(), boite = b || neuve.boite;
    try { await insister(`${ORIGINE.base}/v1/${RACINE}:commit`, { writes: [occuper(p, boite), { update: { name: `${RACINE}/identites/${moi()}`, fields: { pseudo: v(p), boite: v(boite) } } }, ...(avant ? [rendre(avant)] : [neuve.ecriture])] }); }
    catch (e) { if (e.code !== 'permission-denied') throw e; if (await monPseudo() === p) return p; throw await pseudoLibre(p) ? clair('Ce pseudo n’a pas pu être réservé. Réessaie plus tard.') : Object.assign(clair(`@${p} vient d’être pris. Choisis-en un autre.`), { code: 'pris' }); } // une réponse perdue en route : il est peut-être déjà à moi
    if (avant) await presser(carte.renommer(p)).catch(() => {}); // ses itinéraires partagés portent le nouveau
    return p;
  }
  // ---- Profil visible ----
  // Pseudo, photo et activités, rien d'autre. La photo est dans le document lui-même : le stockage de fichiers de Firebase demande la formule payante.
  const publicDe = async uid => { const d = await lireSimple(`publics/${uid}`).catch(refuse); if (!d) return { activites: [], gouts: [], photo: null, prive: true }; if (!d.exists()) return null; const x = d.data(), photo = x.photo?.toUint8Array(); return { activites: pratiquesPropres(x.activites), gouts: goutsPropres(x.gouts), photo: photo && jpegNu(photo) ? photo : null }; };
  // `photo` ou `gouts` absents : ils ne changent pas. `null` : elle est supprimée.
  const montrer = async ({ activites, gouts, photo }) => { if (photo && !jpegNu(photo)) throw clair('Cette photo n’est pas utilisable.'); if (!await monPseudo()) throw clair('Choisis d’abord ton pseudo.'); const uid = moi(), deja = photo === undefined || gouts === undefined ? await publicDe(uid) : null, garde = photo === undefined ? deja?.photo ?? null : photo, g = goutsPropres(gouts ?? deja?.gouts), a = pratiquesPropres(activites);
    if (deja?.prive) throw clair('Ton profil n’a pas pu être relu. Réessaie plus tard.'); // sans quoi la photo serait effacée sans l'avoir demandé
    await setDoc(doc(db, 'publics', uid), { activites: a, gouts: g, photo: garde ? Bytes.fromUint8Array(garde) : null, maj: serverTimestamp() }); return { activites: a, gouts: g, photo: garde }; };
  // Une fois par personne. Signaler deux fois ne change rien : la première suffit, et on ne le dit pas comme une erreur.
  const signalerProfil = async (vise, motif) => { if (!MOTIFS.some(([k]) => k === motif)) throw clair('Choisis un motif.'); const chemin = `profilsSignales/${moi()}_${vise}`; try { await ecrireSimple(chemin, { par: moi(), vise, motif }, 'le'); } catch (e) { if (e.code !== 'permission-denied' || !(await lireSimple(chemin)).exists()) throw e; } };
  // Rendu avec le compte : quelqu'un d'autre pourra le prendre. Un serveur sans ces règles n'a rien à rendre.
  const rendrePseudo = async () => { const d = await lireSimple(`identites/${moi()}`).catch(refuse); if (!d?.exists()) return; const { pseudo: p, boite } = d.data(); await notifs.vider(boite).catch(refuse); await defis.vider(boite).catch(refuse); await ensemble.vider(boite).catch(refuse); await amities.vider(boite).catch(refuse); await vider(boite); await insister(`${ORIGINE.base}/v1/${RACINE}:commit`, { writes: [rendre(p), ...[`identites/${moi()}`, `boites/${boite}`, `envois/${moi()}`, `rythmes/${moi()}`].map(c => ({ delete: `${RACINE}/${c}` }))] }); };
  const qui = u => (u ? { uid: u.uid, email: u.email, sur: u.emailVerified, invite: u.isAnonymous } : null);
  const suivreCompte = f => onAuthStateChanged(auth, u => f(qui(u)));
  const compte = {
    // Sans profil : le compte d'abord, les questions ensuite (porte.js).
    inscrire: async (email, passe, profil = null) => { const p = profil && profilPropre(profil); if (p && !p.prenom) throw clair('Il manque ton prénom.'); const f = faiblesse(passe, email, p?.prenom); if (f) throw clair(f); await createUserWithEmailAndPassword(auth, email.trim(), passe); return p && ecrireProfil({ ...VIDE, ...p }); },
    // Invité : une identité au hasard, sans adresse ni mot de passe. Elle a les mêmes droits dans un groupe, et ne vit que sur ce téléphone.
    entrerInvite: async profil => { const p = profilPropre(profil); if (!p.prenom) throw clair('Il manque ton prénom.'); await auth.authStateReady(); if (auth.currentUser && !auth.currentUser.isAnonymous) await signOut(auth); if (!auth.currentUser) await signInAnonymously(auth); return ecrireProfil({ ...VIDE, ...p, groupes: (await lireProfil())?.groupes || [] }); },
    // L'invité prend un compte : même identité, donc mêmes groupes et mêmes séjours.
    garderInvite: async (email, passe) => { moi(); const f = faiblesse(passe, email, (await lireProfil())?.prenom); if (f) throw clair(f); await linkWithCredential(auth.currentUser, EmailAuthProvider.credential(email.trim(), passe)); jeton = null; await auth.currentUser.getIdToken(true); return qui(auth.currentUser); },
    connecter: (email, passe) => signInWithEmailAndPassword(auth, email.trim(), passe),
    // Un invité qui part ne pourra jamais revenir : ce qu'il a laissé sur le serveur part avec lui, si le réseau le permet.
    deconnecter: async () => { await auth.authStateReady(); if (auth.currentUser?.isAnonymous) await Promise.race([compte.supprimer(), new Promise(ok => setTimeout(ok, 4000))]).catch(() => {}); if (auth.currentUser) await signOut(auth); },
    // Même réponse, que l'adresse soit connue ou non : on ne révèle pas qui a un compte.
    oublie: async email => { try { await sendPasswordResetEmail(auth, email.trim()); } catch (e) { if (e.code !== 'auth/user-not-found') throw e; } },
    pseudoLibre, choisirPseudo, monPseudo, pseudoDe, publicDe, montrer, signalerProfil,
    lireProfil, ecrireProfil, qui: () => qui(auth.currentUser),
    // Une adresse confirmée est une adresse où le mot de passe oublié arrivera vraiment.
    confirmer: async () => { moi(); await sendEmailVerification(auth.currentUser); },
    confirmee: async () => { moi(); await auth.currentUser.reload(); return auth.currentUser.emailVerified; },
    // Tout part : groupes créés, présence dans les autres, positions, profil, puis le compte.
    supprimer: async passe => {
      const u = auth.currentUser; moi(); if (!u.isAnonymous) await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, passe)); const p = await lireProfil();
      await pret.effacer().catch(e => { if (e.code !== 'permission-denied') throw e; }); // règles du prêt pas encore en ligne : rien à effacer
      for (const id of p?.groupes || []) { const g = await getDoc(G(id)).catch(() => null); if (!g?.exists()) continue; await (g.data().chef === u.uid ? groupe.terminer(id, false) : groupe.quitter(id, false)); }
      await feedEntier.vider().catch(refuse); await deleteDoc(doc(db, 'publics', u.uid)).catch(refuse); await carte.vider().catch(refuse); await sauvegarde.effacer(u.uid).catch(refuse); await rendrePseudo(); await deleteDoc(doc(db, 'profils', u.uid)); // Un invité n'a pas de mot de passe à redonner : si son identité est trop ancienne pour être effacée, on la quitte, vide.
      try { await deleteUser(u); } catch (e) { if (!u.isAnonymous || e.code !== 'auth/requires-recent-login') throw e; await signOut(auth); }
    },
  };

  // ---- Groupe ----
  // Où se trouve chaque contenu chiffré : la clé seule ne suffit pas, il faut qu'il soit à sa place.
  const cleDe = id => { const c = cles.lire(id); if (!estCle(c)) throw clair('Ce téléphone n’a pas la clé de ce groupe. Rouvre le lien d’invitation ici.'); return c; }, lieuDe = { groupe: id => `${id}|groupe`, sejour: id => `${id}|sejour`, membre: (id, uid) => `${id}|membre|${uid}`, position: (id, uid) => `${id}|position|${uid}` }, boite = async (id, ou, x) => Bytes.fromUint8Array(await fermerJson(cleDe(id), ou, x)), lireBoite = (id, ou, b) => ouvrirJson(cleDe(id), ou, b.toUint8Array());
  // Illisible ou bancale : la position est ignorée, elle ne casse pas la carte des autres.
  const lirePosition = async (id, d) => { try { const b = d.data({ serverTimestamps: 'estimate' }), x = await lireBoite(id, lieuDe.position(id, d.id), b.corps), recu = date(b.recu); if (!positionSaine(x)) return null; return { uid: d.id, prenom: x.prenom, p: [x.lon, x.lat], alt: x.alt, precision: x.precision, quand: Math.min(x.quand, recu), recu, jour: x.jour, km: x.km, hors: !!x.hors, proches: b.proches, fil: x.fil, etat: x.etat, lance: x.lance ?? null, jourLance: x.jourLance ?? null, v: x.v ?? null, regarde: x.regarde ?? 0 }; } catch { return null; } };
  const lireMembre = async (id, d) => { try { const x = await lireBoite(id, lieuDe.membre(id, d.id), d.data().corps); return { uid: d.id, prenom: String(x.prenom || '?').slice(0, 30), rythme: x.rythme >= 2 && x.rythme <= 12 ? x.rythme : 4, sac: ecrirePrises(lirePrises(x.sac)), ai: lireAi(x.ai), plus: ecrirePlus(lirePlus(x.plus)), vote: lireVoix(x.vote), chemins: lireChoix(x.chemins) }; } catch { return { uid: d.id, prenom: 'Inconnu', rythme: NaN, vote: null }; } };
  const lireGroupe = async d => { const b = d.data(), x = await lireBoite(d.id, lieuDe.groupe(d.id), b.corps); return { id: d.id, nom: String(x.nom), chef: b.chef, proches: b.proches, debut: x.debut, fin: date(b.fin), jours: x.jours, trace: x.trace, vote: lireVote(x.vote), libre: ['rando', 'trail', 'skirando', 'skifond', 'raquettes', 'ferrata', 'alpi'].includes(x.libre) ? x.libre : null }; };
  const fiche = async (id, uid, p, code) => ({ corps: await boite(id, lieuDe.membre(id, uid), { prenom: p.prenom, rythme: rythmeConseille(sport() ?? p.sport) || 4 }), code, depuis: serverTimestamp() });
  // Un séjour trop lourd part sans ses à-côtés, que chaque téléphone sait retrouver.
  const alleger = s => { const { refuges, ...x } = s, { planB, autour, photos, risques, ...t } = s.props[0]; if (t.duo) t.duo = allegerDuo(t.duo); return { ...x, props: [t] }; }, TROP = 'Ce séjour est trop long pour être partagé.';
  const resume = s => { const t = s.props[0], d = s.criteres.date || '', r = resumer(t, d); return { corps: { nom: (t.nom || s.nom || 'Séjour').slice(0, 80), debut: d, jours: r.jours, trace: r.trace }, fin: finPrevue(d, jourDe(t, t.etapes.length - 1) + 1) }; };
  async function fonder({ corps, fin }, e, proches) {
    const uid = moi(), p = await lireProfil(); if (!p) throw clair('Complète d’abord ton profil.'); const id = nouvelId(), code = nouveauCode(), cle = nouvelleCle(); cles.noter(id, cle);
    const [c, donnees, f] = await Promise.all([boite(id, lieuDe.groupe(id), corps), fermer(cle, lieuDe.sejour(id), e.octets), fiche(id, uid, p, code)]), b = writeBatch(db); b.set(G(id), { corps: c, chef: uid, proches, fin: Timestamp.fromDate(fin), cree: serverTimestamp() });
    b.set(G(id, 'prive', 'acces'), { code }); b.set(G(id, 'prive', 'sejour'), { gz: e.gz, donnees: Bytes.fromUint8Array(donnees) }); b.set(G(id, 'membres', uid), f); try { await b.commit(); } catch (x) { cles.oublier(id); throw x; } await noterGroupe(id, true); return { id, code, cle };
  }
  const empaqueter = async (plein, leger) => { let e = await emballer(plein); if (e.octets.length > LIMITE) e = await emballer(leger()); if (e.octets.length > LIMITE) throw clair(TROP); return e; };
  // Le serveur refuse une fiche de plus de 400 octets, dont 28 pour le chiffrement. Un objet ajouté doit laisser la place de prendre, de voter et de choisir ses chemins ensuite.
  const FICHE = 372, LARGE = { sac: 'x'.repeat(45), ai: 'x'.repeat(36), vote: 1, chemins: '-'.repeat(21) }, poidsFiche = x => new TextEncoder().encode(JSON.stringify(x)).length;
  // Ma propre fiche chiffrée, changée d'un coup, sans file d'attente : on sait si c'est parti.
  const changerFiche = async (id, plus) => { const uid = moi(), chemin = `groupes/${id}/membres/${uid}`, d = await lireSimple(chemin); if (!d.exists()) throw Object.assign(new Error('parti'), { code: 'permission-denied' }); const x = await lireBoite(id, lieuDe.membre(id, uid), d.data().corps), neuf = { ...x, ...plus }; if (poidsFiche(neuf) > FICHE || (plus.plus && poidsFiche({ ...neuf, ...LARGE }) > FICHE)) throw clair('Il n’y a plus de place dans ta fiche. Raccourcis un nom, retire un objet, ou demande à quelqu’un d’autre de l’ajouter.'); const corps = await fermerJson(cleDe(id), lieuDe.membre(id, uid), neuf); await insister(`${ORIGINE.base}/v1/${RACINE}:commit`, { writes: [{ update: { name: `${RACINE}/${chemin}`, fields: { corps: v(corps) } }, updateMask: { fieldPaths: ['corps'] }, currentDocument: { exists: true } }] }); };
  const groupe = {
    // `sejour` : l'enregistrement complet, avec la seule proposition partagée.
    creer: async (sejour, { proches = false } = {}) => { const r = resume(sejour); if (r.corps.trace.length > 2e5) throw clair(TROP); return fonder(r, await empaqueter(sejour, () => alleger(sejour)), proches); },
    // Une activité sans itinéraire, à plusieurs : rien d'autre que son type. Elle s'efface d'elle-même après seize heures.
    courir: async (type, nom) => { const fin = new Date(Date.now() + 16 * 36e5); return { ...await fonder({ corps: { nom, debut: '', jours: [], trace: '', libre: type }, fin }, await emballer({ libre: 1, type }), false), fin: +fin }; },
    // Un vote : deux ou trois séjours complets, et leur résumé dans le groupe. Rien n'est ouvert aux proches tant que rien n'est choisi.
    proposer: async (nom, options) => fonder({ corps: { nom, debut: '', jours: [], trace: '', vote: { options: options.map(resumeOption) } }, fin: new Date(Math.max(...options.map(o => +resume(o).fin))) }, await empaqueter({ vote: 1, options }, () => ({ vote: 1, options: options.map(alleger) })), false),
    // Une voix par personne, dans sa propre fiche : personne ne vote pour un autre.
    voter: (id, choix) => changerFiche(id, { vote: lireVoix(choix) }),
    // Le séjour retenu remplace les options pour tout le monde, d'un seul coup.
    retenir: async (id, sejour) => { moi(); const r = resume(sejour); if (r.corps.trace.length > 2e5) throw clair(TROP); const e = await empaqueter(sejour, () => alleger(sejour)), [corps, donnees] = await Promise.all([boite(id, lieuDe.groupe(id), r.corps), fermer(cleDe(id), lieuDe.sejour(id), e.octets)]), b = writeBatch(db); b.update(G(id), { corps, fin: Timestamp.fromDate(r.fin) }); b.set(G(id, 'prive', 'sejour'), { gz: e.gz, donnees: Bytes.fromUint8Array(donnees) }); await b.commit(); },
    // Rejoindre passe par des demandes simples, relancées si le réseau tousse, et non par la connexion en direct : elle peut rester muette au retour d'une autre app.
    rejoindre: async (id, code, cle) => {
      await auth.authStateReady(); const uid = moi(), d = await lireSimple(`profils/${uid}`); if (!d.exists()) throw clair('Complète d’abord ton profil.'); const p = profilPropre(d.data()); cles.noter(id, cle);
      const deja = await lireSimple(`groupes/${id}/membres/${uid}`).catch(e => { if (e.code === 'permission-denied') return null; throw e; });
      if (!deja?.exists()) { const { corps } = await fiche(id, uid, p, code); await ecrireSimple(`groupes/${id}/membres/${uid}`, { corps: corps.toUint8Array(), code }, 'depuis').catch(x => { if (x.code === 'permission-denied') cles.oublier(id); throw x; }); }
      const g = await lireGroupe(await lireSimple(`groupes/${id}`)); noterGroupe(id, true).catch(() => {}); return g; // la note au profil peut attendre : elle ne sert qu'au ménage
    },
    // Ce que je porte pour tous.
    porter: (id, sac) => changerFiche(id, { sac: ecrirePrises(lirePrises(sac)) }),
    // Ce que je porte, ce que j'ai chez moi, les objets que j'ajoute : seul ce qui est donné change.
    equiper: (id, { sac, ai, plus }) => changerFiche(id, { ...(sac == null ? {} : { sac: ecrirePrises(lirePrises(sac)) }), ...(ai == null ? {} : { ai: lireAi(ai) }), ...(plus == null ? {} : { plus: ecrirePlus(lirePlus(plus)) }) }),
    // Le chemin que je prends chaque jour : tranquille ou sportif.
    choisirChemins: (id, choix) => changerFiche(id, { chemins: lireChoix(choix) }),
    lire: async id => lireGroupe(await getDoc(G(id))),
    code: async id => (await getDoc(G(id, 'prive', 'acces'))).data().code,
    cle: async id => cleDe(id),
    sejour: async id => { const x = (await lireSimple(`groupes/${id}/prive/sejour`, 6e4)).data(); return deballer(x.gz, await ouvrir(cleDe(id), lieuDe.sejour(id), x.donnees.toUint8Array())); },
    ouvrirAuxProches: (id, oui) => updateDoc(G(id), { proches: oui }),
    // Une personne retirée connaît l'ancien code : il change aussitôt.
    retirer: async (id, uid) => { const b = writeBatch(db); b.delete(G(id, 'membres', uid)); b.delete(G(id, 'positions', uid)); b.set(G(id, 'prive', 'acces'), { code: nouveauCode() }); await b.commit(); },
    quitter: async (id, noter = true) => { const uid = moi(), b = writeBatch(db); b.delete(G(id, 'positions', uid)); b.delete(G(id, 'membres', uid)); await b.commit(); cles.oublier(id); if (noter) await noterGroupe(id, false); },
    // Partages finis : effacés à la connexion suivante, rien ne traîne.
    menage: async () => { const p = await lireProfil(); for (const id of p?.groupes || []) { const g = await getDoc(G(id)).catch(e => (e.code === 'permission-denied' ? null : undefined)); if (g === undefined) continue; if (!g?.exists()) await noterGroupe(id, false); else if (date(g.data().fin) < Date.now()) await (g.data().chef === moi() ? groupe.terminer(id) : groupe.quitter(id)); } },
    // Les positions d'abord : si le réseau coupe au milieu, plus rien ne reste visible.
    terminer: async (id, noter = true) => { moi(); await updateDoc(G(id), { proches: false }); for (const s of ['positions', 'membres']) { const l = (await getDocs(collection(db, 'groupes', id, s))).docs; const b = writeBatch(db); l.filter(d => d.id !== auth.currentUser.uid || s !== 'membres').forEach(d => b.delete(d.ref)); await b.commit(); } const b = writeBatch(db); for (const s of ['acces', 'sejour']) b.delete(G(id, 'prive', s)); b.delete(G(id, 'membres', auth.currentUser.uid)); b.delete(G(id)); await b.commit(); cles.oublier(id); if (noter) await noterGroupe(id, false); },
    // Effet immédiat, sans attendre la prochaine position.
    montrerAuxProches: (id, oui) => updateDoc(G(id, 'positions', moi()), { proches: oui, recu: serverTimestamp() }),
    // D'un coup, sans file d'attente : un effacement resté en route ne doit pas partir plus tard, par-dessus une nouvelle marche.
    // Qui regarde la carte en ce moment, lu d'un coup.
    // Ce qu'il faut au moteur du téléphone pour envoyer ma position sans la page. Reste sur ce téléphone, dans son coffre.
    passeport: async id => { await auth.authStateReady(); return { uid: moi(), cle: cleDe(id), jeton: auth.currentUser.refreshToken, api: config.apiKey, projet: config.projectId, origineJeton: ORIGINE.jeton, origineBase: ORIGINE.base }; },
    regards: async id => { const r = await insister(`${ORIGINE.base}/v1/${RACINE}/groupes/${id}:runQuery`, { structuredQuery: { from: [{ collectionId: 'positions' }], limit: 12 } }), l = []; for (const { document: d } of r) if (d) { const uid = d.name.split('/').pop(); try { l.push({ uid, regarde: (await lireBoite(id, lieuDe.position(id, uid), lu(d.fields.corps))).regarde || 0 }); } catch { /* illisible */ } } return l; },
    effacer: async id => { await auth.authStateReady(); await insister(`${ORIGINE.base}/v1/${RACINE}:commit`, { writes: [{ delete: `${RACINE}/groupes/${id}/positions/${moi()}` }] }); },
  };
  // En direct. Un proche ne demande que les positions ouvertes aux proches, les autres lui sont interdites.
  // Le pseudo de chacun vient du serveur, pas de sa fiche : personne ne peut afficher celui d'un autre. Demandé une fois ; sans pseudo, redemandé au plus chaque minute.
  const PSEUDOS = new Map(), connu = uid => PSEUDOS.get(uid)?.p, apprendre = async uids => { const l = uids.filter(u => { const x = PSEUDOS.get(u); return !x || (!x.p && Date.now() - x.t > 6e4); }); await Promise.all(l.map(async u => PSEUDOS.set(u, { p: await pseudoDe(u).catch(() => null), t: Date.now() }))); return l.length > 0; };
  const suivreGroupe = (id, vu, { invite = false, cle = null } = {}) => {
    if (cle) cles.noter(id, cle, !invite); const tours = {}, lire = async (quoi, f, x) => { const n = tours[quoi] = (tours[quoi] || 0) + 1; try { const y = await f(); if (n === tours[quoi] && !fini) dire(x(y)); } catch (err) { if (n === tours[quoi] && !fini) { fin(); dire({ groupe: null, membres: [], positions: [], recues: true, erreur: enClair(err) }); } } }; // le déchiffrement prend un instant : seule la dernière version reçue s'affiche
    const e = { groupe: null, membres: [], positions: [], recues: false, erreur: null, enLigne: false }, dire = x => { Object.assign(e, x); vu(nommer(e, connu)); if (!invite && x.membres?.length) apprendre(x.membres.map(m => m.uid)).then(neuf => { if (neuf && !fini) vu(nommer(e, connu)); }); }, // Accès retiré : plus rien ne reste à l'écran, et l'écoute s'arrête.
      rate = x => { if (x.code !== 'permission-denied') return dire({ erreur: enClair(x) }); fin(); dire({ groupe: null, membres: [], positions: [], recues: true, erreur: 'Ce partage est terminé, ou coupé.' }); }, P = collection(db, 'groupes', id, 'positions');
    let l = [], fini = false; const fin = () => { fini = true; l.forEach(f => f()); l = []; }; l = [onSnapshot(G(id), { includeMetadataChanges: true }, d => (d.exists() ? lire('groupe', () => lireGroupe(d), g => ({ groupe: g, enLigne: !d.metadata.fromCache, erreur: null })) : d.metadata.fromCache ? null : rate({ code: 'permission-denied' })), rate), onSnapshot(invite ? query(P, where('proches', '==', true)) : P, s => (s.metadata.fromCache && s.empty ? null : lire('positions', () => Promise.all(s.docs.map(d => lirePosition(id, d))), l => ({ positions: l.filter(Boolean), recues: true }))), rate)];
    if (!invite) l.push(onSnapshot(collection(db, 'groupes', id, 'membres'), s => lire('membres', () => Promise.all(s.docs.map(d => lireMembre(id, d))), membres => ({ membres })), rate)); if (fini) fin(); return fin;
  };
  // Une seule écriture directe, sans file d'attente cachée : on sait si la position est partie ou non.
  const ORIGINE = { jeton: essai ? `http://${essai}:9099/securetoken.googleapis.com` : 'https://securetoken.googleapis.com', base: essai ? `http://${essai}:8085` : 'https://firestore.googleapis.com' }, v = x => (x == null ? { nullValue: null } : typeof x === 'boolean' ? { booleanValue: x } : typeof x === 'number' ? { doubleValue: x } : x instanceof Uint8Array ? { bytesValue: vers64(x) } : Array.isArray(x) ? { arrayValue: { values: x.map(v) } } : { stringValue: x }); let jeton = null;
  async function appeler(url, corps, entetes) { let q; try { q = await poster(url, corps, entetes); } catch { throw Object.assign(new Error('hors réseau'), { code: 'unavailable' }); } if (q.status === 200) return q.data; const m = q.data?.error?.status || q.data?.[0]?.error?.status || ''; throw Object.assign(new Error(m || `Réponse ${q.status}`), { code: q.status === 401 || q.status === 403 || /TOKEN|USER_/.test(q.data?.error?.message || '') ? 'permission-denied' : q.status === 429 ? 'resource-exhausted' : 'unavailable' }); }
  async function lireJeton(uid) { if (jeton?.uid === uid && jeton.fin > Date.now() + 3e5) return jeton.id; const r = await appeler(`${ORIGINE.jeton}/v1/token?key=${config.apiKey}`, { grantType: 'refresh_token', refreshToken: auth.currentUser.refreshToken }); jeton = { uid, id: r.id_token, fin: Date.now() + (+r.expires_in || 3600) * 1000 }; return jeton.id; }
  // Un document lu ou écrit d'un coup. Trois essais : un réseau qui revient ne doit pas coûter toute l'opération.
  const RACINE = `projects/${config.projectId}/databases/(default)/documents`, pause = ms => new Promise(ok => setTimeout(ok, ms));
  const lu = x => { const [k, y] = Object.entries(x)[0]; return k === 'nullValue' ? null : k === 'integerValue' ? +y : k === 'arrayValue' ? (y.values || []).map(lu) : k === 'bytesValue' ? { toUint8Array: () => depuis64url(y) } : k === 'timestampValue' ? { toMillis: () => Date.parse(y) } : y; };
  async function insister(url, corps, delai = 15000) { for (let i = 0; ; i++) { try { const uid = auth.currentUser?.uid; return await presser((uid ? lireJeton(uid) : Promise.resolve()).then(j => appeler(url, corps, j ? { authorization: `Bearer ${j}` } : {})), delai); } catch (e) { if (e.code !== 'unavailable' || i === 2) throw e; await pause(800 * (i + 1)); } } }
  async function lireSimple(chemin, delai) { const [r] = await insister(`${ORIGINE.base}/v1/${RACINE}:batchGet`, { documents: [`${RACINE}/${chemin}`] }, delai); return { id: chemin.split('/').pop(), exists: () => !!r.found, data: () => Object.fromEntries(Object.entries(r.found?.fields || {}).map(([k, y]) => [k, lu(y)])) }; }
  const ecrireSimple = (chemin, champs, heure) => insister(`${ORIGINE.base}/v1/${RACINE}:commit`, { writes: [{ update: { name: `${RACINE}/${chemin}`, fields: Object.fromEntries(Object.entries(champs).map(([k, y]) => [k, v(y)])) }, updateTransforms: [{ fieldPath: heure, setToServerValue: 'REQUEST_TIME' }] }] });
  async function envoyer(id, x) {
    await auth.authStateReady(); // app rouverte à l'instant : la session se relit d'abord
    const uid = moi(), point = { prenom: x.prenom, lat: x.p[1], lon: x.p[0], alt: x.alt == null ? null : Math.round(x.alt), precision: Math.round(x.precision || 0), quand: x.quand, jour: x.jour ?? null, km: x.km ?? null, hors: !!x.hors, fil: x.fil || '', etat: x.etat || 'marche', ...(x.lance ? { lance: x.lance, jourLance: x.jourLance ?? null } : {}), ...(x.v ? { v: x.v } : {}), ...(x.regarde ? { regarde: x.regarde } : {}) }; if (!positionSaine(point)) throw clair('Position illisible : elle n’est pas partie.'); const champs = { proches: !!x.proches, corps: await fermerJson(cleDe(id), lieuDe.position(id, uid), point) }, racine = `projects/${config.projectId}/databases/(default)/documents`;
    await presser(appeler(`${ORIGINE.base}/v1/${racine}:commit`, { writes: [{ update: { name: `${racine}/groupes/${id}/positions/${uid}`, fields: Object.fromEntries(Object.entries(champs).map(([k, y]) => [k, v(y)])) }, updateTransforms: [{ fieldPath: 'recu', setToServerValue: 'REQUEST_TIME' }] }] }, { authorization: `Bearer ${await presser(lireJeton(uid), 20000)}` }), 20000); // sans réponse, l'envoi est compté comme raté : le suivant peut partir
  }
  const { envois, naitre, vider, outils } = ouvrirEnvois({ db, moi, lireSimple, commit: (writes, delai) => insister(`${ORIGINE.base}/v1/${RACINE}:commit`, { writes }, delai), nom: c => `${RACINE}/${c}`, v, empaqueter, deballer, alleger, cles: clesEnvois });
  const carte = ouvrirParcours({ attendre: () => auth.authStateReady(), db, moi, monPseudo });
  const feedEntier = ouvrirFeed({ db, moi, attendre: () => auth.authStateReady(), pseudoDe, lireSimple, outils });
  const amities = ouvrirAmis({ db, moi, lireSimple, pseudoDe, outils });
  const defis = ouvrirDefi({ db, moi, lireSimple, outils }), ensemble = ouvrirCommuns({ db, moi, lireSimple, outils });
  const notifs = ouvrirNotifs({ db, maBoite: outils.maBoite });
  // Pièces lues d'un coup, dans l'ordre demandé. null : elle n'existe pas.
  const lirePlusieurs = async (chemins, delai) => { const r = await insister(`${ORIGINE.base}/v1/${RACINE}:batchGet`, { documents: chemins.map(c => `${RACINE}/${c}`) }, delai), m = new Map(r.filter(x => x.found).map(x => [x.found.name, Object.fromEntries(Object.entries(x.found.fields).map(([k, y]) => [k, lu(y)]))])); return chemins.map(c => m.get(`${RACINE}/${c}`) || null); };
  const sauvegarde = ouvrirSauvegarde({ moi, lireSimple, lirePlusieurs, emballer, deballer, v, nom: c => `${RACINE}/${c}`, commit: (writes, delai) => insister(`${ORIGINE.base}/v1/${RACINE}:commit`, { writes }, delai), interroger: (chemin, structuredQuery) => insister(`${ORIGINE.base}/v1/${RACINE}/${chemin}:runQuery`, { structuredQuery }, 6e4) });
  // Privé : les publications quittent « Tout le monde » avant que le profil se ferme. Public : elles y entrent après.
  const rendrePublic = async oui => { if (!oui) await feedEntier.feed.suivreProfil(false).catch(refuse); await amities.amis.rendrePublic(oui); if (oui) await feedEntier.feed.suivreProfil(true).catch(refuse); };
  const { annonce, fil, ...reste } = pret;
  return { sauvegarde, feed: presserTout(feedEntier.feed), defi: presserTout(defis.defi), communs: presserTout(ensemble.communs), moderation: presserTout(moderation), pret: { ...presserTout(reste), annonce: presserTout(annonce), fil: presserTout(fil) }, envois: presserTout(envois), amis: { ...presserTout({ ...amities.amis, rendrePublic }), suivre: amities.suivre, suivreDemandes: amities.suivreDemandes }, notifs: presserTout(notifs), parcours: presserTout(carte.parcours), compte: { ...presserTout(compte), suivre: suivreCompte }, groupe: { ...presserTout(groupe), suivre: suivreGroupe, envoyer }, fermer: () => deleteApp(app) };
}
