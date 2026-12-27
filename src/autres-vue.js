// « Autres lignes » dans la fiche : ce que chacune change, en clair, avant de la choisir.
import { souligner } from './carte.js';
import { heures } from './geo.js';
import { badge } from './sections-vue.js';
import { decouper, niveauJour } from './sections.js';
import { el, km, nb } from './ui.js';
const ecart = (v, texte) => (Math.abs(v) < .05 ? null : `${v > 0 ? '+' : '−'}${texte}`), liste = l => (l.length > 1 ? `${l.slice(0, -1).join(', ')} et ${l.at(-1)}` : l[0]);
export function listerAutres(e, lignes, { zone, hiver, versCarte, prendre }) {
  if (!lignes.length) return [el('p', { class: 'note' }, 'Pas d’autre vraie ligne ce jour-là avec tes critères : les autres chemins sont fermés pour toi (niveau, câbles, glacier) ou beaucoup plus longs.')];
  return [el('p', { class: 'note' }, 'Même départ, même arrivée. Rien ne change tant que tu n’as pas choisi.'), el('ul', { class: 'autres' }, lignes.map((x, k) => {
    const graves = x.alertes.filter(a => a.grave || /visibilite|sanstrace/.test(a.code)), d = [ecart(x.km - e.km, `${km(Math.abs(x.km - e.km))} km`), ecart((x.dplus - e.dplus) / 1000, `${nb(Math.abs(x.dplus - e.dplus))} m de montée`)].filter(Boolean);
    return el('li', {}, el('strong', {}, x.par?.length ? `Par ${liste(x.par)}` : `Autre ligne ${k + 1}`), el('span', {}, `${km(x.km)} km, ${nb(x.dplus)} m de montée, ${heures(x.heures)}, jusqu’à ${nb(x.max)} m`), d.length ? el('small', {}, `Par rapport à ta ligne : ${d.join(', ')}`) : null, badge(niveauJour({ ...x, sections: decouper(x, zone.lieux, zone.spots || [], hiver) }), 'Au plus dur : '), ...graves.map(a => el('small', { class: 'reserve' }, a.texte)),
      el('div', { class: 'rang' }, el('button', { type: 'button', class: 'principal', onclick: ev => prendre(x, ev.currentTarget) }, 'Prendre cette ligne'), el('button', { type: 'button', class: 'second', onclick: () => versCarte(() => souligner([{ coords: e.coords, couleur: '#5b6380', tirets: '2 11', texte: 'Ta ligne actuelle' }, { coords: x.coords, couleur: '#7a2be0', texte: x.par?.length ? `Par ${liste(x.par)}` : 'Autre ligne' }])) }, 'Comparer sur la carte')));
  }))];
}
