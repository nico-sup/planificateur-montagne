// Météo des 7 prochains jours, heure par heure, au point haut de chaque étape. Croisée avec l'horaire de marche : où seras-tu quand l'orage éclate ?
// Règle : une donnée absente ne vaut jamais « favorable », et on quitte les hauteurs une heure avant le premier risque.
import { jourDe } from './calendrier.js';
import { cumul } from './geo.js';
import { horsLigne } from './reserve.js';
import { duréeJour } from './saison.js';
import { fermeLe } from './toit.js';
export const PAUSES = 1.2, MARGE = 1, JOURS = 7;
const JOUR = 864e5, HORAIRES = { weather_code: 'code', temperature_2m: 't', precipitation: 'pluie', precipitation_probability: 'prob', cape: 'cape', wind_gusts_10m: 'raf', freezing_level_height: 'iso', snowfall: 'neige', visibility: 'vis' };
export const VERDICTS = [{ nom: 'Favorable', signe: '✓' }, { nom: 'À adapter', signe: '!' }, { nom: 'Déconseillé', signe: '×' }];
export const heure = h => { const m = Math.round(h * 4) * 15, x = Math.floor(m / 60) % 24, r = m % 60; return `${x}\u00a0h${r ? `\u00a0${String(r).padStart(2, '0')}` : ''}`; };
export const fiabiliteJour = j => (j <= 1 ? 'fiable' : j <= 3 ? 'assez fiable' : 'tendance, à relire');
export const pointHaut = e => e.coords.reduce((a, c) => (c[2] > a[2] ? c : a));
// Lever et coucher en heures depuis minuit du jour. Coucher après minuit (Islande en juin) : 24,2. Soleil de minuit : 0 et 24. Nuit polaire : 12 et 12.
export function soleil(jour, lever, coucher, lat) {
  const h = s => { const v = typeof s === 'string' ? (Date.parse(`${s.slice(0, 16)}Z`) - Date.parse(jour)) / 36e5 : NaN; return v > -6 && v < 30 ? v : NaN; }, a = h(lever), d = duréeJour(jour, lat); let b = h(coucher); if (b < a && b + 24 < 30) b += 24;
  if (d >= 24 || d <= 0 || !(b - a > .2) || Math.abs(b - a - d) > 3) return d >= 23.9 ? [0, 24] : d <= .1 ? [12, 12] : Number.isFinite(a) && b - a > .2 ? [a, b] : [12.5 - d / 2, 12.5 + d / 2]; // service muet ou incohérent : durée du jour calculée ici
  return [a, b];
}
// Une seule demande pour toutes les étapes utiles.
export async function lirePrevisions(etapes, premier = 0) {
  const l = etapes.slice(premier, premier + JOURS).map(pointHaut), u = new URL('https://api.open-meteo.com/v1/forecast'); u.search = new URLSearchParams({ latitude: l.map(c => c[1].toFixed(3)).join(), longitude: l.map(c => c[0].toFixed(3)).join(), elevation: l.map(c => Math.round(c[2])).join(), hourly: Object.keys(HORAIRES).join(), daily: 'sunrise,sunset', forecast_days: JOURS, timezone: 'auto' });
  const lire = () => fetch(u, { signal: AbortSignal.timeout(20000) }), r = await lire().catch(e => { if (horsLigne()) throw e; return lire(); }).catch(() => { throw new Error('Pas de réseau, ou le service météo ne répond pas.'); }); if (r.status === 429) throw new Error('Le quota météo gratuit du jour est atteint sur cette connexion.'); if (!r.ok) throw new Error('Le service météo ne répond pas. Réessaie dans un moment.');
  const j = await r.json(), p = Array.isArray(j) ? j : [j]; if (p.length !== l.length || p.some(x => !x.hourly?.time?.length)) throw new Error('Prévision incomplète. Réessaie dans un moment.');
  return { lu: Date.now(), premier, debut: p[0].hourly.time[0].slice(0, 10), decalage: p[0].utc_offset_seconds || 0, points: p.map((x, i) => { const s = Array.from({ length: JOURS }, (_, k) => soleil(new Date(Date.parse(p[0].hourly.time[0].slice(0, 10)) + k * JOUR).toISOString().slice(0, 10), x.daily?.sunrise?.[k], x.daily?.sunset?.[k], l[i][1])); return { z: Math.round(l[i][2]), lever: s.map(v => v[0]), coucher: s.map(v => v[1]), ...Object.fromEntries(Object.entries(HORAIRES).map(([k, v]) => [v, x.hourly[k] || []])) }; }) };
}
// Jour et heure qu'il est là-bas : 0 = premier jour de la prévision.
export function maintenant(m, t = Date.now()) { const d = new Date(t + m.decalage * 1000), jour = Math.round((Date.parse(d.toISOString().slice(0, 10)) - Date.parse(m.debut)) / JOUR); return { jour, h: d.getUTCHours() + d.getUTCMinutes() / 60 }; }
export const dateDe = (m, j) => new Date(Date.parse(m.debut) + j * JOUR).toISOString().slice(0, 10);
export const indexDe = (m, date) => Math.round((Date.parse(date) - Date.parse(m.debut)) / JOUR);
export const ageHeures = (m, t = Date.now()) => (t - m.lu) / 36e5;

// ---- L'horaire de marche ----
// Heures de marche écoulées au kilomètre donné, d'après les passages de la journée : une montée prend plus de temps qu'une descente.
export function tempsA(e, km) { const l = e.sections || []; if (!l.length) return e.heures * Math.min(1, km / Math.max(.1, e.km)); for (const s of l) if (km <= s.km0 + s.km + 1e-6) return s.debut + s.heures * Math.max(0, Math.min(1, (km - s.km0) / Math.max(.01, s.km))); return e.heures; }
// La partie haute : du premier au dernier point à moins de 250 m du sommet du jour, passages délicats compris.
export function partieHaute(e) { const d = cumul(e.coords), z = Math.max(...e.coords.map(c => c[2])) - 250; let a = -1, b = 0; e.coords.forEach((c, i) => { if (c[2] >= z) { if (a < 0) a = d[i] / 1000; b = d[i] / 1000; } }); for (const s of e.sections || []) for (const q of s.points || []) if (q.n >= 2) { a = Math.min(a, q.km0); b = Math.max(b, q.km1); } return [a, b]; }

// ---- Les dangers, heure par heure ----
const at = (l, j, h) => l?.[j * 24 + h] ?? null, plage = (p, k, j, a, b) => { const o = []; for (let h = Math.floor(a); h <= Math.ceil(b); h++) { const v = j * 24 + h >= 0 ? at(p[k], j, h) : null; if (v != null) o.push(v); } return o; }, somme = l => l.reduce((x, y) => x + y, 0), max = l => (l.length ? Math.max(...l) : null);
// 2 : orage annoncé. 1 : air instable et averses probables. 0 : rien. null : inconnu.
export function orage(p, j, h) { const c = at(p.code, j, h), e = at(p.cape, j, h), q = at(p.prob, j, h); if (c >= 95) return 2; if (e == null || q == null) return c == null ? null : c >= 80 && c <= 82 ? 1 : 0; return (e >= 800 && q >= 25) || (e >= 400 && q >= 45) || (c >= 80 && c <= 82 && e >= 250) ? 1 : 0; }
// Une valeur horaire couvre l'heure qui précède : le risque commence donc une heure plus tôt.
export function orages(p, j) { const l = []; for (let h = 1; h <= 23; h++) { const n = orage(p, j, h); if (!n) continue; const d = l.at(-1); if (d && d.b === h - 1) { d.b = h; d.n = Math.max(d.n, n); } else l.push({ a: h - 1, b: h, n }); } return l; }

// Température ressentie (formule canadienne et américaine), vent en km/h.
export const ressenti = (t, v) => (t > 10 || v < 5 ? t : Math.min(t, 13.12 + .6215 * t - 11.37 * v ** .16 + .3965 * t * v ** .16));
// Le service compte la neige fondue dans la pluie (7 cm de neige pour 10 mm d'eau) : on la retire heure par heure, sinon la même averse alerterait deux fois.
export function pluieSeule(p, j, a, b) { let s = 0; for (let h = Math.floor(a); h <= Math.ceil(b); h++) { if (j * 24 + h < 0) continue; const e = at(p.pluie, j, h), n = at(p.neige, j, h); if (e != null) s += Math.max(0, e - (n || 0) * 10 / 7); } return s < .05 ? 0 : s; }
// ---- Une étape, un jour ----
export function jugerJour(e, p, j, { hiver = false, tot = null } = {}) {
  if (!p || j < 0 || j >= JOURS || p.code.slice(j * 24, j * 24 + 24).filter(v => v != null).length < 20) return { verdict: null, motifs: ['Pas de prévision pour ce jour'], orages: [], solutions: [] };
  const [ka, kb] = partieHaute(e), ta = tempsA(e, ka) * PAUSES, tb = tempsA(e, kb) * PAUSES, dur = e.heures * PAUSES, lever = p.lever[j], coucher = p.coucher[j], premiere = Math.max(tot ?? 0, 4, Math.ceil((lever - 1) * 4) / 4), O = orages(p, j), motifs = [];
  const horaire = d => ({ depart: d, haut: d + ta, finHaut: d + tb, arrivee: d + dur }), choc = d => { const x = horaire(d); let n = 0; for (const o of O) { if (o.a < x.finHaut + MARGE && o.b + .5 > x.haut) n = 2; else if (o.a < x.arrivee && o.b + .5 > d) n = Math.max(n, 1); } return n; };
  let normal = Math.max(premiere, Math.min(8, Math.floor((coucher - 1 - dur) * 4) / 4)); const court = normal + dur > coucher - .5; if (tot != null && normal < tot) normal = tot;
  const pas = []; for (let d = premiere; d <= 13; d += .25) pas.push(d); let depart = normal, verdict = 0, regle = null; const c0 = choc(normal), monter = (v, texte) => { verdict = Math.max(verdict, v); motifs.push(texte); };
  if (c0) {
    const avant = pas.filter(d => d <= normal && !choc(d)).at(-1), apres = pas.find(d => d > normal && !choc(d) && d + dur <= coucher - 1), hautSeul = pas.filter(d => d <= normal && choc(d) < 2).at(-1), dit = O.some(o => o.n === 2) ? 'Orage annoncé' : 'Risque d’orage', quand = O.filter(o => o.b > premiere && o.a < coucher + 2).map(o => `de ${heure(o.a)} à ${heure(o.b)}`).join(' et ');
    if (avant != null) { depart = avant; regle = 'tot'; } else if (apres != null) { depart = apres; regle = 'tard'; } else if (hautSeul != null) { depart = hautSeul; regle = 'haut'; }
    monter(!regle || (regle === 'haut' && O.some(o => o.n === 2)) ? 2 : 1, `${dit} ${quand || 'pendant la marche'}`);
  }
  const x = horaire(depart), z = p.z, H = (k, a = x.haut - 1, b = x.finHaut + 1) => plage(p, k, j, a, b), raf = max(H('raf')), eau = somme(plage(p, 'pluie', j, depart, x.arrivee)), pluie = pluieSeule(p, j, depart, x.arrivee), neige = somme(plage(p, 'neige', j, depart - 12, x.arrivee)), iso = H('iso'), vis = H('vis'), brume = H('code').filter(v => v === 45 || v === 48).length + vis.filter(v => v < 800).length;
  if (raf >= 80) monter(2, `Rafales de ${Math.round(raf / 5) * 5} km/h là-haut : tenir debout devient difficile`); else if (raf >= 55) monter(1, `Rafales de ${Math.round(raf / 5) * 5} km/h là-haut : prudence sur les crêtes`);
  if (pluie >= 20) monter(2, `${Math.round(pluie)} mm de pluie pendant la marche : ruisseaux et pentes à éviter`); else if (pluie >= 5) monter(1, `${Math.round(pluie)} mm de pluie pendant la marche : sentier glissant`);
  if (hiver && neige >= 20) monter(2, `${Math.round(neige)} cm de neige fraîche : le risque d’avalanche devient fort`); else if (neige >= 8 && !hiver) monter(2, `${Math.round(neige)} cm de neige fraîche : trace cachée`); else if (neige >= 1) monter(1, `${neige < 2 ? 'Un peu' : `${Math.round(neige)} cm`} de neige fraîche${hiver ? ' : le risque d’avalanche monte' : ' sur les hauteurs'}`);
  if (!hiver && neige < 1 && eau > .5 && iso.length && Math.min(...iso) < z) monter(1, 'Il gèle au point haut avec de l’humidité : verglas possible');
  // Froid ressenti au vent, et chaleur aux deux bouts de l'étape : la prévision est donnée au point haut, on la ramène à leur altitude (6,5 °C par 1 000 m).
  const Tc = H('t'), froid = Tc.length && raf != null ? ressenti(Math.min(...Tc), raf * .6) : null, bout = (h, c) => { const v = at(p.t, j, Math.min(23, Math.round(h))); return v == null || !c ? -99 : v + (z - c[2]) * .0065; }, chaud = Math.max(bout(depart, e.coords[0]), bout(x.arrivee, e.coords.at(-1)));
  if (froid != null && froid <= -27) monter(2, `${Math.round(froid)} °C ressentis là-haut : gelures en moins de 30 minutes`); else if (froid != null && froid <= -12) monter(1, `${Math.round(froid)} °C ressentis là-haut avec le vent : gants, bonnet et coupe-vent`);
  if (chaud >= 38) monter(2, `Environ ${Math.round(chaud)} °C en bas de l’étape : coup de chaleur possible`); else if (chaud >= 31) monter(1, `Environ ${Math.round(chaud)} °C en bas de l’étape : pars tôt, 3 litres d’eau par personne`);
  const sansTrace = (e.alertes || []).some(a => a.code === 'sanstrace'); if (brume >= 2) monter(sansTrace ? 2 : 1, sansTrace ? 'Brouillard là-haut, et un passage sans trace au sol : ne t’y engage pas' : 'Brouillard ou nuage bas là-haut : garde la trace GPX sous les yeux');
  if (lever === coucher) monter(1, 'Nuit polaire : toute la marche se fait à la frontale'); else if (court && !regle) monter(1, `Journée trop longue pour la lumière : il fait nuit à ${heure(coucher)}`);
  const flou = plage(p, 'cape', j, 8, 18).length < 6 || plage(p, 'prob', j, 8, 18).length < 6; if (flou && !hiver && !verdict) monter(1, 'Risque d’orage non mesuré ce jour-là : relis la prévision plus tard');
  const manque = [raf == null && 'vent', !plage(p, 'pluie', j, depart, x.arrivee).length && 'pluie'].filter(Boolean); if (manque.length) monter(1, `Prévision incomplète (${manque.join(' et ')}) : relis-la plus tard`);
  if (hiver) monter(1, 'Avalanche non comprise dans ce jugement : lis le bulletin du jour avant de partir');
  if (tot != null && tot > 8 && x.arrivee > coucher - 1 && verdict < 2) monter(2, `Il est trop tard pour partir : arrivée vers ${heure(x.arrivee)}, nuit à ${heure(coucher)}`);
  const partout = raf >= 80 || pluie >= 20 || neige >= (hiver ? 20 : 8); // tempête : passer plus bas ou s'arrêter en route ne suffit pas
  const T = plage(p, 't', j, depart, x.arrivee); return { verdict, motifs, orages: O, regle, partout, ...x, lever, coucher, rafales: raf, pluie, neige, t: T.length ? [Math.round(Math.min(...T)), Math.round(max(T))] : null, iso: iso.length ? Math.round(Math.min(...iso) / 50) * 50 : null, premiere, normal };
}

// ---- Que faire ce jour-là ----
// Chaque solution est datée et chiffrée. On ne propose un refuge ou une descente que si on y arrive avant l'orage.
export function solutions(t, j, m, jour, v, o = {}) {
  if (!v || v.verdict == null || !v.verdict) return []; const e = t.etapes[j], l = [], but = e.points.at(-1).nom, grave = v.verdict === 2, premier = v.orages.find(x => x.b > v.premiere && x.a < v.coucher), frontale = v.depart < v.lever ? ' Prends la frontale.' : '';
  if (v.regle === 'tot' && !grave) l.push({ type: 'tot', titre: `Pars à ${heure(v.depart)} au plus tard`, texte: `${v.arrivee - v.finHaut > .4 ? `Tu quittes les hauteurs vers ${heure(v.finHaut)} et tu arrives` : 'Tu arrives'} vers ${heure(v.arrivee)}, avant l’orage.${frontale}` });
  if (v.regle === 'tard' && !grave) l.push({ type: 'tard', titre: `Attends ${heure(v.depart)} pour partir`, texte: `L’orage est passé. Tu arrives vers ${heure(v.arrivee)}, avant la nuit. Si ça gronde encore, reste à l’abri.` });
  const limite = Math.min(premier ? premier.a - .5 : Infinity, v.coucher - 1), // avant l'orage, et une heure avant la nuit
     depuis = duree => { const d = Math.floor(Math.min(8, limite - duree) * 4) / 4; return d >= v.premiere ? d : null; };
  for (const b of (t.planB?.[j] || []).filter(b => (v.partout ? b.type === 'sortie' : grave || v.regle || b.type === 'bas'))) {
    if (b.type === 'refuge' && fermeLe(b.point, dateDe(m, jour))) continue; // un refuge fermé ce jour-là n'est pas une solution
    const duree = (b.type === 'bas' ? b.heures : tempsA(e, b.km0) + b.heures) * PAUSES, d = depuis(duree); if (d == null || (v.partout && duree > 4)) continue; const arrive = heure(d + duree), lampe = d < v.lever ? ' Prends la frontale.' : '';
    if (b.type === 'bas') l.push({ type: 'bas', planB: b, titre: 'Passe par le bas', texte: `${b.nom}. En partant à ${heure(d)}, tu arrives vers ${arrive}${premier ? ', avant l’orage' : ''}.${lampe}` });
    if (b.type === 'refuge') l.push({ type: 'refuge', planB: b, titre: `Arrête-toi plus tôt : ${b.nom}`, texte: `En partant à ${heure(d)}, tu es à l’abri vers ${arrive}. ${b.petit ? `Pour laisser passer l’orage, pas pour dormir : ${b.petit}.` : b.garde === false ? 'Non gardé : vérifie qu’il est ouvert.' : 'Appelle avant pour une place.'}${lampe}` });
    if (b.type === 'sortie') l.push({ type: 'sortie', planB: b, titre: `Redescends vers ${b.nom}`, texte: v.partout ? `Seulement si tu dois partir, et si le gardien juge la descente possible : ${heure(duree)} de marche jusqu’à la route.` : `En partant à ${heure(d)}, tu rejoins la route vers ${arrive}.${lampe}` });
  }
  if (v.regle === 'haut') l.push({ type: 'haut', titre: `Pars à ${heure(v.depart)} au plus tard`, texte: `Les hauteurs sont passées vers ${heure(v.finHaut)}, avant l’orage. Mais il peut te rattraper avant ${but} : repère un abri en route.${frontale}` });
  if (jour + 1 < JOURS && m.points[j - m.premier]) { const s = jugerJour(e, m.points[j - m.premier], jour + 1, { hiver: o.hiver }); if (s.verdict != null && s.verdict < v.verdict) l.push({ type: 'rester', titre: j ? `Reste une nuit de plus : ${e.points[0].nom}` : 'Pars un jour plus tard', etape: j, texte: `Le lendemain est ${s.verdict ? 'meilleur, mais demande encore de la prudence' : 'favorable'}.${j ? ' Demande une place, et préviens les refuges suivants.' : ' Préviens les refuges.'}` }); }
  if (grave) l.unshift({ type: 'non', titre: 'Ne fais pas cette étape comme prévu', texte: l.length ? 'Choisis une des solutions ci-dessous.' : `Reste à l’abri${j ? ` à ${e.points[0].nom}` : ''} et relis la prévision.` });
  return l;
}
// Tout le séjour à partir d'un jour donné de la prévision.
export function jugerSejour(t, m, debut, o = {}) {
  const ici = maintenant(m, o.a); return t.etapes.map((e, j) => { const jour = debut + jourDe(t, j), p = m.points[j - m.premier]; if (j < m.premier) return { j, jour, passe: true, verdict: null, motifs: [], orages: [], solutions: [] };
    const v = jugerJour(e, p, jour, { hiver: o.hiver, tot: jour === ici.jour && ici.h > 4 ? Math.ceil((ici.h + .25) * 4) / 4 : null }); return { ...v, j, jour, solutions: solutions(t, j, m, jour, v, o) }; });
}
// Les départs possibles dans les 7 jours, du plus sûr au moins sûr. Un jour sans prévision pèse, une prévision lointaine aussi.
export function departs(t, m, o = {}) {
  const ici = maintenant(m, o.a), n = t.etapes.length, l = []; for (let s = Math.max(0, ici.jour); s < JOURS; s++) { const v = jugerSejour(t, m, s, o), vus = v.filter(x => x.verdict != null); if (!vus.length) continue; l.push({ debut: s, date: dateDe(m, s), vus: vus.length, pire: Math.max(...vus.map(x => x.verdict)), complet: vus.length === n, note: vus.reduce((a, x) => a + [0, x.regle === 'tot' && x.depart >= 6 ? 2 : 3, 12][x.verdict], 0) + (n - vus.length) * 4 + s * .15 }); }
  // Un séjour prévu en entier et faisable passe toujours devant une prévision à trous.
  const rang = x => (x.pire > 1 ? 2 : x.complet ? 0 : 1), mieux = [...l].sort((a, b) => rang(a) - rang(b) || a.note - b.note)[0]; return l.map(x => ({ ...x, conseille: x === mieux && x.pire < 2 }));
}
