// Le vote du groupe : deux ou trois séjours proposés, une voix par personne, et le séjour retenu devient celui du groupe. Calculs purs.
import { sejourSain } from './groupe.js';
export const MAX_CHOIX = 3;
// Ce qui ne concerne que la personne, ou sa recherche, ne part jamais avec un séjour partagé.
const sansSac = o => Object.fromEntries(Object.entries(o || {}).filter(([k]) => !k.includes('|sac|')));
export function aPartager(s, i) {
  const { fait, favori, groupe, compte, marche, activites, equipe, ouverte, choix, props, fiches, coches, pret, provisoire, ...x } = s, criteres = { ...x.criteres }, { garde, monAvis, ...t } = props[i]; delete criteres.notes;
  return { ...x, criteres, props: [t], coches: sansSac(coches), fiches: fiches?.[i] ? { 0: fiches[i] } : {} };
}
// Pour choisir, la liste des propositions suffit : ce qui servait à la recherche reste à la maison.
export function enOption(s, i) { const { id, coches, surprise, compris, ignores, mesurees, compares, secondes, tri, volet, triRefuges, ...x } = aPartager(s.choix ? { ...s, ...s.choix[i] } : s, i); return { ...x, avis: [] }; }
export const resumeOption = o => { const t = o.props[0], c = o.criteres; return { nom: String(t.nom).slice(0, 80), jours: t.etapes.length + (t.repos || []).length, km: Math.round(t.etapes.reduce((a, e) => a + e.km, 0) * 10) / 10, dplus: Math.round(t.etapes.reduce((a, e) => a + (e.dplus || 0), 0)), max: Math.round(Math.max(...t.etapes.map(e => e.max || 0))), date: c.date || '' }; };
// Reçu d'une autre personne : une option bancale est refusée, jamais affichée à moitié.
const borne = (x, a, b) => Number.isFinite(x) && x >= a && x <= b;
export function lireVote(v) { const l = v?.options; return Array.isArray(l) && l.length >= 2 && l.length <= MAX_CHOIX && l.every(o => o && typeof o.nom === 'string' && borne(o.jours, 1, 60) && borne(o.km, 0, 2000) && borne(o.dplus, 0, 2e5) && borne(o.max, 0, 9000) && /^(\d{4}-\d\d-\d\d)?$/.test(o.date)) ? { options: l.map(({ nom, jours, km, dplus, max, date }) => ({ nom: nom.slice(0, 80), jours, km, dplus, max, date })) } : null; }
export const lireVoix = x => (Number.isInteger(x) && x >= 0 && x < MAX_CHOIX ? x : null);
export const optionsSaines = x => x?.vote === 1 && Array.isArray(x.options) && x.options.length >= 2 && x.options.length <= MAX_CHOIX && x.options.every(sejourSain);
// L'enregistrement gardé sur chaque téléphone pendant le vote. `choix` : ce qui est propre à chaque option (critères, départ, pays).
export function carnetVote(options, id, groupe) { const choix = options.map(({ props, fiches, ...m }) => m); return { ...choix[0], id, choix, coches: {}, props: options.map(o => o.props[0]), fiches: Object.fromEntries(options.flatMap((o, i) => (o.fiches?.[0] ? [[i, o.fiches[0]]] : []))), nom: groupe.nom, groupe: { ...groupe, i: null, vote: true } }; }
// Ouvrir une option remet ses propres critères, son départ et son pays.
export function poserChoix(s, i) { const m = s.choix?.[i]; if (!m) return s; for (const k of new Set(s.choix.flatMap(Object.keys))) if (k in m) s[k] = m[k]; else delete s[k]; return s; }
export function depouiller(options, membres) {
  const voix = options.map((_, i) => membres.filter(m => m.vote === i)), max = Math.max(...voix.map(l => l.length)), tete = max ? voix.flatMap((l, i) => (l.length === max ? [i] : [])) : []; return { voix, max, tete, reste: membres.filter(m => !(m.vote < options.length && m.vote != null)) };
}
