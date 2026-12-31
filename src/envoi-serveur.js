// La boîte de réception des itinéraires. Le contenu est chiffré pour les téléphones du destinataire : le serveur voit quel pseudo écrit à quelle boîte, et quand.
// Un seul envoi en attente par personne et par destinataire. Les droits sont dans firestore.rules.
import { Bytes, collection, deleteDoc, doc, getDocs, limit, query, serverTimestamp, setDoc, updateDoc, writeBatch } from 'firebase/firestore';
import { fermer, fermerJson, ouvrir, ouvrirJson } from './coffre.js';
import { JOURS, lireResume, MAX_CLES, MAX_RECUS, resumeEnvoi } from './envoi.js';
import { nouvelId, nouvelleCle } from './groupe.js';
import { desceller, nouvellePaire, sceller, trousseauPret } from './pret-coffre.js';
import { souciPseudo } from './pseudo.js';
const clair = t => Object.assign(new Error(t), { clair: true }), pareil = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
export function ouvrirEnvois({ db, moi, lireSimple, commit, nom, v, empaqueter, deballer, alleger, cles = trousseauPret('pm-envois') }) {
  const B = (b, ...x) => doc(db, 'boites', b, ...x), lieu = (b, par, quoi) => `envoi|${b}|${par}|${quoi}`, heure = 'REQUEST_TIME';
  // La clé privée de ce téléphone ne le quitte pas. Un autre téléphone de la même personne a la sienne.
  const maPaire = async () => { const uid = moi(); let p = await cles.lire(uid); if (!p) { p = await nouvellePaire(); await cles.garder(uid, p); } return p; };
  const maBoite = async () => { const d = await lireSimple(`identites/${moi()}`); return d.exists() ? d.data() : null; }, clesDe = async b => { const d = await lireSimple(`boites/${b}`); return d.exists() ? d.data().cles.map(x => x.toUint8Array()) : []; };
  // Au premier pseudo, la boîte naît avec lui. Son numéro est tiré au hasard et ne change plus.
  const naitre = async () => { const boite = nouvelId(), { publique } = await maPaire(); return { boite, ecriture: { update: { name: nom(`boites/${boite}`), fields: { cles: v([publique]) } } } }; };
  async function assurer() { const x = await maBoite(); if (!x) return null; const { publique } = await maPaire(), l = await clesDe(x.boite); if (!l.some(k => pareil(k, publique))) await updateDoc(B(x.boite), { cles: [...l, publique].slice(-MAX_CLES).map(k => Bytes.fromUint8Array(k)) }); return x; }
  const jeter = async (b, par) => { const w = writeBatch(db); w.delete(B(b, 'colis', par, 'contenu', 'sejour')); w.delete(B(b, 'colis', par)); await w.commit(); };
  const cleDe = async (b, par, l) => { const p = await maPaire(); for (const x of l) { try { return (await desceller(p.privee, p.publique, lieu(b, par, 'cle'), x)).k; } catch { /* pour un autre de ses téléphones */ } } return null; };
  const colis = async (b, par) => { const d = await lireSimple(`boites/${b}/colis/${par}`); return d.exists() ? d.data() : null; };
  const envois = {
    envoyer: async (pseudo, sejour) => {
      const s = souciPseudo(pseudo); if (s) throw clair(s); const x = await maBoite(); if (!x) throw clair('Choisis d’abord ton pseudo.'); if (x.pseudo === pseudo) throw clair('C’est ton propre pseudo.');
      const place = await lireSimple(`pseudos/@${pseudo}`); if (!place.exists()) throw clair(`Personne n’a le pseudo @${pseudo}. Vérifie comment il s’écrit.`);
      const b = place.data().boite, par = x.boite; if (await colis(b, par)) throw clair(`@${pseudo} n’a pas encore répondu à ton dernier envoi.`); const l = await clesDe(b); if (!l.length) throw clair(`@${pseudo} ne peut pas recevoir d’itinéraire pour l’instant.`);
      const e = await empaqueter(sejour, () => alleger(sejour)), k = nouvelleCle(), [resume, donnees, scelles] = await Promise.all([fermerJson(k, lieu(b, par, 'resume'), resumeEnvoi(sejour)), fermer(k, lieu(b, par, 'sejour'), e.octets), Promise.all(l.map(c => sceller(c, lieu(b, par, 'cle'), { k })))]), date = t => ({ fieldPath: t, setToServerValue: heure });
      try { await commit([{ update: { name: nom(`boites/${b}/colis/${par}`), fields: { de: v(x.pseudo), resume: v(resume), cles: v(scelles), fin: { timestampValue: new Date(Date.now() + JOURS * 864e5).toISOString() } } }, updateTransforms: [date('le')] }, { update: { name: nom(`boites/${b}/colis/${par}/contenu/sejour`), fields: { gz: v(e.gz), donnees: v(donnees) } } }, { update: { name: nom(`envois/${moi()}`), fields: {} }, updateTransforms: [date('dernier')] }], 6e4); }
      // Bloqué, trop rapproché, boîte fermée : la même phrase, pour ne pas dire à quelqu'un qu'il est bloqué. Une réponse perdue en route : c'est peut-être déjà parti.
      catch (err) { if (err.code !== 'permission-denied') throw err; if (!await colis(b, par)) throw clair('Cet envoi n’est pas passé. Attends une minute, puis réessaie.'); }
    },
    // Ce qui m'attend. Rien n'entre dans mes séjours avant que j'accepte.
    recus: async () => {
      const x = await assurer(); if (!x) return []; const b = x.boite, l = (await getDocs(query(collection(db, 'boites', b, 'colis'), limit(MAX_RECUS)))).docs, r = [];
      for (const d of l) { const c = d.data(); if (c.fin.toMillis() < Date.now()) { await jeter(b, d.id).catch(() => {}); continue; } const k = await cleDe(b, d.id, c.cles.map(y => y.toUint8Array())); let resume = null; if (k) try { resume = lireResume(await ouvrirJson(k, lieu(b, d.id, 'resume'), c.resume.toUint8Array())); } catch { /* illisible : on le dit */ } r.push({ par: d.id, de: c.de, resume, quand: c.le?.toMillis?.() ?? 0 }); }
      return r.sort((a, z) => z.quand - a.quand);
    },
    ouvrir: async par => { const { boite: b } = await maBoite(), c = await colis(b, par); if (!c) throw clair('Cet envoi n’existe plus.'); const k = await cleDe(b, par, c.cles.map(y => y.toUint8Array())); if (!k) throw clair('Cet envoi ne s’ouvre pas sur ce téléphone.'); const d = (await lireSimple(`boites/${b}/colis/${par}/contenu/sejour`, 6e4)).data(); return deballer(d.gz, await ouvrir(k, lieu(b, par, 'sejour'), d.donnees.toUint8Array())); },
    effacer: async par => jeter((await maBoite()).boite, par),
    bloquer: async (par, de) => { const { boite: b } = await maBoite(); await setDoc(B(b, 'bloques', par), { de, le: serverTimestamp() }); await jeter(b, par); },
    bloques: async () => { const x = await maBoite(); return x ? (await getDocs(collection(db, 'boites', x.boite, 'bloques'))).docs.map(d => ({ par: d.id, de: d.data().de })) : []; },
    debloquer: async par => deleteDoc(B((await maBoite()).boite, 'bloques', par)),
  };
  // Avant d'effacer un compte : ce que la boîte contient.
  const vider = async b => { for (const d of (await getDocs(query(collection(db, 'boites', b, 'colis'), limit(MAX_RECUS)))).docs) await jeter(b, d.id); for (const d of (await getDocs(collection(db, 'boites', b, 'bloques'))).docs) await deleteDoc(d.ref); await cles.oublier(moi()).catch(() => {}); };
  return { envois, naitre, vider, outils: { B, maBoite, assurer, clesDe, maPaire } };
}
