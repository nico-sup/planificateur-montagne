// Fiche de base, sans IA. L'IA complète ensuite ces mêmes champs.
import { enEurope, urgences } from './pays.js';
import { bulletin, duréeJour, finSaison, inter } from './saison.js';
import { jourDe } from './calendrier.js';
import { heures } from './geo.js';
import { activiteDe, limiteDe, sac } from './sac.js';
const repli = (t, i) => { const l = (t.autour || []).filter(p => p.jour === i + 1).slice(0, 3); return l.length ? `Au plus près du chemin : ${l.map(p => `${p.nom} (${p.ecart < 60 ? 'sur le chemin' : p.ecart < 950 ? `${Math.round(p.ecart / 50) * 50} m` : `${(p.ecart / 1000).toFixed(1).replace('.', ',')} km`}${p.type === 'cabane' ? ', non gardé' : ''})`).join(', ')}. Distance à vol d'oiseau, accès à vérifier sur la carte.` : "Aucun refuge à moins de 2,5 km du chemin : repère les descentes vers la vallée avant de partir."; };
// Ce que le tracé, la date et les nuits disent au sac. Le mois est ramené à l'hémisphère nord.
export function contexteSac(t, c) {
  const code = k => t.etapes.some(e => e.alertes.some(a => a.code === k)), lat = t.etapes[0].coords[0][1], n = t.etapes.length, soirs = t.etapes.slice(0, -1).map(e => ({ p: e.points.at(-1), alt: e.points.at(-1).alt ?? e.coords.at(-1)[2] })), hiver = c.saison === 'hiver', refuge = c.mode !== 'tente';
  const m = c.date ? +c.date.slice(5, 7) : null, mois = m && (lat < 0 ? (m + 5) % 12 + 1 : m), nuits = n > 1 ? jourDe(t, n - 1) : 0, max = t.bilan.max, ferme = !hiver && c.date && refuge && finSaison(c.date, lat);
  return { hiver, haut: max > 2500, tente: c.mode !== 'refuge', refuge, nuits, ferrata: code('ferrata'), cables: code('cables'), loin: enEurope(t.pays) === false, max, lat, mois, pays: t.pays, personnes: c.personnes, nuitAlt: Math.max(0, ...soirs.map(x => x.alt || 0)),
    demi: !hiver && c.date ? inter(c.date, lat) : null, neves: !hiver && !!mois && mois >= 4 && mois <= 6 && max > 2300 && Math.abs(lat) >= 30, sansGardien: c.mode === 'refuge' ? (ferme ? nuits : soirs.filter(x => x.p.type === 'cabane').length) : 0 };
}
export function ficheBase(t, c) {
  const hiver = c.saison === 'hiver', lat = t.etapes[0].coords[0][1], jourRef = c.date || `2027-${lat > 0 ? '01' : '07'}-20`, lumiere = duréeJour(jourRef, lat), [bra, lienBra] = bulletin(t.pays);
  const loin = enEurope(t.pays) === false, long = t.etapes.length > 5, altitude = t.bilan.max > 3500 || t.etapes.slice(0, -1).some(e => e.coords.at(-1)[2] > 2800);
  const nuits = t.etapes.length - 1, tente = c.mode !== 'refuge', refuge = c.mode !== 'tente';
  const haut = t.bilan.max > 2500, limite = limiteDe(c);
  return {
    resume: `${t.etapes.length} jour${t.etapes.length > 1 ? 's' : ''}${{ raquettes: ' en raquettes,', skirando: ' à ski,', trail: ' en rando course,' }[activiteDe(c)] || ''} ${t.classique === 'main' && t.bilan.repeteKm / Math.max(.1, t.bilan.km) > .8 ? 'en aller-retour' : t.bilan.estBoucle ? 'en boucle' : 'en traversée'}, entre ${t.bilan.min} et ${t.bilan.max} m.`,
    etapes: t.etapes.map((e, i) => ({ terrain: decrireTerrain(e), pause: '', repli: repli(t, i) })),
    materiel: sac(activiteDe(c), contexteSac(t, c)),
    budget: [
      ...(nuits ? [{ poste: c.mode === 'tente' ? `${nuits} nuit${nuits > 1 ? 's' : ''} sous tente` : `${nuits} nuit${nuits > 1 ? 's' : ''} en demi-pension`, montant: nuits * (c.mode === 'tente' ? 15 : 65), base: `${c.mode === 'tente' ? 15 : 65} € par nuit, moyenne ${loin ? 'européenne : remplace-la par les prix locaux' : 'supposée'}`, estime: true, url: null }] : []),
      { poste: c.mode === 'tente' ? 'Repas' : 'Midis et encas', montant: t.etapes.length * (c.mode === 'tente' ? 20 : 14), base: 'Estimation', estime: true, url: null },
      { poste: loin ? 'Vol et transport, à remplir' : 'Transport aller-retour', montant: loin ? 0 : 70, base: loin ? 'Non compté dans le total : mets ton prix' : 'Valeur de départ, à remplacer par ton trajet', estime: true, url: null },
      ...(!t.bilan.estBoucle ? [{ poste: 'Retour au point de départ', montant: 30, base: 'Bus, taxi ou navette, à vérifier', estime: true, url: null }] : []),
      { poste: 'Imprévus', montant: 40, base: 'Marge', estime: true, url: null },
    ],
    risques: [...(limite ? [limite] : []), ...(hiver ? [`Avalanche : lis le bulletin (${bra}) la veille au soir et le matin. Au-delà du risque 2, change de plan. L'app écarte les chemins qui traversent des pentes de 30° et plus et signale ceux qui passent à côté, mais ne voit ni la neige, ni les corniches, ni ce qui domine le chemin de loin.`, `Jour court : environ ${heures(lumiere)} de lumière. Pars tôt et garde 2 h de marge avant la nuit.`, 'Trace souvent absente : dans le brouillard ou la neige fraîche, renonce.'] : ["Orage : passer les cols le matin et renoncer si le temps se dégrade."]), ...(haut && !hiver ? ["Neige tardive possible au-dessus de 2 500 m : demander aux refuges."] : []), ...(altitude ? ["Mal des montagnes : au-dessus de 3 000 m, pas plus de 500 m de gain par nuit, et un jour de repos tous les 3 ou 4 jours. En cas de symptômes, ne monte plus ; s'ils empirent, redescends."] : []), ...(loin ? ['Secours lents ou payants : vérifie ton assurance et le réseau, prévois une balise satellite.'] : []), urgences(t.pays)],
    verifier: [hiver ? "Ouverture d'hiver de chaque hébergement : beaucoup ferment, ou ne laissent qu'un local non gardé" : 'Ouverture et places des hébergements', hiver ? 'État de l’enneigement et passages conseillés, auprès des gardiens et des guides' : 'État des sentiers et fermetures', ...(t.etapes[0].points[0].sansRoute ? ["Comment rejoindre le départ : vol, piste ou marche d'approche"] : ['Parking autorisé pour plusieurs nuits']), ...(loin ? ['Permis, visa, guide obligatoire et droits d’entrée', 'Saison praticable dans cette région'] : []), ...(long ? ['Points de ravitaillement en route'] : []), ...(tente ? ['Règles de la tente : refuge, parc et commune, pour chaque nuit'] : []), ...(!t.bilan.estBoucle ? ["Transport entre l'arrivée et le départ"] : [])],
    sources: hiver ? [{ titre: `Bulletin d'avalanche, ${bra}`, url: lienBra }] : [], parIA: false,
  };
}
const dominant = o => Object.entries(o).sort((a, b) => b[1] - a[1]).filter(([, m]) => m > 0);
export function decrireTerrain(e) {
  const sols = dominant(e.terrain.sol), total = sols.reduce((a, [, m]) => a + m, 0);
  if (!total) return 'Nature du sol non renseignée.';
  const d = dominant(e.terrain.difficulte).filter(([k]) => k !== 'non renseigné').map(([k]) => k).sort().at(-1);
  const phrase = `${sols.filter(([, m]) => m / total > .05).map(([k, m]) => `${k} ${Math.round(m / total * 100)} %`).join(', ')}. ${d ? `Difficulté maximale renseignée : ${d}.` : 'Difficulté non renseignée.'}`;
  return phrase[0].toUpperCase() + phrase.slice(1);
}
export const total = f => Math.round(f.budget.reduce((a, l) => a + (Number(l.montant) || 0), 0));
