// Le défi que la personne crée. Calculs purs.
// « perso:km:mois:trail+rando » : ce qu'on compte, sur quelle durée, quelles activités (« tout » : toutes). Aucun texte libre : rien à modérer.
// Via ferrata, alpinisme, ski de rando choisis un par un : sur l'année seulement. Personne ne doit se sentir pressé d'y aller cette semaine.
import { jourDuRang, NOMS } from './defi.js';
import { sansGps } from './libre.js';
const PRUDENTS = ['ferrata', 'alpi', 'skirando'], COMPTES = ['fois', 'km', 'm', 'h'], PERIODES = ['sem', 'mois', 'an'];
const DEPART = { fois: [3, 10, 50], km: [20, 50, 500], m: [500, 2000, 20000], h: [3, 10, 100] }, PLAFOND = { fois: [14, 60, 400], km: [200, 600, 5000], m: [10000, 30000, 200000], h: [40, 150, 1500] };
export const avecGps = l => !l.length || l.some(k => !sansGps(k)), sansPresse = l => l.some(k => PRUDENTS.includes(k));
// Toujours un défi possible : pas de kilomètres sans GPS, pas de délai court pour les sports de prudence.
export const ecrirePerso = ({ u, d, l }) => `perso:${['km', 'm'].includes(u) && !avecGps(l) ? 'fois' : u}:${sansPresse(l) ? 'an' : d}:${Object.keys(NOMS).filter(k => l.includes(k)).join('+') || 'tout'}`;
export function lirePerso(c) { const [p, u, d, t] = typeof c === 'string' ? c.split(':') : []; if (p !== 'perso') return null; const l = t === 'tout' ? [] : (t || '').split('+'); return COMPTES.includes(u) && PERIODES.includes(d) && l.every(k => NOMS[k]) && ecrirePerso({ u, d, l }) === c ? { u, d, l } : null; }
const de = (table, { u, d }) => table[u][PERIODES.indexOf(d)]; export const butDepart = x => de(DEPART, x), butMax = x => de(PLAFOND, x);
// Le premier jour de la période en cours, en rang dans l'année.
export function debutDe(d, r) { if (d === 'an') return 0; const j = new Date(`${jourDuRang(r.an, r.ici)}T12:00:00Z`); return Math.max(0, r.ici - (d === 'mois' ? j.getUTCDate() - 1 : (j.getUTCDay() + 6) % 7)); }
export function mesurePerso(r, { u, d, l }) { const debut = debutDe(d, r), s = (r.suite || []).filter(x => x.i >= debut && (!l.length || l.includes(x.k))), t = k => s.reduce((a, x) => a + (x[k] || 0), 0); return u === 'fois' ? s.length : u === 'km' ? Math.round(t('km') * 10) / 10 : u === 'm' ? Math.round(t('m')) : Math.round(t('s') / 360) / 10; }
export const duree = c => ({ sem: 'cette semaine', mois: 'ce mois-ci', an: 'cette année' })[lirePerso(c)?.d] || '';
export const unitePerso = ({ u }, n) => ({ fois: ['activité', 'activités'], km: ['km', 'km'], m: ['m de montée', 'm de montée'], h: ['heure', 'heures'] })[u][n >= 2 ? 1 : 0];
export const nomPerso = ({ l }) => (!l.length ? 'Toutes mes activités' : l.length < 3 ? l.map(k => NOMS[k]).join(' et ') : `${l.length} activités au choix`);
