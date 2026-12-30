// Quels topos Camptocamp parlent d'une étape ? Calcul pur, sans réseau : l'app n'interroge jamais les serveurs de Camptocamp.
import { cadreDe, presDe } from './geo.js';
import { TOPOS } from './topos-camptocamp.js';
export const SUR = 60, PRES = 1500, LICENCE = 'https://creativecommons.org/licenses/by-sa/3.0/deed.fr';
const SITE = 'https://www.camptocamp.org/routes';
export const liensTopo = t => ({ fiche: `${SITE}/${t.id}/fr`, corriger: `${SITE}/edit/${t.id}/fr`, versions: `${SITE}/history/${t.id}/fr` });
// « sur » : la trace suit la via ferrata, au moins la moitié de ses repères. La croiser ne suffit pas. « pres » : à moins de 1,5 km.
export function toposEtape(e, topos = TOPOS) {
  if (!e?.coords?.length) return []; const k = cadreDe(e.coords);
  return topos.flatMap(t => {
    const n = t.points.filter(p => presDe(p, e.coords, SUR, k)).length, sur = t.type === 'ferrata' && n >= 2 && n >= t.points.length / 2;
    return sur ? [{ t, lien: 'sur' }] : t.points.some(p => presDe(p, e.coords, PRES, k)) ? [{ t, lien: 'pres' }] : [];
  }).sort((a, b) => (a.lien === 'sur' ? 0 : 1) - (b.lien === 'sur' ? 0 : 1));
}
// Deux cotations différentes : aucune n'est donnée pour sûre, la prudence prend la plus haute.
export function comparerCotes({ cote, carte }) {
  if (cote == null) return null;
  if (carte == null) return { accord: null, texte: `Cotée ${cote} sur 6 par Camptocamp. La carte ne donne pas de cotation : à confirmer.` };
  return cote === carte ? { accord: true, texte: `Cotée ${cote} sur 6 par Camptocamp et par la carte.` } : { accord: false, texte: `Cotations différentes : ${cote} sur 6 pour Camptocamp, ${carte} sur 6 pour la carte. Prépare-toi pour ${Math.max(cote, carte)}, et demande au refuge ou à un guide.` };
}
