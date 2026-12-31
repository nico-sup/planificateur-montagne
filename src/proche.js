// Le message à laisser à quelqu'un avant de partir : qui, où, quand, et quoi faire sans nouvelles.
import { dureeSejour, jourDe, nuitsEnPlus } from './calendrier.js';
import { heure, PAUSES } from './meteo.js';
import { enEurope, numeroSecours } from './pays.js';
const jour = (date, i) => { const d = new Date(`${date}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + i); return d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }); };
export function messageProche(t, c) {
  const n = t.etapes.length, fin = t.etapes.at(-1), num = numeroSecours(t.pays) && enEurope(t.pays) ? '112' : numeroSecours(t.pays), dernier = c.date ? jour(c.date, dureeSejour(t) - 1) : 'le dernier jour', d = t.etapes[0].coords[0], arrivee = Math.min(20, 8 + fin.heures * PAUSES), limite = Math.min(23, Math.ceil(arrivee) + 4);
  const l = t.etapes.map((e, i) => { const p = e.points.at(-1), plus = nuitsEnPlus(t, i + 1); return `Jour ${i + 1}${c.date ? `, ${jour(c.date, jourDe(t, i))}` : ''} : ${e.titre}, ${Math.round(e.km)} km, ${e.dplus} m de montée.${i < n - 1 ? ` ${plus ? `${plus + 1} nuits` : 'Nuit'} : ${p.nom}${p.alt ? `, ${Math.round(p.alt)} m` : ''}${p.tel ? `, ${p.tel}` : ''}.` : ''}`; });
  return [`Je pars en montagne${c.date ? ` du ${jour(c.date, 0)} au ${dernier}` : ` ${n} jour${n > 1 ? 's' : ''}`}${c.personnes > 1 ? `, on est ${c.personnes}` : ', en solo'}.`, `${t.nom}. Départ : https://maps.google.com/?q=${d[1].toFixed(5)},${d[0].toFixed(5)}`, '', ...l, '', `Arrivée prévue ${c.date ? dernier : 'le dernier jour'} vers ${heure(Math.round(arrivee))}, ${fin.points.at(-1).nom}.`, `Sans nouvelles de moi à ${heure(limite)} ce soir-là : appelle-moi, puis le refuge de la veille, puis ${num ? `le ${num}` : 'les secours du pays'}, et lis-leur ce message.`].join('\n').replaceAll('\u00a0', ' ');
}
