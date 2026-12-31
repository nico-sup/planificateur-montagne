// Envoi direct aux serveurs d'Apple. Aucun autre service ne voit passer les notifications.
import http2 from 'node:http2';
import { sign } from 'node:crypto';
const b64 = x => Buffer.from(JSON.stringify(x)).toString('base64url');
export const APPLE = 'https://api.push.apple.com', SUJET = 'io.github.nicosup.altisente';
// Apple refuse un laissez-passer de plus d'une heure, et ceux refaits trop souvent.
let garde = null;
export function laissezPasser({ cle, cleId, equipe }, maintenant = Date.now()) {
  if (garde?.cleId === cleId && garde.cle === cle && maintenant - garde.le < 40 * 6e4) return garde.jeton;
  const corps = `${b64({ alg: 'ES256', kid: cleId })}.${b64({ iss: equipe, iat: Math.floor(maintenant / 1000) })}`;
  garde = { cle, cleId, le: maintenant, jeton: `${corps}.${sign('sha256', Buffer.from(corps), { key: cle, dsaEncoding: 'ieee-p1363' }).toString('base64url')}` }; return garde.jeton;
}
const un = (session, jeton, entetes, corps) => new Promise((ok, non) => {
  const q = session.request({ ':method': 'POST', ':path': `/3/device/${jeton}`, ...entetes }); let statut = 0, texte = ''; q.setEncoding('utf8'); q.setTimeout(10000, () => { q.close(); non(new Error('Apple ne répond pas')); });
  q.on('response', h => { statut = h[':status']; }); q.on('data', d => { texte += d; }); q.on('error', non);
  q.on('end', () => { let raison = ''; try { raison = JSON.parse(texte).reason || ''; } catch { /* réponse vide : c'est parti */ } ok({ statut, raison }); }); q.end(corps);
});
// `envois` : [{ jeton, corps }]. Rend, pour chacun, { jeton, statut, raison, mort }. `mort` : l'app n'est plus sur ce téléphone, ce jeton ne servira plus.
export async function envoyer(envois, { hote = APPLE, fin, quoi, ...acces }) {
  const entetes = { authorization: `bearer ${laissezPasser(acces)}`, 'apns-topic': SUJET, 'apns-push-type': 'alert', 'apns-priority': '10', 'apns-expiration': String(Math.floor(fin / 1000)), 'apns-collapse-id': quoi };
  const session = http2.connect(hote); let panne = null; session.on('error', e => { panne = e; });
  try {
    return await Promise.all(envois.map(async ({ jeton, corps }) => {
      let r = { statut: 0, raison: '' }; for (let i = 0; i < 2; i++) { try { r = await un(session, jeton, entetes, JSON.stringify(corps)); } catch (e) { r = { statut: 0, raison: (panne || e).message }; } if (r.statut && r.statut < 500 && r.statut !== 429) break; }
      return { jeton, ...r, mort: r.statut === 410 || r.raison === 'BadDeviceToken' };
    }));
  } finally { session.close(); }
}
