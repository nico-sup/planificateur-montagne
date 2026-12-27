// Positions simulées, prises dans le séjour d'essai. Usage : node points.mjs trace|ecart → « lat,lon » par ligne
import fs from 'node:fs'; const c = JSON.parse(fs.readFileSync(new URL('./sejour.json', import.meta.url))).props[0].etapes[0].coords, i = Math.floor(c.length / 10), quoi = process.argv[2] || 'trace';
const l = quoi === 'trace' ? c.slice(i, i + 5) : [0, 1, 2, 3, 4].map(k => [c[i][0] + .0004 * k, c[i][1] + .004 + .0002 * k]); console.log(l.map(p => `${p[1].toFixed(6)},${p[0].toFixed(6)}`).join('\n'));
