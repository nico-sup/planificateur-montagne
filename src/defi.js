// Le défi « une activité par jour » : les jours bougés dans l'année, la série, les types. Calculs purs, à partir des activités déjà gardées sur le téléphone.
// Il ne pousse jamais à sortir blessé, malade ou par mauvais temps : un jour manqué n'efface rien, dix minutes suffisent, et un jour de repos par semaine ne casse pas la série.
import { ecrire, lireStock } from './stockage.js';
import { TYPES } from './libre.js';
export const ASSEZ = 600, REPOS = 7; // secondes ; un repos tous les sept jours
export const NOMS = Object.fromEntries(Object.entries(TYPES).map(([k, [n]]) => [k, n]));
export const pictoDe = k => TYPES[k]?.[1] || 'chrono';
const iso = t => new Date(t).toLocaleDateString('sv-SE'), rang = d => Math.round((Date.parse(`${d}T12:00:00Z`) - Date.parse(`${d.slice(0, 4)}-01-01T12:00:00Z`)) / 864e5);
export const jourDuRang = (an, i) => new Date(Date.UTC(an, 0, 1 + i, 12)).toISOString().slice(0, 10), joursDe = an => rang(`${an}-12-31`) + 1;
export const aujourdhui = () => iso(Date.now());
// Un séjour ajouté d'un bloc compte jour par jour.
export const parJour = l => l.flatMap(a => (a.x.etapes ? a.x.etapes.map(e => ({ ...a, x: { ...a.x, ...e, etapes: undefined } })) : [a]));
export const compte = x => x.duree >= ASSEZ || x.km >= 1;
const sorteDe = x => { const k = x.type || x.sorte; return NOMS[k] ? k : 'rando'; };

// La série et la meilleure. Aujourd'hui pas encore fait n'est pas un jour manqué.
export function series(jours, fin) {
  let n = 0, mieux = 0, repos = -REPOS; const dernier = jours[fin] === '1' ? fin : fin - 1;
  for (let i = 0; i <= dernier; i++) if (jours[i] === '1') mieux = Math.max(mieux, ++n); else if (n && i - repos >= REPOS) repos = i; else { n = 0; repos = -REPOS; }
  return { serie: n, record: mieux };
}
// `l` : les activités du journal. `jours` : un chiffre par jour de l'année, 1 si l'on a bougé.
export function annee(l, an = +aujourdhui().slice(0, 4), auj = aujourdhui()) {
  const nbJours = joursDe(an), t = Array(nbJours).fill('0'), types = {}, suite = []; let total = 0;
  for (const { x } of parJour(l)) { const d = iso(x.debut); if (+d.slice(0, 4) !== an || !compte(x)) continue; t[rang(d)] = '1'; total++; const k = sorteDe(x); types[k] = (types[k] || 0) + 1; suite.push({ i: rang(d), k, km: x.km, m: x.dplus, s: x.duree }); }
  return { ...bilan({ an, jours: t.join(''), types, total }, auj), suite }; // `suite` reste sur le téléphone
}
// Le même calcul sert pour un ami : lui n'envoie que ces quatre choses.
export function bilan({ an, jours, types, total }, auj = aujourdhui()) {
  const cette = +auj.slice(0, 4) === an, ici = cette ? rang(auj) : jours.length - 1, mois = Array(12).fill(0); [...jours].forEach((c, i) => { if (c === '1') mois[+jourDuRang(an, i).slice(5, 7) - 1]++; });
  return { an, jours, types, total, ici, n: mois.reduce((a, b) => a + b, 0), fait: cette && jours[ici] === '1', mois, ...series(jours, ici) };
}
// Ce qui voyage : les types tiennent dans un petit texte, « rando:12,yoga:3 ». Ce qui arrive bancal est ignoré.
export const ecrireTypes = t => Object.entries(t).map(([k, n]) => `${k}:${n}`).join();
export function lirePublic(x) {
  const an = Number(x?.an), total = Number(x?.total); if (!Number.isInteger(an) || an < 2020 || an > 2100 || typeof x.jours !== 'string' || !/^[01]+$/.test(x.jours) || x.jours.length !== joursDe(an) || !Number.isInteger(total)) return null;
  return { an, jours: x.jours, total, choix: x.choix, but: Number(x.but) || null, ...(x.v >= 0 && Number.isInteger(x.debut) ? { v: x.v, debut: x.debut } : {}), types: Object.fromEntries(String(x.types || '').split(',').map(y => y.split(':')).filter(([k, n]) => NOMS[k] && +n > 0).map(([k, n]) => [k, +n])) };
}
// Les sept jours de la semaine en cours : lundi d'abord. null : hors de l'année.
export function semaine(r) { const d = new Date(Date.UTC(r.an, 0, 1 + r.ici, 12)), lundi = r.ici - (d.getUTCDay() + 6) % 7; return [...Array(7)].map((_, k) => { const i = lundi + k; return { i, fait: r.jours[i] === '1', auj: i === r.ici, futur: i > r.ici }; }); }

// ---- Les timbres : premières distances, premières fois, jours bougés ----
// À l'arrondi affiché : 4,96 km s'écrit « 5 km », la montre et l'app ne se contredisent pas.
const A_PIED = ['rando', 'trail', 'alpi', 'raquettes'], rond = v => Math.round(v * 10) / 10;
export function exploitsDefi(l) {
  const sortes = new Set(); let uneFois = 0, an = '', jours = new Set(), parAn = 0; const suite = parJour(l).sort((a, b) => a.x.debut - b.x.debut).map(({ x }) => {
    const d = iso(x.debut), k = sorteDe(x); if (A_PIED.includes(k)) uneFois = Math.max(uneFois, rond(x.km)); if (compte(x)) { sortes.add(k); if (d.slice(0, 4) !== an) { an = d.slice(0, 4); jours = new Set(); } jours.add(d); parAn = Math.max(parAn, jours.size); }
    return { date: d, uneFois, sortes: new Set(sortes), parAn };
  });
  return suite;
}

// Une activité a changé de type : les timbres que l'ancien type avait donnés suivent. `cartes` : ceux qui se datent une fois pour toutes, chacun avec `val` et `but`.
// Un jour retenu qui ne vient pas de ces activités (l'une d'elles a été supprimée depuis) ne bouge pas.
export function datesCorrigees(cartes, dates, avant, apres) {
  const jour = (suite, q) => suite.find(x => q.val(x) >= q.but)?.date, [a, b] = [avant, apres].map(exploitsDefi), r = { ...dates };
  for (const q of cartes) if (r[q.id] && r[q.id] === jour(a, q)) { const d = jour(b, q); if (d) r[q.id] = d; else delete r[q.id]; }
  return r;
}
// ---- Ce que la personne a choisi, et les timbres atteints ----
// { depuis : jour où le défi a été lancé, choix, but, an, sport : le défi choisi et son objectif (src/choix-defi.js ; sans choix, une activité par jour), montre : visible sur le profil, autres : les défis suivants, mêmes champs (choix, but, an, sport), pour soi seul, dates : { timbre : jour } }. Un timbre gagné reste, même si l'activité est supprimée.
const CLE = 'pm-defi';
export const lireDefi = () => { try { const x = JSON.parse(lireStock(localStorage, CLE)); return x && typeof x === 'object' && !Array.isArray(x) ? { dates: {}, ...x } : { dates: {} }; } catch { return { dates: {} }; } };
export const noterDefi = plus => { const x = { ...lireDefi(), ...plus }; ecrire(localStorage, CLE, JSON.stringify(x)); return x; };
