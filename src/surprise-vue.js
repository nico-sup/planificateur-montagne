// L'écran « L'app choisit pour toi », et l'encart qui explique son choix en tête des propositions.
import { classerMassifs, enHiver, horsGarde, paysProposes, periodes, pourquoiRien, raisons } from './surprise.js';
import { DEFAUT } from './planner.js';
import { $, dire, ecrire, el, jourFr, lireStock, picto } from './ui.js';
const CLE = 'pm-surprise', lireGarde = () => { try { return JSON.parse(lireStock(localStorage, CLE)) || {}; } catch { return {}; } }, garder = x => ecrire(localStorage, CLE, JSON.stringify({ ...lireGarde(), ...x }));
// La recherche en cours vient-elle d'un choix de l'app ? Gardé, pour reprendre après une page rechargée.
export const encours = () => lireGarde().encours || null, noterEncours = choisi => garder({ encours: choisi });
// `niveaux`, `lire`, `niveau` : le formulaire principal. `ouvrir` montre l'écran, `tracer` lance la recherche habituelle.
export function ecranSurprise({ niveaux, lire, niveau, ouvrir, tracer, erreur }) {
  const choix = $('form-surprise'), f = choix.elements, borne = (x, max) => Math.min(max, Math.max(1, Math.round(+x.value) || 1));
  const lireChoix = () => ({ pays: f.pays.value, periode: f.periode.value, jours: borne(f.jours, 21), personnes: borne(f.personnes, 20), niveau: +(f.niveau?.value || 1), mode: f.mode.value });
  // Les niveaux et le camping suivent la saison de la période choisie.
  function maj() {
    const h = enHiver(f.periode.value), avant = lireChoix().niveau; $('niveaux-surprise').replaceChildren(...niveaux()[h ? 'hiver' : 'ete'].map(([n, a, b], i) => el('label', {}, el('input', { type: 'radio', name: 'niveau', value: i, checked: i === avant }), el('span', {}, n, el('small', {}, `${a} à ${b} km`)))));
    $('tente-surprise').hidden = h; if (h && f.mode.value === 'tente') f.mode.value = 'refuge';
  }
  function preparer() {
    const g = lireGarde(), c = lire(), poser = (x, v) => { if ([...x.options].some(o => o.value === v)) x.value = v; };
    if (!f.pays.options.length) f.pays.append(...paysProposes().map(p => el('option', { value: p.code }, p.nom)), el('option', { value: '' }, 'Peu importe, surprends-moi')); f.periode.replaceChildren(...periodes().map(p => el('option', { value: p.v }, p.nom)));
    poser(f.pays, g.pays); poser(f.periode, g.periode); f.jours.value = g.jours || c.jours; f.personnes.value = g.personnes || c.personnes; f.mode.value = g.mode || c.mode; maj(); f.niveau[g.niveau ?? niveau()].checked = true;
  }
  const montrer = () => { ouvrir(); preparer(); };
  // `vus` : les massifs déjà proposés ou sans résultat, pour ne jamais tourner en rond. `rates` : combien viennent d'échouer d'affilée.
  function surprendre({ pays, periode, jours, personnes, niveau: n, mode, vus = [], rates = 0 }) {
    const hiver = enHiver(periode), [, kmMin, kmMax, d, rythme] = niveaux()[hiver ? 'hiver' : 'ete'][n], liste = classerMassifs({ pays, periode, vus, jours, doux: n === 0 }), [x] = liste;
    if (!x) { montrer(); return erreur(new Error(pourquoiRien({ pays, periode, vus }))); } const { m, depart } = x;
    // Rien ne reste d'une recherche précédente : ni passages, ni nuits, ni description.
    return tracer({ saison: hiver ? 'hiver' : 'ete', activite: hiver ? 'raquettes' : 'rando', zone: m.lieu, point: JSON.stringify({ nom: m.lieu, coord: m.coord, pays: m.pays }), date: depart.debut, jours, personnes, mode, forme: 'libre', kmMin, kmMax, rythme: +rythme, dplusMin: Math.round(d * .3 / 50) * 50, dplusMax: Math.round(d * 1.3 / 50) * 50, sac: hiver ? 2 : 3 },
      { pays, periode, jours, personnes, niveau: n, mode, vus: [...vus, m.lieu], rates, massif: m.nom, ou: m.pays, depart, parmi: liste.length + vus.length });
  }
  choix.addEventListener('change', ev => { if (ev.target.name === 'periode') maj(); garder(lireChoix()); });
  for (const b of choix.querySelectorAll('[data-pas]')) b.addEventListener('click', () => { const i = b.parentElement.querySelector('input'); i.value = Math.min(+i.max, Math.max(+i.min, (+i.value || 0) + +b.dataset.pas)); garder(lireChoix()); });
  choix.addEventListener('submit', ev => { ev.preventDefault(); garder(lireChoix()); surprendre(lireChoix()); });
  $('vider-surprise').prepend(picto('vider', 22)); $('vider-surprise').addEventListener('click', () => {
    const avant = lireChoix(), { jours, personnes, mode } = DEFAUT; garder({ pays: undefined, periode: undefined, jours, personnes, mode, niveau: 1 }); f.pays.selectedIndex = 0; preparer(); f.periode.selectedIndex = 0; maj();
    dire('Choix réinitialisés', 'Annuler', () => { garder(avant); preparer(); });
  });
  $('ouvrir-surprise')?.addEventListener('click', montrer);
  return { ouvrir: montrer, preparer, surprendre };
}
// En tête des propositions : la date, les raisons, et de quoi demander autre chose.
export function vueNotreChoix(s, autre) {
  const x = s.surprise, garde = horsGarde(x.depart, s.coord[1], x.mode);
  return el('section', { class: 'carton notre-choix', id: 'notre-choix' }, el('h2', {}, 'Pourquoi ce séjour'), el('p', {}, el('strong', {}, `Départ conseillé le ${jourFr(x.depart.debut)}`), `, depuis ${s.props[0].etapes[0].points[0].nom}.`), el('ul', { class: 'raisons' }, raisons(s.props[0], x).map(t => el('li', {}, t))), garde ? el('p', { class: 'avis' }, garde) : null,
    el('p', { class: 'note' }, 'Notes calculées d’après la carte et la météo passée, pas des avis. Appelle les refuges avant de partir.'), el('button', { type: 'button', class: 'second', id: 'autre-massif', onclick: autre }, 'Propose-moi un autre massif'));
}
