// Ligne haute ou chemin de vallée : la haute passe devant dès qu'elle reste accessible.
// La difficulté ne se négocie pas : niveau, câbles, glacier, passages sans trace. L'effort, un peu : voir `tenable`.
// Sinon on garde le chemin du bas, et on dit pourquoi.
import { vitesse } from './tente.js'; import { SAC, ferrata, cables } from './reseau.js';
const ROUTE = /^(primary|secondary|tertiary|unclassified|residential|living_street|service|pedestrian)$/;
export const SANS_TRACE_MAX = 500; // mètres sans trace au sol acceptés sur une étape
// Mêmes interdits que les poids normaux, mais plus on est bas, plus le chemin coûte : plein tarif en vallée, puis de moins en moins jusqu'à 400 m au-dessus. Les routes aussi.
export function poidsHauts(r, { dir, inv }, seuil) {
  const d = dir.slice(), i = inv.slice();
  r.aretes.forEach((a, k) => { const f = (1 + 1.2 * Math.min(1, Math.max(0, (seuil + 400 - a.z) / 400))) * (ROUTE.test(r.voies[a.v].highway || '') ? 1.5 : 1); d[k] *= f; i[k] *= f; });
  return { dir: d, inv: i };
}
// De la vallée aux hauteurs, il n'y a pas de marche : un village 100 m au-dessus du seuil reste un village. 1 en vallée, 0 à `marge` mètres au-dessus.
export const enBas = (z, seuil, marge) => 1 - Math.min(1, Math.max(0, (z - seuil) / marge));
// Ce qu'on parcourt vraiment sur un chemin, en mètres.
export function examiner(r, ch, seuil, c, marge = 600) {
  const x = { bas: 0, m: 0, haut: 0, creux: 0, route: 0, dur: 0, limite: 0, flou: 0, sansTrace: 0, inconnu: 0, delicat: 0, equipe: 0, glacier: 0 };
  for (const s of ch) {
    const a = r.aretes[Math.abs(s) - 1], t = r.voies[a.v], n = SAC[t.sac_scale] || 0, h = t.highway || ''; x.m += a.m; x.haut += s > 0 ? a.haut : a.bas;
    if (a.z < seuil) x.creux += a.m; x.bas += a.m * enBas(a.z, seuil, marge); if (ROUTE.test(h)) x.route += a.m;
    if (n > c.sac) x.dur += a.m; else if (n === c.sac && n >= 3) x.limite += a.m;
    if (t.trail_visibility === 'no') x.sansTrace += a.m; else if (/bad|horrible/.test(t.trail_visibility || '')) x.flou += a.m;
    if (!n && !ROUTE.test(h) && h !== 'track' && a.pmax > 38) x.inconnu += a.m;
    if (a.delicat) x.delicat += a.m; if (ferrata(t) || cables(t)) x.equipe += a.m; x.glacier += a.glacier;
  }
  return x;
}
const nb = n => Math.round(n).toLocaleString('fr-FR'), kmTexte = m => (m / 1000).toFixed(1).replace('.', ',');
// L'effort de la ligne haute. Avec de la marge : toujours bon. Sinon, elle peut ajouter 15 % au plus à la journée du bas, sans dépasser le maximum de plus de 5 %,
// sauf si le chemin du bas le dépasse déjà : entre deux refuges choisis, rester en vallée ne rendrait pas la journée raisonnable. L'hiver, la marge reste obligatoire.
export const EN_PLUS = 1.15, DEBORD = 1.05;
const tenable = (val, bas, marge, max, hiver) => val <= marge || val <= bas * 1.02 || (!hiver && val <= bas * EN_PLUS && (val <= max * DEBORD || bas > max));
// Chaque critère de difficulté doit garder de la marge, ou ne pas être pire que par le bas. Rend ce qui coince.
const heuresDe = (x, c) => (x.m / 1000 + x.haut / 100) / vitesse(c);
export function tropPres(h, b, c, { kmMax, heuresMax }) {
  const l = [], hiver = c.saison === 'hiver', heures = x => heuresDe(x, c), non = (val, bas, max, texte) => { if (val > max && val > bas * 1.02) l.push(texte); }, effort = (val, bas, marge, max, texte) => { if (!tenable(val, bas, marge, max, hiver)) l.push(texte); }, pres = (val, max) => (val > max ? 'au-delà' : 'trop près');
  non(h.dur, b.dur, 0, `${nb(h.dur)} m au-dessus de ton niveau T${c.sac}`);
  non(h.equipe, b.equipe, 0, 'un passage équipé ou une via ferrata'); non(h.glacier, b.glacier, 15, 'un passage sur glacier'); non(h.delicat, b.delicat, 0, 'un passage délicat signalé');
  non(h.sansTrace, b.sansTrace, SANS_TRACE_MAX * .9, `${nb(h.sansTrace)} m sans trace au sol`); non(h.inconnu, b.inconnu, 300, `${nb(h.inconnu)} m raides dont la difficulté n’est pas renseignée`);
  effort(h.m / 1000, b.m / 1000, kmMax * .9, kmMax, `${kmTexte(h.m)} km (${pres(h.m / 1000, kmMax)} de ton maximum de ${nb(kmMax)} km)`); if (c.denivele) effort(h.haut, b.haut, c.dplusMax, c.dplusMax, `${nb(h.haut)} m de montée (maximum : ${nb(c.dplusMax)} m)`);
  effort(heures(h), heures(b), heuresMax - 2, heuresMax, `environ ${nb(heures(h))} h de marche à ton rythme`);
  non(h.flou, b.flou, b.flou + 2000, `${kmTexte(h.flou)} km de sentier peu visible`); non(h.limite, b.limite, b.limite + 3000, `${kmTexte(h.limite)} km à la limite de ton niveau T${c.sac}`);
  return l;
}
// Ce qui dépasse le maximum choisi quand la ligne haute passe quand même : c'est dit sur l'étape.
export function auDela(h, c, { kmMax, heuresMax }) {
  const l = [], t = heuresDe(h, c); if (h.m / 1000 > kmMax) l.push(`${kmTexte(h.m)} km pour un maximum de ${nb(kmMax)}`); if (c.denivele && h.haut > c.dplusMax) l.push(`${nb(h.haut)} m de montée pour un maximum de ${nb(c.dplusMax)}`); if (t > heuresMax) l.push(`environ ${nb(t)} h de marche`);
  return l;
}
// Assez de vallée, de villages ou de route pour qu'une ligne plus haute vaille la peine d'être cherchée. L'hiver, seule la vraie vallée compte.
export const tropBas = (x, c) => x.creux >= 1000 || x.route >= 1500 || (c.saison !== 'hiver' && x.bas >= 2500);
// null : pas de ligne nettement plus haute. Sinon { prise, raisons, vallee (mètres de vallée évités), bas (kilomètres passés bas évités), route, km, haut }.
export function departager(r, bas, haut, seuil, c, limites, marge = 600) {
  const b = examiner(r, bas, seuil, c, marge); if (!tropBas(b, c)) return null;
  const h = examiner(r, haut, seuil, c, marge), vallee = b.creux - h.creux, route = b.route - h.route, moins = b.bas - h.bas; if (vallee < 800 && !(route > 1500 && vallee > -200) && !(c.saison !== 'hiver' && moins + Math.max(0, route) * .6 > 2000 && moins > 0)) return null;
  if (h.m / 1000 + h.haut / 100 > (b.m / 1000 + b.haut / 100) * 1.6) return null; // un tout autre parcours, pas une variante
  const raisons = tropPres(h, b, c, limites); return { prise: !raisons.length, raisons, vallee: Math.max(0, vallee), bas: Math.max(0, moins), route: Math.max(0, route), km: (h.m - b.m) / 1000, haut: h.haut - b.haut, temps: heuresDe(h, c) - heuresDe(b, c), depasse: auDela(h, c, limites), sansTrace: h.sansTrace };
}
export function direLigne(x) {
  if (!x) return null; const plus = [Math.abs(x.km) >= .3 && `${x.km > 0 ? '+' : '−'}${kmTexte(Math.abs(x.km) * 1000)} km`, Math.abs(x.haut) >= 30 && `${x.haut > 0 ? '+' : '−'}${nb(Math.round(Math.abs(x.haut) / 10) * 10)} m de montée`].filter(Boolean).join(' et '), par = x.par?.length ? ` par ${x.par.join(' et ')}` : '', evite = x.vallee >= 800 ? `${kmTexte(x.vallee)} km de vallée` : x.route >= 1500 || !x.bas ? `${kmTexte(x.route)} km de route` : `${kmTexte(x.bas)} km près des villages`;
  const t = Math.round((x.temps || 0) * 6) * 10, duree = t >= 20 ? `, environ ${t >= 60 ? `${Math.floor(t / 60)} h${t % 60 ? ` ${t % 60}` : ''}` : `${t} min`} de plus` : '';
  return x.prise ? `Ligne haute${par} : ${evite} en moins${plus ? `, ${plus}` : ''}${duree}. ${x.depasse?.length ? `Grosse journée : ${x.depasse.join(', ')}. Le chemin du bas reste en plan B.` : 'Elle tient dans tes critères.'}` : `Une ligne plus haute existe${par} et évite ${evite}. Je garde le chemin du bas, car elle demande ${x.raisons.slice(0, 2).join(' et ')}.`;
}
