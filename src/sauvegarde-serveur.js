// La sauvegarde du téléphone, dans le compte. `sauvegardes/{uid}` existe : la sauvegarde est active, ou arrêtée si `non` y est noté. Dessous, `pieces` : chaque séjour, chaque activité et les réglages, compressés. Seul leur propriétaire les lit (firestore.rules).
// Une pièce trop lourde pour un document est coupée en parts, écrites et remplacées ensemble.
const PART = 900000, PARTS = 7, LONG = 12e4;
const clair = t => Object.assign(new Error(t), { clair: true }), nomPart = (cle, i) => `${cle}_${i}`;
export function couper(o) { const l = []; for (let i = 0; i < o.length || !i; i += PART) l.push(o.subarray(i, i + PART)); return l; }
// `uid` est redonné à chaque appel : si la personne a changé entre-temps, rien ne part sous un autre nom.
export function ouvrirSauvegarde({ moi, commit, interroger, lireSimple, lirePlusieurs, emballer, deballer, nom, v }) {
  const R = uid => { if (moi() !== uid) throw clair('Ce n’est plus le même compte.'); return `sauvegardes/${uid}`; }, heure = { fieldPath: 'le', setToServerValue: 'REQUEST_TIME' };
  const ids = async uid => (await interroger(R(uid), { select: { fields: [{ fieldPath: '__name__' }] }, from: [{ collectionId: 'pieces' }] })).flatMap(x => (x.document ? [x.document.name.split('/').pop()] : []));
  const vider = async uid => { const r = R(uid), l = await ids(uid); for (let i = 0; i < l.length; i += 200) await commit(l.slice(i, i + 200).map(x => ({ delete: nom(`${r}/pieces/${x}`) }))); };
  return {
    // 'oui', 'non' (arrêtée par la personne), ou null : jamais ouverte.
    etat: async uid => { const d = await lireSimple(R(uid)); return d.exists() ? (d.data().non ? 'non' : 'oui') : null; },
    // `neuve` : refusé si un autre téléphone vient de l'ouvrir ou de l'arrêter.
    ouvrir: async (uid, neuve = false) => commit([{ update: { name: nom(R(uid)), fields: {} }, updateTransforms: [heure], ...(neuve ? { currentDocument: { exists: false } } : {}) }]),
    // Rend le nombre de parts. `avant` : celles de la version précédente, pour effacer les parts en trop.
    envoyer: async (uid, cle, texte, avant = 0) => {
      const e = await emballer(JSON.parse(texte)), l = couper(e.octets); if (l.length > PARTS) throw Object.assign(clair('Trop lourd pour la sauvegarde.'), { code: 'trop-lourd' }); const r = R(uid);
      await commit([...l.map((o, i) => ({ update: { name: nom(`${r}/pieces/${nomPart(cle, i)}`), fields: { gz: v(e.gz), sur: v(l.length), donnees: v(o) } }, updateTransforms: [heure] })), ...Array.from({ length: Math.max(0, avant - l.length) }, (_, i) => ({ delete: nom(`${r}/pieces/${nomPart(cle, l.length + i)}`) }))], LONG); return l.length;
    },
    retirer: async (uid, cle, parts = 1) => commit(Array.from({ length: parts }, (_, i) => ({ delete: nom(`${R(uid)}/pieces/${nomPart(cle, i)}`) }))),
    // Ce que le compte garde : chaque pièce et son nombre de parts.
    liste: async uid => { const m = new Map(); for (const x of await ids(uid)) { const cle = x.slice(0, x.lastIndexOf('_')); m.set(cle, (m.get(cle) || 0) + 1); } return m; },
    lire: async (uid, cle, parts) => {
      const l = await lirePlusieurs(Array.from({ length: parts }, (_, i) => `${R(uid)}/pieces/${nomPart(cle, i)}`), LONG); if (!l.length || l.some(d => !d) || l[0].sur !== parts) throw clair('Cette pièce n’est pas complète.');
      const o = l.map(d => d.donnees.toUint8Array()), t = new Uint8Array(o.reduce((a, x) => a + x.length, 0)); let n = 0; for (const x of o) { t.set(x, n); n += x.length; } return deballer(l[0].gz, t);
    },
    // Le refus d'abord, pour qu'aucun téléphone n'écrive plus ; les pièces ensuite. Coupé au milieu, on peut recommencer.
    arreter: async uid => { const r = R(uid); await commit([{ update: { name: nom(r), fields: { non: v(true) } }, updateTransforms: [heure] }]); await vider(uid); },
    // Compte effacé : les pièces d'abord, la porte ensuite. Coupé au milieu, on peut recommencer.
    effacer: async uid => { await vider(uid); await commit([{ delete: nom(R(uid)) }]); },
  };
}
