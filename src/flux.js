// Lecture d'une grosse réponse OpenStreetMap au fil de l'eau : chaque chemin est lu, réduit, puis oublié.
// Un fichier de 20 Mo lu d'un bloc en demandait dix fois plus, trop pour un téléphone.
const LOT = 400;
export class ReponseIncomplete extends Error {}
const silence = (promesse, ms) => { let t; return Promise.race([promesse, new Promise((_, non) => { t = setTimeout(() => non(new ReponseIncomplete('le téléchargement s’est arrêté')), ms); })]).finally(() => clearTimeout(t)); };
export async function* morceaux(reponse, muet = 20000) {
  if (!reponse.body?.getReader) { yield await reponse.text(); return; }
  const l = reponse.body.getReader(), d = new TextDecoder(); let fini = false;
  try { for (;;) { const { done, value } = await silence(l.read(), muet); if (done) break; yield d.decode(value, { stream: true }); } fini = true; const f = d.decode(); if (f) yield f; } finally { if (!fini) l.cancel().catch(() => {}); }
}
// Le serveur signale parfois un calcul coupé en cours de route : les sentiers reçus sont alors partiels, donc inutilisables.
const verifier = remarque => { if (/error|timed out|out of memory/i.test(remarque || '')) throw new ReponseIncomplete(remarque.slice(0, 140)); };
// Appelle `recevoir` par lots d'éléments. Refuse toute réponse tronquée : mieux vaut réessayer que planifier sur une carte à trous.
export async function lireElements(reponse, recevoir, muet) {
  let t = '', mode = '', lot = [], n = 0; const vider = () => { if (lot.length) { recevoir(lot); lot = []; } };
  for await (const m of morceaux(reponse, muet)) {
    t += m; if (mode === 'entier') continue;
    if (!mode) { const i = t.indexOf('"elements":'); if (i < 0) continue; const j = i + 11, f = t.slice(j).match(/^\s*\[([^\S\n]*\n)?/); if (!f || t.length < j + f[0].length + 1) continue; if (!f[1]) { mode = 'entier'; continue; } mode = 'flux'; t = t.slice(j + f[0].length); }
    // Mise en page du serveur : chaque élément commence et finit par une accolade en début de ligne.
    let p = 0; for (;;) { let a = p; while (a < t.length && (t[a] === ',' || t[a] <= ' ')) a++; if (t[a] !== '{') { p = a; break; } const z = t.indexOf('\n}', a); if (z < 0 || z + 2 >= t.length) { p = a; break; } lot.push(JSON.parse(t.slice(a, z + 2))); n++; p = z + 2; if (lot.length >= LOT) vider(); }
    t = t.slice(p); if (t[0] === ']') mode = 'fin';
    if (mode === 'fin') continue;
  }
  if (mode === 'fin') { if (!/\}\s*$/.test(t)) throw new ReponseIncomplete('réponse coupée'); verifier(t.match(/"remark":\s*"((?:[^"\\]|\\.)*)"/)?.[1]); vider(); return n; }
  if (mode === 'flux') throw new ReponseIncomplete('réponse coupée');
  let j; try { j = JSON.parse(t); } catch { throw new ReponseIncomplete('réponse illisible'); } if (!Array.isArray(j.elements)) throw new ReponseIncomplete('réponse vide'); verifier(j.remark); t = '';
  for (let i = 0; i < j.elements.length; i += LOT) recevoir(j.elements.slice(i, i + LOT)); return j.elements.length;
}
// Une ligne de texte par lot : la réserve de l'appareil se relit elle aussi au fil de l'eau.
export async function lireLignes(reponse, recevoir) {
  let t = '', n = 0; for await (const m of morceaux(reponse)) { t += m; let p = 0; for (let i; (i = t.indexOf('\n', p)) >= 0; p = i + 1) if (i > p) { recevoir(JSON.parse(t.slice(p, i))); n++; } t = t.slice(p); }
  if (t.trim()) throw new ReponseIncomplete('réserve abîmée'); return n;
}
