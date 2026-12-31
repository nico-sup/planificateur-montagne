// « Refuge complet » dans la fiche : où dormir à la place, ce que ça change jour par jour, et qui appeler avant de choisir.
import { jourDe } from './calendrier.js';
import { souligner } from './carte.js';
import { completsDe } from './complet.js';
import { heures } from './geo.js';
import { TOITS } from './nuits.js';
import { reserver } from './resa.js';
import { MOTS_REGLE } from './tente.js';
import { avisNuit } from './toit.js';
import { el, km, nb, picto, web } from './ui.js';
const liste = l => (l.length > 1 ? `${l.slice(0, -1).join(', ')} et ${l.at(-1)}` : l[0]), tente = p => p.type === 'bivouac', signe = (v, x) => `${v > 0 ? '+' : '−'}${x}`;
const lien = x => web(x.url, x.texte, 'second') || (/^(tel|mailto):/.test(x.url) ? el('a', { href: x.url, class: 'second' }, x.texte) : null);
// Le bouton sous chaque nuit. Rien n'est cherché tant qu'on ne l'ouvre pas, et rien ne change tant qu'on n'a pas choisi.
export function blocComplet({ t, c, i, chercher, versCarte }) {
  const p = t.etapes[i].points.at(-1), zone = el('div', { class: 'zone-complet' }), pleins = completsDe(t, c, i).map(x => x.nom).filter(x => x !== p.nom);
  return el('div', { class: 'complet' }, pleins.length ? el('p', { class: 'note' }, `Signalé complet par toi : ${liste(pleins)}. Ici aussi, la place reste à confirmer.`) : null,
    el('details', { class: 'planb refuge-complet', ontoggle: ev => { if (ev.target.open && !zone.childElementCount) chercher(i, zone, versCarte); } }, el('summary', {}, picto('lune', 20), tente(p) ? 'Pas de place ? Dormir ailleurs' : p.type === 'refuge' ? 'Refuge complet ? Dormir ailleurs' : 'C’est complet ? Dormir ailleurs'), zone));
}
// Une journée changée, avec ce qu'elle était avant.
const jour = (e, avant, j) => el('li', {}, el('b', {}, `Jour ${j + 1}`), el('span', {}, `${km(e.km)} km, ${nb(e.dplus)} m de montée, ${heures(e.heures)}`, el('small', {}, `Avant : ${km(avant.km)} km, ${nb(avant.dplus)} m, ${heures(avant.heures)}`)));
export function listerComplets({ t, c, i, options, large, versCarte, prendre, aussi, oublier }) {
  const plein = t.etapes[i].points.at(-1), autres = completsDe(t, c, i).filter(x => x.nom !== plein.nom).map(x => x.nom), annuler = oublier ? el('button', { type: 'button', class: 'lien', onclick: oublier }, 'Remettre les refuges signalés complets') : null;
  if (!options.length) return [el('p', { class: 'alerte' }, `Pas d’autre nuit possible à portée de marche avec tes critères${autres.length ? `, sans ${liste([plein.nom, ...autres])}` : ''}.`), el('p', { class: 'note' }, `Demande à « ${plein.nom} » s’il y a une liste d’attente ou un autre jour libre. Sinon, change la date de départ, ou relance la recherche avec plus de km par jour.`), annuler].filter(Boolean);
  const carte = o => {
    const [p] = o.nuits, pays = t.pays, contacts = reserver(p, { date: c.date, nuit: jourDe(t, i), personnes: c.personnes, pays }).slice(0, 3).map(lien).filter(Boolean), suite = o.nuits.slice(1);
    return el('li', {}, el('strong', {}, p.nom), el('span', {}, [TOITS[p.type], p.alt && `${nb(p.alt)} m`, p.places && `${p.places} places en tout`, p.type === 'cabane' && 'non gardé', p.regle && MOTS_REGLE[p.regle.etat].toLowerCase()].filter(Boolean).join(', ')),
      el('ol', { class: 'lignes-jour' }, o.etapes.map((e, j) => jour(e, t.etapes[o.i + j], o.i + j))),
      suite.length ? el('span', {}, `Change aussi ${suite.length > 1 ? 'les nuits suivantes' : 'la nuit suivante'} : ${liste(suite.map((x, j) => `nuit ${o.i + j + 2} à « ${x.nom} »`))}. Pense à annuler ce que tu avais réservé.`) : null,
      el('small', {}, `Sur tout le séjour : ${Math.abs(o.dkm) < .5 ? 'presque autant de km' : `${signe(o.dkm, km(Math.abs(o.dkm)))} km`}, ${Math.abs(o.dplus) < 50 ? 'presque autant de montée' : `${signe(o.dplus, nb(Math.abs(o.dplus)))} m de montée`}.`),
      ...o.alertes.map(a => el('small', { class: 'reserve' }, `Jour ${a.jour} : ${a.texte}`)), ...(tente(p) || p.type === 'camping' ? [] : avisNuit(p, c.personnes)).map(x => el('small', { class: 'reserve' }, x)), o.perdus.length ? el('small', { class: 'reserve' }, `Ne passe plus par ${liste(o.perdus)}`) : null,
      contacts.length ? el('div', { class: 'rang' }, contacts) : null,
      el('div', { class: 'rang' }, el('button', { type: 'button', class: 'principal', onclick: ev => prendre(o, ev.currentTarget) }, 'Dormir ici à la place'), el('button', { type: 'button', class: 'second', onclick: () => versCarte(() => souligner([...o.etapes.map((_, j) => ({ coords: t.etapes[o.i + j].coords, couleur: '#5b6380', tirets: '2 11', texte: 'Prévu avant' })), ...o.etapes.map((e, j) => ({ coords: e.coords, couleur: '#7a2be0', texte: `Nouveau jour ${o.i + j + 1}` }))])) }, 'Comparer sur la carte'), el('button', { type: 'button', class: 'second', onclick: () => aussi(p) }, 'Complet aussi')));
  };
  return [el('p', { class: 'avis' }, 'L’app ne sait pas s’il reste de la place. Appelle ou réserve avant de choisir.'), el('p', { class: 'note' }, `${large ? 'Aucun autre refuge ne convient : voici aussi des cabanes et des gîtes. ' : ''}${options.every(o => o.tendue) ? 'Rien ne tient tout à fait dans tes critères : regarde les alertes. ' : ''}Seuls les jours affichés changent, le reste du séjour reste identique.`), el('ul', { class: 'autres' }, options.map(carte)), annuler].filter(Boolean);
}
// Le message après le choix : ce qui reste à faire, en une phrase.
export const ditChange = (o, { pret, groupe }) => [`Nuit ${o.i + 1} : ${o.nuits[0].nom}. Confirme la place`, pret && 'La carte sans réseau est à refaire', groupe && 'Préviens ton groupe : leur séjour ne change pas tout seul'].filter(Boolean).join('. ');
