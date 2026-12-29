// Positions simulées, prises dans le séjour d'essai. Usage : node points.mjs trace|marche|ecart → « lat,lon » par ligne
import fs from 'node:fs'; const c = JSON.parse(fs.readFileSync(new URL('./sejour.json', import.meta.url))).props[0].etapes[0].coords, i = Math.floor(c.length / 10), quoi = process.argv[2] || 'trace';
// Un pas de 12 m environ, pour une allure de marche.
function marche() { const o = [c[i + 4]]; for (let k = i + 5; o.length < 22; k++) { const a = o.at(-1), b = c[k], m = Math.hypot((b[0] - a[0]) * 78000, (b[1] - a[1]) * 111000), n = Math.floor(m / 12); for (let q = 1; q <= n; q++) o.push([a[0] + (b[0] - a[0]) * q / n, a[1] + (b[1] - a[1]) * q / n]); } return o.slice(0, 22); }
const l = quoi === 'marche' ? marche() : quoi === 'trace' ? c.slice(i, i + 5) : [0, 1, 2, 3, 4].map(k => [c[i][0] + .0004 * k, c[i][1] + .004 + .0002 * k]); console.log(l.map(p => `${p[1].toFixed(6)},${p[0].toFixed(6)}`).join('\n'));
