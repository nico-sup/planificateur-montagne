// Amis, abonnements et invitations à partir ensemble. Tout passe par la « boîte » de chacun, comme les itinéraires envoyés. Les droits sont dans firestore.rules.
import { Bytes, collection, deleteDoc, getDocs, limit, onSnapshot, query, serverTimestamp, setDoc, Timestamp, updateDoc, where, writeBatch } from 'firebase/firestore';
import { appelSain, MAX_LIENS, ranger } from './amis.js';
import { desceller, sceller } from './pret-coffre.js';
import { souciPseudo } from './pseudo.js';
const clair = t => Object.assign(new Error(t), { clair: true }), COURSE = 3 * 36e5, SEJOUR = 7 * 864e5;
export function ouvrirAmis({ db, moi, lireSimple, pseudoDe, outils: { B, maBoite, assurer, clesDe, maPaire } }) {
  const lieu = (b, par) => `appel|${b}|${par}`, L = (b, ...x) => collection(B(b), ...x), exige = async () => { const x = await maBoite(); if (!x) throw clair('Choisis d’abord ton pseudo.'); return x; };
  const lier = async (b, de, type) => {
    const x = await exige(), w = writeBatch(db); w.set(B(b, 'liens', x.boite), { de: x.pseudo, uid: moi(), type, le: serverTimestamp() }); w.set(B(x.boite, 'miens', b), { de, type });
    // Bloqué, ou compte disparu : la même phrase, pour ne pas dire à quelqu'un qu'il est bloqué.
    try { await w.commit(); } catch (e) { if (e.code === 'permission-denied') throw clair('Cette demande n’est pas passée. Réessaie plus tard.'); throw e; }
  };
  const dedans = async (...c) => { const d = await lireSimple(`boites/${c.join('/')}`); return d.exists() ? d.data() : null; }, vitrine = b => dedans(b, 'vitrine', 'profil');
  // Profil public : abonné tout de suite. Privé : une demande, que la personne accepte ou non.
  const suivreQui = async (b, de) => { const x = await exige(); if ((await dedans(b, 'liens', x.boite))?.type === 'suit') { await setDoc(B(x.boite, 'miens', b), { de, type: 'suit' }); return 'suit'; } const type = await vitrine(b) ? 'suit' : 'veut'; await lier(b, de, type); return type; };
  const amis = {
    estPublic: async () => { const x = await maBoite(); return !!x && !!await vitrine(x.boite); },
    rendrePublic: async oui => { const { boite: a } = await exige(); await (oui ? setDoc(B(a, 'vitrine', 'profil'), { uid: moi() }) : deleteDoc(B(a, 'vitrine', 'profil'))); },
    // Le compte derrière un pseudo, seulement si son profil m'est ouvert. Sinon null.
    compteDe: async pseudo => { const p = await lireSimple(`pseudos/@${pseudo}`); if (!p.exists()) return null; const b = p.data().boite, v = await vitrine(b); if (v) return v.uid; const x = await maBoite(); if (!x) return null; if (x.boite === b) return moi(); return (await dedans(x.boite, 'liens', b))?.uid || (await dedans(b, 'liens', x.boite))?.chez || null; },
    accepterAbonne: async b => { const { boite: a } = await exige(); await updateDoc(B(a, 'liens', b), { type: 'suit', chez: moi() }); },
    // Le pseudo exact, comme pour envoyer un itinéraire. Rend 'ami' si la personne me l'avait déjà demandé.
    demander: async (pseudo, type) => {
      const s = souciPseudo(pseudo); if (s) throw clair(s); const x = await exige(); if (x.pseudo === pseudo) throw clair('C’est ton propre pseudo.');
      const p = await lireSimple(`pseudos/@${pseudo}`); if (!p.exists()) throw clair(`Personne n’a le pseudo @${pseudo}. Vérifie comment il s’écrit.`); const b = p.data().boite, deja = await lireSimple(`boites/${x.boite}/miens/${b}`);
      if (type === 'suit' && deja.exists() && deja.data().type === 'ami') throw clair(`@${pseudo} est déjà dans tes amis ou tes demandes.`); if (type === 'suit') return suivreQui(b, pseudo); await lier(b, pseudo, type);
      const r = await lireSimple(`boites/${x.boite}/liens/${b}`); return r.exists() && r.data().type === 'ami' ? 'ami' : 'demande';
    },
    accepter: (b, de) => lier(b, de, 'ami'), suivreAussi: suivreQui,
    // Dans les deux sens : plus amis, demande refusée, ou abonné retiré.
    retirer: async b => { const { boite: a } = await exige(), w = writeBatch(db); for (const [x, y] of [[a, b], [b, a]]) { w.delete(B(x, 'liens', y)); w.delete(B(x, 'appels', y)); } w.delete(B(a, 'miens', b)); await w.commit(); },
    // Seulement ma part : je me désabonne ou j'annule ma demande, l'autre reste abonné à moi.
    quitter: async b => { const { boite: a } = await exige(), w = writeBatch(db); w.delete(B(b, 'liens', a)); w.delete(B(b, 'appels', a)); w.delete(B(a, 'miens', b)); await w.commit(); },
    // Un abonné retiré : je reste abonné à lui si je l'étais.
    oterAbonne: async b => { const { boite: a } = await exige(); await deleteDoc(B(a, 'liens', b)); },
    bloquer: async (b, de) => { const { boite: a } = await exige(); await setDoc(B(a, 'bloques', b), { de, le: serverTimestamp() }); await amis.retirer(b); },
    // Null sans pseudo. Les demandes refusées et les amitiés rompues disparaissent de ma liste.
    liste: async () => {
      const x = await assurer(); if (!x) return null; const a = x.boite, [m, l] = await Promise.all([getDocs(L(a, 'miens')), getDocs(query(L(a, 'liens'), limit(MAX_LIENS)))]);
      let r = ranger(m.docs.map(d => ({ b: d.id, ...d.data() })), l.docs.map(d => { const y = d.data(); return { b: d.id, de: y.de, uid: y.uid, type: y.type, le: y.le?.toMillis?.() ?? 0 }; }));
      const reste = await Promise.all(r.attente.map(async y => { const l = await dedans(y.b, 'liens', a); if (!l) { await deleteDoc(B(a, 'miens', y.b)); return null; } if (y.type === 'veut' && l.type === 'suit') { await setDoc(B(a, 'miens', y.b), { de: y.de, type: 'suit' }); r.suivis.push({ ...y, type: 'suit' }); return null; } return y; })); r.attente = reste.filter(Boolean);
      // Un pseudo a pu changer depuis.
      const neuf = y => pseudoDe(y.uid).catch(() => null).then(p => (p ? { ...y, de: p } : y)); [r.amis, r.demandes, r.veulent] = await Promise.all([r.amis, r.demandes, r.veulent].map(g => Promise.all(g.map(neuf)))); return r;
    },
    // Le pseudo que je connais est-il toujours à la même personne ? Sinon ses itinéraires ne sont plus les siens.
    toujours: async (b, de) => { const p = await lireSimple(`pseudos/@${de}`); return p.exists() && p.data().boite === b; },
    // `x` : { id, code, cle, type } du groupe. Les règles refusent si nous ne sommes pas amis.
    appeler: async (b, x) => { const m = await exige(), l = await clesDe(b); if (!l.length || !appelSain(x)) throw clair('Cette invitation n’est pas partie.'); const cles = await Promise.all(l.map(c => sceller(c, lieu(b, m.boite), x))); await setDoc(B(b, 'appels', m.boite), { de: m.pseudo, cles: cles.map(c => Bytes.fromUint8Array(c)), le: serverTimestamp(), fin: Timestamp.fromMillis(Date.now() + (x.type === 'sejour' ? SEJOUR : COURSE)) }); },
    annuler: async b => { const { boite: a } = await exige(); await deleteDoc(B(b, 'appels', a)); },
    repondre: async b => { const { boite: a } = await exige(); await deleteDoc(B(a, 'appels', b)); },
  };
  // Les invitations en direct, tant que l'app est à l'écran. Rend de quoi arrêter.
  const suivre = async vu => {
    const x = await assurer(); if (!x) return () => {}; const { privee, publique } = await maPaire(), a = x.boite; let tour = 0;
    return onSnapshot(query(L(a, 'appels'), limit(20)), async s => {
      const n = ++tour, l = []; for (const d of s.docs) { const y = d.data(); if (y.fin.toMillis() < Date.now()) { deleteDoc(d.ref).catch(() => {}); continue; } for (const c of y.cles) { try { const o = await desceller(privee, publique, lieu(a, d.id), c.toUint8Array()); if (appelSain(o)) l.push({ b: d.id, de: y.de, fin: y.fin.toMillis(), ...o }); break; } catch { /* pour un autre de mes téléphones */ } } } if (n === tour) vu(l);
    }, () => vu([]));
  };
  // Qui me demande, ou vient d'accepter, en direct tant que l'app est à l'écran. `vu` ne reçoit qu'une empreinte : la liste complète n'est relue que si elle change.
  const suivreDemandes = async vu => { const x = await assurer(); if (!x) return () => {}; return onSnapshot(query(L(x.boite, 'liens'), where('type', 'in', ['ami', 'veut']), limit(MAX_LIENS)), s => vu(s.docs.map(d => d.id + d.data().type).sort().join()), () => vu(null)); };
  // Avant d'effacer un compte : ma boîte, et ma trace chez les autres.
  const vider = async a => {
    await deleteDoc(B(a, 'vitrine', 'profil')).catch(e => { if (e.code !== 'permission-denied') throw e; });
    const m = (await getDocs(L(a, 'miens'))).docs, faire = async l => { for (let i = 0; i < l.length; i += 400) { const w = writeBatch(db); l.slice(i, i + 400).forEach(r => w.delete(r)); await w.commit(); } }; await faire(m.flatMap(d => [B(d.id, 'liens', a), B(d.id, 'appels', a), d.ref]));
    for (const [k, n] of [['liens', MAX_LIENS], ['appels', 20]]) for (;;) { const l = (await getDocs(query(L(a, k), limit(n)))).docs; await faire(l.map(d => d.ref)); if (l.length < n) break; }
  };
  return { amis, suivre, suivreDemandes, vider };
}
