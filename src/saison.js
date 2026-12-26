// Été, hiver, durée du jour : tout ce qui change avec la saison et l'hémisphère.
const rad = Math.PI / 180;
export function saisonDe(date, lat) { const m = new Date(`${date}T12:00:00Z`).getUTCMonth() + 1; if (Math.abs(lat) < 23) return 'ete'; const nord = lat > 0 ? m : (m + 5) % 12 + 1; return nord >= 12 || nord <= 4 ? 'hiver' : 'ete'; }
export const inter = (date, lat) => { const m = new Date(`${date}T12:00:00Z`).getUTCMonth() + 1, n = lat > 0 ? m : (m + 5) % 12 + 1; return n === 5 || n === 6 ? 'printemps' : n === 10 || n === 11 ? 'automne' : null; };
// Heures entre le lever et le coucher du soleil.
export function duréeJour(date, lat) { const j = Math.floor((new Date(`${date}T12:00:00Z`) - Date.UTC(+date.slice(0, 4), 0, 0)) / 864e5), d = 23.44 * Math.sin(2 * Math.PI * (j - 81) / 365) * rad, x = (Math.sin(-.833 * rad) - Math.sin(lat * rad) * Math.sin(d)) / (Math.cos(lat * rad) * Math.cos(d)); return x >= 1 ? 0 : x <= -1 ? 24 : 2 * Math.acos(x) / rad / 15; }
const BULLETINS = { fr: ['Météo-France', 'https://meteofrance.com/meteo-montagne'], it: ['AINEVA', 'https://bollettini.aineva.it/'], ch: ['SLF', 'https://www.slf.ch/fr/bulletin-davalanches-et-situation-nivologique.html'], at: ['lawinen.at', 'https://lawinen.at/'], no: ['Varsom', 'https://www.varsom.no/en/'], us: ['Avalanche.org', 'https://avalanche.org/'], ca: ['Avalanche Canada', 'https://avalanche.ca/'], nz: ['NZ Avalanche Advisory', 'https://www.avalanche.net.nz/'] };
export const bulletin = pays => BULLETINS[pays] || ['EAWS, services européens', 'https://www.avalanches.org/'];
// Du 16 septembre à fin novembre (16 mars à fin mai au sud) : les gardiens redescendent.
export const finSaison = (date, lat) => { const [, m, j] = date.split('-').map(Number), n = lat > 0 ? m : (m + 5) % 12 + 1; return Math.abs(lat) >= 23 && ((n === 9 && j > 15) || n === 10 || n === 11); };
