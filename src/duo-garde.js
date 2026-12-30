// Ce qui se lit dans `t.duo` : les deux chemins gardés avec le séjour, et le choix de chacun. Léger, sans le calcul des lignes (src/duo.js).
import { distance } from './geo.js';
export const VERSIONS = { t: 'Tranquille', s: 'Sportive' }, AUTRE = { t: 's', s: 't' };
// Une journée préparée ne vaut que pour la trace qu'elle connaît : ligne changée, refuge changé, jour ajouté, et elle s'efface d'elle-même.
const pt = p => p.coord.map(v => v.toFixed(4)).join();
export const cleDe = e => `${pt(e.points[0])}>${pt(e.points.at(-1))}|${e.km.toFixed(2)}|${Math.round(e.dplus)}`;
const fini = Number.isFinite, etapeSaine = e => !!e && Array.isArray(e.coords) && e.coords.length > 1 && e.coords.every(c => Array.isArray(c) && c.length > 2 && c.every(fini)) && [e.km, e.dplus, e.dmoins, e.heures, e.max, e.min].every(fini) && Array.isArray(e.alertes) && Array.isArray(e.points) && e.points.length > 1 && !!e.terrain;
// Ce qu'on sait du jour i : { mien, autre, ensemble }, { raison }, ou null si rien n'est préparé pour cette trace. Vérifié : un séjour reçu peut être abîmé.
export function duoDuJour(t, i) {
  const x = t.duo?.v === 1 && Array.isArray(t.duo.jours) ? t.duo.jours[i] : null, e = t.etapes[i]; if (!x || !e || x.cle !== cleDe(e)) return null;
  if (x.raison) return { raison: String(x.raison) }; return VERSIONS[x.mien] && etapeSaine(x.autre?.e) ? x : null;
}
export const joursDoubles = t => t.etapes.flatMap((_, i) => (duoDuJour(t, i)?.autre ? [i] : []));
export const prepare = t => t.etapes.every((_, i) => duoDuJour(t, i));
// Une boucle d'une seule étape n'a pas deux bouts : rien à relier par deux chemins.
export const possible = t => !t.classique && t.etapes.some(e => distance(e.points[0].coord, e.points.at(-1).coord) > 300);
export const versionDe = (t, i, v) => { const x = duoDuJour(t, i); return !x?.autre ? null : x.mien === v ? t.etapes[i] : x.autre.e; };
export const tracesEnPlus = t => joursDoubles(t).map(i => t.duo.jours[i].autre.e.coords);
// Pour partager un séjour trop lourd : l'autre chemin part sans ses à-côtés.
export const allegerDuo = d => (Array.isArray(d?.jours) ? { ...d, jours: d.jours.map(x => { if (!x?.autre) return x; const { planB, autour, photos, risques, ...a } = x.autre; return { ...x, autre: a }; }) } : d);

// ---- À plusieurs ----
// Le choix de chacun, un signe par jour : t, s, ou - s'il n'y a pas de second chemin. Il tient dans la fiche chiffrée du membre.
export const mesChoix = t => t.etapes.map((_, i) => duoDuJour(t, i)?.mien || '-').join('');
export const lireChoix = x => (typeof x === 'string' && /^[ts-]{1,21}$/.test(x) ? x : '');
export const quiPrend = (gens, i, v) => gens.filter(g => g.chemins?.[i] === v);
// Les durées sont calculées à l'allure du séjour : on les ramène à celle de chacun.
export const heuresPour = (e, c, rythme) => (rythme > 0 ? e.heures * c.rythme / rythme : e.heures);
export const LONGUE = 7.5; // heures de marche : au-delà, à son allure, la tranquille est conseillée
export const conseil = (t, i, c, rythme) => { const s = versionDe(t, i, 's'); return s && rythme > 0 && heuresPour(s, c, rythme) > LONGUE ? 't' : null; };
