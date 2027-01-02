// Le programme qui déclenche les notifications, chez Firebase. Il lit qui a demandé quoi à qui, jamais le contenu d'une invitation, chiffré pour son destinataire.
// La clé d'Apple est dans le coffre de Google (Secret Manager), jamais dans ce dépôt, qui est public. Mise en ligne : functions/LISEZ-MOI.md.
import { initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { defineSecret, defineString } from 'firebase-functions/params';
import { logger } from 'firebase-functions/logger';
import { onDocumentCreated, onDocumentWritten } from 'firebase-functions/firestore';
import { APPLE, envoyer } from './apple.js';
import { appelVers, bravoVers, commentaireVers, defiVers, lienVers, message, noterEnvoi } from './quoi.js';
initializeApp(); const db = getFirestore(), JOUR = 864e5;
const CLE = defineSecret('APNS_CLE'), CLE_ID = defineString('APNS_CLE_ID'), EQUIPE = defineString('APPLE_EQUIPE');
// À côté de la base (eur3). Trois à la fois au plus : une erreur ou un abus ne peut pas faire grimper la facture.
const reglages = { region: 'europe-west1', memory: '256MiB', maxInstances: 3, timeoutSeconds: 60, secrets: [CLE] };
async function prevenir(x) {
  if (!x) return; const l = (await db.collection('telephones').where('boite', '==', x.a).limit(10).get()).docs.filter(d => d.data().choix.includes(x.reglage || x.quoi)); if (!l.length) return;
  const maintenant = Date.now(), trace = db.doc(`avertis/${x.a}`);
  if (!await db.runTransaction(async t => { const vus = noterEnvoi((await t.get(trace)).data()?.vus, x, maintenant); if (vus) t.set(trace, { vus, le: FieldValue.serverTimestamp() }); return !!vus; })) return;
  const r = await envoyer(l.map(d => ({ jeton: d.id, corps: message(x.quoi, d.data().langue) })), { hote: process.env.FUNCTIONS_EMULATOR ? process.env.APNS_HOTE : APPLE, cle: CLE.value(), cleId: CLE_ID.value(), equipe: EQUIPE.value(), quoi: x.quoi, fin: x.fin || maintenant + 3 * JOUR });
  await Promise.all(r.filter(y => y.mort).map(y => db.doc(`telephones/${y.jeton}`).delete()));
  // Ni jeton, ni boîte dans le journal.
  for (const y of r) if (y.statut !== 200) logger.warn('notification refusée', { quoi: x.quoi, statut: y.statut, raison: y.raison });
}
export const lien = onDocumentWritten({ ...reglages, document: 'boites/{b}/liens/{par}' }, async e => {
  const { b, par } = e.params, avant = e.data.before.data(), apres = e.data.after.data(); if (!apres || avant?.type === apres.type) return;
  await prevenir(lienVers(b, par, avant, apres, apres.type === 'ami' ? (await db.doc(`boites/${par}/liens/${b}`).get()).data() : null));
});
export const appel = onDocumentWritten({ ...reglages, document: 'boites/{b}/appels/{par}' }, e => prevenir(appelVers(e.params.b, e.params.par, e.data.before.data(), e.data.after.data(), Date.now())));
export const bravo = onDocumentWritten({ ...reglages, document: 'boites/{b}/bravos/{par}' }, e => prevenir(bravoVers(e.params.b, e.params.par, e.data.before.data(), e.data.after.data())));
export const defi = onDocumentCreated({ ...reglages, document: 'boites/{b}/defis/{id}' }, e => prevenir(defiVers(e.params.b, e.data?.data())));
// Le texte du commentaire n'est ni lu, ni envoyé.
export const commentaire = onDocumentCreated({ ...reglages, document: 'publics/{uid}/posts/{id}/commentaires/{c}' }, async e => {
  const { uid } = e.params, par = e.data?.data().par; if (!par || par === uid) return; const [a, de] = await Promise.all([uid, par].map(async u => (await db.doc(`identites/${u}`).get()).data()?.boite));
  await prevenir(commentaireVers(uid, par, a, de));
});
