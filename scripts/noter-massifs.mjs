// Refait les notes sur les cartes déjà en réserve, sans rien demander aux serveurs : à lancer quand les règles de l'app changent.
// node scripts/noter-massifs.mjs <dossier de réserve> [part/parts] [essais, ex. v2,v4], par exemple 2/5 pour la deuxième moitié de cinq lancées ensemble. Ensuite : ecrire-massifs.mjs.
import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto';
import candidats from './massifs-candidats.mjs'; import { RAYON, evaluer } from './evaluer.mjs'; import { decoder } from '../tests/png.mjs'; import { chargerTout } from '../src/services.js';
const [,, reserve = '/tmp/massifs', part = '1/1', seuls = ''] = process.argv, [i, n] = part.split('/').map(Number), sortie = path.join(reserve, `notes-${i}-${n}${seuls && `-${seuls.replaceAll(',', '')}`}.json`), l = {};
globalThis.fetch = async (u, o = {}) => { const f = path.join(reserve, createHash('sha1').update(`${u}|${o.body || ''}`).digest('hex')); if (!fs.existsSync(f)) throw new Error('hors de la réserve'); return new Response(fs.readFileSync(f)); };
for (const m of candidats.filter((_, k) => k % n === i - 1)) { try { const z = await chargerTout(m.coord, RAYON, () => {}, decoder); if (!z.reseau) throw new Error('réseau absent'); l[`${m.pays}|${m.lieu}`] = await evaluer(m, z, seuls ? seuls.split(',') : null); } catch (e) { console.log(m.lieu, ':', e.message.slice(0, 80)); } fs.writeFileSync(sortie, JSON.stringify(l)); }
console.log(part, Object.keys(l).length, 'massifs notés');
