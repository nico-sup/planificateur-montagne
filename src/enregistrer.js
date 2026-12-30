// Ce qui entre dans « Mes séjours » : seulement ce que la personne enregistre, ou ce qu'elle a vraiment commencé. Calculs purs.
// `s.provisoire` : une recherche pas encore enregistrée. `t.garde` : l'itinéraire choisi dans une recherche. Les séjours d'avant ce bouton n'ont ni l'un ni l'autre, et restent.
const pleins = o => Object.keys(o || {}).filter(k => o[k] && (typeof o[k] !== 'object' || Object.keys(o[k]).length));
export const nouvelle = s => ({ ...s, provisoire: true });
export const estEnregistre = (s, t) => !s.provisoire && (!!t.garde || !s.props.some(p => p.garde));
export const enregistres = s => (s.provisoire ? [] : s.props.flatMap((p, i) => (p.garde ? [i] : [])));
// Rend de quoi annuler.
export function enregistrer(s, i) {
  const t = s.props[i]; if (!t || estEnregistre(s, t)) return () => {}; const avant = !!s.provisoire; t.garde = true; delete s.provisoire;
  return () => { const x = s.props.includes(t) ? t : s.props[i]; if (x) delete x.garde; if (avant && !s.props.some(p => p.garde)) s.provisoire = true; };
}
// Marcher, préparer sans réseau, partir en groupe, cocher son sac ou mettre en favori vaut enregistrement : rien de tout cela ne doit se perdre.
export function confirmer(s, ec = null) {
  if (!s.provisoire) return s; const noms = new Set([s.fait, s.marche, s.activites, s.pret].flatMap(pleins)), cours = ec?.id === s.id;
  if (!noms.size && !cours && !s.groupe && !s.favori && !pleins(s.coches).length) return s;
  delete s.provisoire; const l = s.props.filter((p, i) => noms.has(p.nom) || (cours && ec.i === i) || s.groupe?.i === i); if (!l.length && !s.groupe?.vote) l.push(...s.props.filter(p => p.nom === s.ouverte)); for (const p of l) p.garde = true; return s;
}
