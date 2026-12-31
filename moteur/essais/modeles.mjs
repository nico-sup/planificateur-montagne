// Écrit ce que le code du site calcule, pour que le moteur Kotlin soit comparé à lui. Usage : node modeles.mjs <fichier>
import fs from 'node:fs';
import { avancer, creer, continuer, pauser } from '../../src/activite.js';
import { doitPartir, vitesse } from '../../src/direct.js';
import { ajouterFil } from '../../src/groupe.js';
let g = 7; const h = () => (g = (g * 16807) % 2147483647) / 2147483647, bruit = m => (h() + h() + h() - 1.5) * m;
const T0 = 1.7e12, l = [];
const aller = Array.from({ length: 90 }, (_, i) => [6 + i * .0007, 45 + Math.sin(i / 9) * .004, 1500 + i * 8]), etapes = [[...aller, ...aller.slice(0, -1).reverse()], Array.from({ length: 60 }, (_, i) => [6 + i * .0005, 45.001 + i * .0006, 1500 + i * 11])];
const etats = [];
for (const [type, libre, k] of [['trail', true, 0], ['rando', true, 0], ['ferrata', true, 0], ['rando', false, 0], ['rando', false, 1], ['skirando', false, 0]]) for (const baro of [false, true]) {
  const a = creer({ sejour: 's', i: 0, nom: 'n', j: k, type, libre, quand: T0 }), t = libre ? null : { etapes: etapes.map(c => ({ coords: c })) }, c = etapes[k], mesures = [], pauses = []; let q = T0 + 4000, fil = '', recents = [], d = null; const envois = [];
  for (let i = 1; i < c.length; i++) for (let f = 0; f < 4; f++) {
    if (i === 40 && f === 0) q += 9e5; // un trou de quinze minutes
    if (i === 20 && f === 0) { pauser(a, q); pauses.push(`P;1;${q}`); mesures.push(pauses.at(-1)); } if (i === 23 && f === 0) { continuer(a, q); mesures.push(`P;0;${q}`); }
    if (i > 40 && i < 46) { q += 1000; continue; }
    const p = [c[i - 1][0] + (c[i][0] - c[i - 1][0]) * f / 4 + bruit(8e-5), c[i - 1][1] + (c[i][1] - c[i - 1][1]) * f / 4 + bruit(6e-5)], precision = h() < .05 ? 80 : 4 + h() * 20, alt = h() < .1 ? null : 1500 + i * 8 + bruit(30); q += Math.round(3000 + h() * 9000);
    avancer(a, t, { p, precision, alt, quand: q, baro }); mesures.push(`M;${q};${p[0]};${p[1]};${precision};${alt ?? ''};${baro ? 1 : 0}`);
    recents = [...recents.filter(x => q - x.quand <= 2e4), { p, quand: q }]; fil = ajouterFil(fil, p, q); const v = vitesse(recents, q + 500), o = { vu: i % 20 < 10, yeux: i % 33 < 5, course: libre }, oui = doitPartir(d, { p, quand: q, v }, q + 500, o); if (oui) d = { t: q + 500, quand: q, p, v, regarde: o.yeux ? q + 90500 : 0 }; envois.push(`E;${oui ? 1 : 0};${v ? v.join(',') : ''};${o.vu ? 1 : 0};${o.yeux ? 1 : 0}`); mesures.push(envois.at(-1));
  }
  l.push(`A;${T0};${type};${libre};${k}`, `T;${libre ? '' : etapes.map(e => e.map(x => x.join(',')).join(' ')).join('|')}`, ...mesures, `F;${fil.replaceAll(';', ' ')}`, `R;${a.km};${a.dplus};${a.dmoins};${a.mouvement};${a.estime};${a.pts.length};${a.la.km};${a.la.j}`);
}
fs.writeFileSync(process.argv[2], l.join('\n'));
