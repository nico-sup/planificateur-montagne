// Le feed : publications, photos, « Bravo » et commentaires. Tout est rangé chez l'auteur, et se lit avec les droits de son profil. Les droits sont dans firestore.rules.
// Les photos sont dans la base elle-même, pas dans un stockage de fichiers : aucune adresse qu'on pourrait faire circuler.
import { Bytes, collection, deleteDoc, doc, getDoc, getDocs, increment, limit, orderBy, query, serverTimestamp, setDoc, startAfter, startAt, endAt, where, writeBatch } from 'firebase/firestore';
import { lirePost, PAR_PAGE, PHOTO_MAX, PHOTOS_MAX, souciCommentaire } from './feed.js';
import { nouvelId } from './groupe.js';
import { MOTIFS } from './parcours.js';
import { jpegNu } from './public.js';
const clair = t => Object.assign(new Error(t), { clair: true }), refuse = e => { if (e.code === 'permission-denied') return null; throw e; };
const nomPhoto = () => [...crypto.getRandomValues(new Uint8Array(8))].map(v => 'abcdefghijklmnopqrstuvwxyz012345'[v & 31]).join('');
const lu = (uid, d) => { const x = d.data({ serverTimestamps: 'estimate' }); return lirePost(uid, d.id, { ...x, le: x.le?.toMillis?.() }); };
// Retirer une publication et tout ce qui pend dessous. Le contenu d'abord : si le réseau coupe, rien ne reste orphelin.
async function demonter(db, uid, id, fin = () => {}) {
  const P = (...x) => doc(db, 'publics', uid, 'posts', id, ...x), d = await getDoc(P());
  for (const [k, n] of [['commentaires', 50], ['bravos', 200]]) for (;;) { const l = (await getDocs(query(collection(P(), k), limit(n)))).docs; if (l.length) { const w = writeBatch(db); l.forEach(x => w.delete(x.ref)); await w.commit(); } if (l.length < n) break; }
  const w = writeBatch(db); for (const f of d.exists() ? d.data().photos || [] : []) w.delete(P('photos', f)); w.delete(P()); w.delete(doc(db, 'feedPublic', id)); fin(w); await w.commit();
}
const effacerPointeur = async (db, id) => deleteDoc(doc(db, 'feedPublic', id));
export function ouvrirFeed({ db, moi, attendre, pseudoDe, lireSimple, outils: { B, maBoite } }) {
  const P = (uid, id, ...x) => doc(db, 'publics', uid, 'posts', id, ...x), G = k => doc(db, 'publics', moi(), 'gestes', k), posts = uid => collection(db, 'publics', uid, 'posts');
  const exige = async () => { const x = await maBoite(); if (!x) throw clair('Choisis d’abord ton pseudo.'); return x; }, pris = o => { if (!(o instanceof Uint8Array) || !jpegNu(o, PHOTO_MAX)) throw clair('Cette photo n’est pas utilisable.'); return Bytes.fromUint8Array(o); };
  const public_ = async boite => (await lireSimple(`boites/${boite}/vitrine/profil`)).exists();
  const poser = (w, id, type) => w.set(doc(db, 'feedPublic', id), { uid: moi(), tri: `${type}_${Date.now()}`, le: serverTimestamp() });
  const feed = {
    // `photos` : les images neuves, des octets.
    publier: async (post, photos = []) => {
      const { boite } = await exige(), id = nouvelId(), l = photos.slice(0, PHOTOS_MAX).map(o => [nomPhoto(), pris(o)]), w = writeBatch(db);
      w.set(P(moi(), id), { ...post, photos: l.map(([f]) => f), nbB: 0, nbC: 0, dernier: '', le: serverTimestamp() }); for (const [f, o] of l) w.set(P(moi(), id, 'photos', f), { o }); w.set(doc(db, 'envois', moi()), { dernier: serverTimestamp() }); if (await public_(boite)) poser(w, id, post.type);
      try { await w.commit(); } catch (e) { if (e.code === 'permission-denied') throw clair('La publication n’est pas passée. Attends une minute, puis réessaie.'); throw e; } return id;
    },
    // `photos` : un nom pour une photo gardée, des octets pour une neuve.
    modifier: async (id, { nom, texte, tags, trace, relief, cache, muet }, photos, aussiTrace) => {
      const avant = (await getDoc(P(moi(), id))).data()?.photos || [], l = photos.slice(0, PHOTOS_MAX).map(x => (typeof x === 'string' ? [x] : [nomPhoto(), pris(x)])), w = writeBatch(db);
      w.update(P(moi(), id), { nom, texte, tags, muet, photos: l.map(([f]) => f), ...(aussiTrace ? { trace, relief, cache } : {}) }); for (const [f, o] of l) if (o) w.set(P(moi(), id, 'photos', f), { o }); for (const f of avant) if (!l.some(([g]) => g === f)) w.delete(P(moi(), id, 'photos', f)); await w.commit();
    },
    supprimer: id => demonter(db, moi(), id),
    // La publication, ou null si elle n'est plus là, ou plus pour moi.
    lire: async (uid, id) => { await attendre(); const d = await getDoc(P(uid, id)).catch(refuse); return d?.exists() ? lu(uid, d) : null; },
    retrait: async id => { const d = await getDoc(doc(db, 'publics', moi(), 'retraits', id)); return d.exists() ? d.data().motif : null; },
    // Les dernières d'une personne. Refusé : plus ami, ou jamais accepté.
    de: async uid => { await attendre(); return ((await getDocs(query(posts(uid), orderBy('le', 'desc'), limit(PAR_PAGE))).catch(refuse))?.docs || []).map(d => lu(uid, d)).filter(Boolean); },
    // Le compte derrière un abonnement : par son profil public, ou par l'accord qu'il a donné.
    compteDe: async b => { const v = await lireSimple(`boites/${b}/vitrine/profil`); if (v.exists()) return v.data().uid; const x = await maBoite(), l = x && await lireSimple(`boites/${b}/liens/${x.boite}`).catch(refuse); return l?.exists() ? l.data().chez || null : null; },
    // Tout le monde : les repères d'abord, puis chaque publication avec ses droits. `apres` : où reprendre.
    tous: async (type = '', apres = null) => {
      await attendre(); moi(); const c = collection(db, 'feedPublic'), q = type ? query(c, orderBy('tri', 'desc'), ...(apres ? [startAfter(apres)] : [startAt(`${type}_~`)]), endAt(`${type}_`), limit(PAR_PAGE)) : query(c, orderBy('le', 'desc'), ...(apres ? [startAfter(apres)] : []), limit(PAR_PAGE)), l = (await getDocs(q)).docs;
      const p = await Promise.all(l.map(d => feed.lire(d.data().uid, d.id))); return { l: p.filter(Boolean), suite: l.length === PAR_PAGE ? l.at(-1) : null };
    },
    photo: async (uid, id, f) => { const d = await getDoc(P(uid, id, 'photos', f)); const o = d.exists() && d.data().o.toUint8Array(); return o && jpegNu(o, PHOTO_MAX) ? o : null; },
    bravo: async (uid, id, oui) => {
      await exige(); const w = writeBatch(db), g = P(uid, id, 'bravos', moi()); if (oui) { w.set(g, { le: serverTimestamp() }); w.set(G(`${id}_b`), { a: uid, post: id, c: '' }); } else { w.delete(g); w.delete(G(`${id}_b`)); } w.update(P(uid, id), { nbB: increment(oui ? 1 : -1) }); await w.commit();
    },
    commentaires: async (uid, id) => { const l = (await getDocs(query(collection(P(uid, id), 'commentaires'), orderBy('le', 'desc'), limit(50)))).docs.map(d => { const x = d.data({ serverTimestamps: 'estimate' }); return { id: d.id, par: String(x.par), texte: String(x.texte).slice(0, 300), le: x.le?.toMillis?.() ?? 0 }; }).reverse(); const noms = new Map(await Promise.all([...new Set(l.map(x => x.par))].map(async u => [u, await pseudoDe(u).catch(() => null)]))); return l.map(x => ({ ...x, pseudo: noms.get(x.par) })); },
    commenter: async (uid, id, texte) => {
      await exige(); const s = souciCommentaire(texte); if (s) throw clair(s); const c = nouvelId(), w = writeBatch(db); w.set(P(uid, id, 'commentaires', c), { par: moi(), texte: texte.trim().slice(0, 300), le: serverTimestamp() }); w.update(P(uid, id), { nbC: increment(1), dernier: c }); w.set(doc(db, 'rythmes', moi()), { dernier: serverTimestamp() }); if (uid !== moi()) w.set(G(c), { a: uid, post: id, c });
      try { await w.commit(); } catch (e) { if (e.code === 'permission-denied') throw clair('Ton commentaire n’est pas passé. Attends quelques secondes, puis réessaie.'); throw e; } return c;
    },
    decommenter: async (uid, id, c, mien) => { const w = writeBatch(db); w.delete(P(uid, id, 'commentaires', c)); w.update(P(uid, id), { nbC: increment(-1), dernier: c }); if (mien && uid !== moi()) w.delete(G(c)); await w.commit(); },
    signaler: async (uid, id, c, motif) => { if (!MOTIFS.some(([k]) => k === motif)) throw clair('Choisis un motif.'); const d = doc(db, 'postsSignales', `${moi()}_${id}_${c}`); if (!(await getDoc(d)).exists()) await setDoc(d, { par: moi(), a: uid, post: id, c, motif, le: serverTimestamp() }); },
    bloquer: async uid => { const { boite: a } = await exige(), d = await lireSimple(`identites/${uid}`); if (!d.exists()) return; const { boite: b, pseudo } = d.data(); return { b, de: pseudo, a }; },
    // Le profil change : public, mes dernières publications s'ajoutent à « Tout le monde » ; privé, elles en sortent toutes.
    suivreProfil: async oui => {
      if (!oui) { for (;;) { const l = (await getDocs(query(collection(db, 'feedPublic'), where('uid', '==', moi()), limit(20)))).docs; for (const d of l) await effacerPointeur(db, d.id); if (l.length < 20) return; } }
      for (const p of await feed.de(moi())) { const w = writeBatch(db); w.set(doc(db, 'feedPublic', p.id), { uid: moi(), tri: `${p.type}_${p.le}`, le: serverTimestamp() }); await w.commit().catch(refuse); }
    },
  };
  // Avant d'effacer un compte : mes publications, puis mes « Bravo » et mes commentaires chez les autres.
  const vider = async () => {
    for (;;) { const l = (await getDocs(query(posts(moi()), limit(PAR_PAGE)))).docs; for (const d of l) await demonter(db, moi(), d.id); if (l.length < PAR_PAGE) break; }
    for (const d of (await getDocs(collection(db, 'publics', moi(), 'gestes'))).docs) { const { a, post, c } = d.data(); await (c ? feed.decommenter(a, post, c, true) : feed.bravo(a, post, false)).catch(async e => { if (!/not-found|permission-denied/.test(e.code)) throw e; await deleteDoc(d.ref); }); }
    for (const d of (await getDocs(collection(db, 'publics', moi(), 'retraits'))).docs) await deleteDoc(d.ref);
  };
  return { feed, vider };
}
// Côté modération.
export function modererFeed(db) {
  const signales = async () => (await getDocs(query(collection(db, 'postsSignales'), limit(50)))).docs;
  const finir = async s => { for (const d of (await getDocs(query(collection(db, 'postsSignales'), where('post', '==', s.post), limit(50)))).docs) if (!s.c || d.data().c === s.c) await deleteDoc(d.ref); };
  return {
    combien: async () => (await signales()).length,
    liste: async () => Promise.all((await signales()).map(async d => { const x = d.data(), P = (...y) => doc(db, 'publics', x.a, 'posts', x.post, ...y), p = await getDoc(x.c ? P('commentaires', x.c) : P()), y = p.exists() ? p.data() : null; return { genre: x.c ? 'commentaire' : 'post', id: d.id, vise: `${x.post}_${x.c}`, a: x.c ? y?.par : x.a, chez: x.a, post: x.post, c: x.c, motif: x.motif, le: x.le?.toMillis?.() ?? null, messages: null, contenu: y && { nom: y.nom || '', texte: y.texte, photos: y.photos || [] } }; })),
    photo: async (s, f) => { const d = await getDoc(doc(db, 'publics', s.chez, 'posts', s.post, 'photos', f)), o = d.exists() && d.data().o.toUint8Array(); return o && jpegNu(o, PHOTO_MAX) ? o : null; },
    retirer: async s => {
      if (s.contenu && s.c) { const w = writeBatch(db), p = doc(db, 'publics', s.chez, 'posts', s.post); w.delete(doc(p, 'commentaires', s.c)); w.update(p, { nbC: increment(-1), dernier: s.c }); await w.commit(); }
      else if (s.contenu) await demonter(db, s.chez, s.post, w => w.set(doc(db, 'publics', s.chez, 'retraits', s.post), { motif: s.motif, le: serverTimestamp() })); await finir(s);
    },
    classer: s => deleteDoc(doc(db, 'postsSignales', s.id)),
  };
}
