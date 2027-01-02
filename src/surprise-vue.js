// L'écran « L'app choisit pour toi », et l'encart qui explique son choix en tête des propositions.
import { enHiver, horsGarde, nomPays, paysProposes, periodes, portrait, pourquoiRien, proposerMassifs, raisons } from './surprise.js';
import { DEFAUT } from './planner.js';
import { ACTIVITES, activitesDe, ALERTES, enSaison, limiteSaison, REGLAGES, TECHNIQUE } from './sac.js';
import { ditSaison, poserActivites } from './activites-vue.js';
import { imagesMassif } from './apercu-vue.js';
import { $, dire, ecrire, el, jourFr, lireStock, picto } from './ui.js';
const CLE = 'pm-surprise', lireGarde = () => { try { return JSON.parse(lireStock(localStorage, CLE)) || {}; } catch { return {}; } }, garder = x => ecrire(localStorage, CLE, JSON.stringify({ ...lireGarde(), ...x }));
// La recherche en cours vient-elle d'un choix de l'app ? Gardé, pour reprendre après une page rechargée.
export const encours = () => lireGarde().encours || null, noterEncours = choisi => garder({ encours: choisi });
// `niveaux`, `lire`, `niveau` : le formulaire principal. `ouvrir` montre l'écran, `tracer` lance la recherche habituelle.
export function ecranSurprise({ niveaux, carte, lire, niveau, ouvrir, tracer, erreur }) {
  const choix = $('form-surprise'), f = choix.elements, borne = (x, max) => Math.min(max, Math.max(1, Math.round(+x.value) || 1));
  const lireChoix = () => ({ activite: f.activite?.value || 'rando', dure: !enHiver(f.periode.value) && !!TECHNIQUE[f.activite?.value] && f.dure.value === 'oui', pays: f.pays.value, periode: f.periode.value, jours: borne(f.jours, 21), personnes: borne(f.personnes, 20), niveau: +(f.niveau?.value || 1), mode: f.mode.value, forme: f.forme.value || 'libre', kmTotal: f.kmTotal.value ? Math.min(600, Math.max(3, Math.round(+f.kmTotal.value))) : '' });
  const niveauxDe = (a, periode = f.periode.value) => niveaux(a, enHiver(periode) ? 'hiver' : 'ete');
  // Une activité de l'autre saison : la période change avec elle.
  const passer = (s, k) => { f.periode.value = s; maj(); f.activite.value = k; maj(); garder(lireChoix()); choix.querySelector(`[name=activite][value=${k}]`).focus({ preventScroll: true }); dire(ditSaison(s, k)); };
  // L'activité, les pays, les niveaux et le camping suivent la période choisie.
  function maj() {
    const h = enHiver(f.periode.value), s = h ? 'hiver' : 'ete', a = enSaison(f.activite?.value, s) ? f.activite.value : activitesDe(s)[0], avant = lireChoix().niveau, pays = f.pays.options.length ? f.pays.value : null;
    poserActivites($('activites-surprise'), $('sans-sejour-surprise'), s, a, { passer, carte }); const dure = !h && !!TECHNIQUE[a] && f.dure.value === 'oui', limite = limiteSaison(a, s); $('dure-surprise').hidden = h || !TECHNIQUE[a]; $('dure-non').textContent = a === 'ferrata' ? 'Facile' : 'Classique'; $('dure-oui').textContent = a === 'ferrata' ? 'Difficile' : 'Technique'; $('alerte-surprise').textContent = dure ? ALERTES[a] : ''; $('alerte-surprise').hidden = !dure; $('limite-surprise').textContent = limite || ''; $('limite-surprise').hidden = !limite || dure;
    // Seuls les pays où l'app a vraiment trouvé des séjours pour cette activité.
    f.pays.replaceChildren(...paysProposes(undefined, a, dure, h).map(p => el('option', { value: p.code }, p.nom)), el('option', { value: '' }, 'Peu importe, surprends-moi')); if ([...f.pays.options].some(o => o.value === pays)) f.pays.value = pays;
    $('niveaux-surprise').replaceChildren(...niveauxDe(a).map(([n, a, b], i) => el('label', {}, el('input', { type: 'radio', name: 'niveau', value: i, checked: i === avant }), el('span', {}, n, el('small', {}, `${a} à ${b} km`)))));
    $('tente-surprise').hidden = h; if (h && f.mode.value === 'tente') f.mode.value = 'refuge';
  }
  function preparer() {
    const g = lireGarde(), c = lire(), poser = (x, v) => { if ([...x.options].some(o => o.value === v)) x.value = v; };
    f.periode.replaceChildren(...periodes().map(p => el('option', { value: p.v }, p.nom)));
    f.dure.value = g.dure ? 'oui' : ''; poser(f.periode, g.periode); maj(); if (f.activite && g.activite) for (const x of f.activite) x.checked = x.value === g.activite; if (!f.activite.value) f.activite[0].checked = true; maj(); poser(f.pays, g.pays); f.jours.value = g.jours || c.jours; f.personnes.value = g.personnes || c.personnes; f.mode.value = g.mode || c.mode; f.forme.value = g.forme || 'libre'; f.kmTotal.value = g.kmTotal ?? ''; maj(); f.niveau[g.niveau ?? niveau()].checked = true;
    // Un réglage changé reste visible.
    $('plus-surprise').open = f.forme.value !== 'libre' || !!f.kmTotal.value || f.mode.value !== DEFAUT.mode;
  }
  const montrer = () => { ouvrir('surprise'); preparer(); }, ouvrirListe = () => { ouvrir('massifs'); lister(); };
  const chercherMassifs = (g, vus = g.vus || []) => proposerMassifs({ pays: g.pays, periode: g.periode, jours: g.jours, doux: g.niveau === 0, activite: g.activite, dure: g.dure, vus });
  // Deux ou trois massifs, chacun avec ce qui le distingue. `vus` : ceux que la personne a passés, ou qui n'ont rien donné.
  function lister() {
    const g = lireGarde(), { liste, parmi } = g.periode ? chercherMassifs(g) : { liste: [] }, page = $('vue-massifs'); if (!liste.length) return montrer();
    const suite = [...(g.vus || []), ...liste.map(x => x.m.lieu)], encore = chercherMassifs(g, suite).liste.length, n = liste.length;
    // Chaque page montrée est retenue : on revient en arrière d'un appui, massif par massif comme on est venu.
    const avant = g.vus?.length ? el('button', { type: 'button', class: 'second', id: 'massifs-avant', onclick: () => { const l = g.pages || []; garder({ vus: l.at(-1) || [], pages: l.slice(0, -1) }); lister(); page.scrollIntoView(); } }, picto('retour', 20), 'Massifs d’avant') : null;
    page.replaceChildren(el('header', { class: 'titre' }, avant, el('h1', {}, n > 1 ? `${n === 3 ? 'Trois' : 'Deux'} massifs pour toi` : 'Un massif pour toi'), el('p', { class: 'note' }, `${ACTIVITES[g.activite]?.nom || 'Rando'}${g.dure ? (g.activite === 'ferrata' ? ' difficile' : ' technique') : ''}, ${g.pays ? `${nomPays(g.pays)}, ` : ''}${g.jours} jour${g.jours > 1 ? 's' : ''}${{ boucle: ', en boucle', traversee: ', en traversée' }[g.forme] || ''}${g.kmTotal ? `, environ ${g.kmTotal} km` : ''}. ${n > 1 ? 'Choisis celui qui te ressemble.' : 'C’est le seul que l’app connaît encore pour ce choix.'}`)),
      ...(g.dure ? [el('p', { class: 'avis' }, ALERTES[g.activite])] : []), ...liste.map((x, i) => { const garde = horsGarde(x.depart, x.m.coord[1], g.mode); return el('section', { class: 'carton massif', id: `massif${i}` }, el('ul', { class: 'caractere' }, x.rang === 1 && !g.vus?.length && n > 1 ? el('li', { class: 'atout' }, 'Le mieux noté') : null, x.force ? el('li', { class: 'bon' }, x.force) : null), el('h2', {}, x.m.nom), el('p', { class: 'note' }, `Autour de ${x.m.lieu}${g.pays ? '' : `, ${nomPays(x.m.pays)}`}`), imagesMassif(x.m),
        el('dl', { class: 'trajet' }, [...portrait(x, g), ['Quand', `À partir du ${jourFr(x.depart.debut)}`]].map(([k, v]) => el('div', {}, el('dt', {}, k), el('dd', {}, v)))), garde ? el('p', { class: 'avis' }, garde) : null, el('button', { type: 'button', class: 'principal', 'aria-label': `Voir les séjours : ${x.m.nom}`, onclick: () => tracerMassif(x, g, parmi) }, 'Voir les séjours')); }),
      el('div', { class: 'rang pleins' }, encore ? el('button', { type: 'button', class: 'second', id: 'autres-massifs', onclick: () => { garder({ vus: suite, pages: [...(g.pages || []), g.vus || []] }); lister(); page.scrollIntoView(); } }, 'D’autres massifs') : null, (g.pages?.length || 0) > 1 ? el('button', { type: 'button', class: 'second', id: 'premiers-massifs', onclick: () => { garder({ vus: [], pages: [] }); lister(); page.scrollIntoView(); } }, 'Revenir aux premiers') : null, el('button', { type: 'button', class: 'second', onclick: montrer }, 'Changer mes choix')),
      el('p', { class: 'note' }, 'Mesuré sur les meilleurs séjours de chaque massif, d’après la carte. Ce ne sont pas des avis.'));
  }
  function tracerMassif({ m, depart, rang }, { pays, periode, jours, personnes, niveau: n, mode, kmTotal = '', forme = 'libre', dure = false, activite = enHiver(periode) ? 'raquettes' : 'rando' }, parmi) {
    const hiver = enHiver(periode), [, kmMin, kmMax, d, rythme] = niveauxDe(activite, periode)[n];
    // Rien ne reste d'une recherche précédente : ni passages, ni nuits, ni description.
    return tracer({ saison: hiver ? 'hiver' : 'ete', activite, zone: m.lieu, point: JSON.stringify({ nom: m.lieu, coord: m.coord, pays: m.pays }), date: depart.debut, jours, personnes, mode, forme, kmMin, kmMax, kmTotal, rythme: +rythme, dplusMin: Math.round(d * .3 / 50) * 50, dplusMax: Math.round(d * 1.3 / 50) * 50, ...((dure ? TECHNIQUE : REGLAGES)[activite]), ...(hiver ? { sac: 2 } : {}) },
      { activite, dure, pays, periode, jours, personnes, niveau: n, mode, forme, kmTotal, lieu: m.lieu, massif: m.nom, ou: m.pays, depart, rang, parmi });
  }
  // Rien de satisfaisant dans ce massif : on revient au choix, sans lui. Une panne de réseau, elle, ne l'écarte pas.
  function echec(choisi, e) {
    const rien = /critères|activité|enchaînement|hébergement|itinéraire d'hiver|camping/i.test(e.message), g = lireGarde(); if (rien) garder({ vus: [...(g.vus || []), choisi.lieu] }); if (!chercherMassifs(lireGarde()).liste.length) { garder({ vus: [], pages: [] }); montrer(); } else ouvrirListe();
    erreur(rien ? new Error(`Rien de satisfaisant dans le massif ${choisi.massif} avec tes choix. En voici d’autres.`) : e);
  }
  choix.addEventListener('change', ev => { if (/^(periode|activite|dure)$/.test(ev.target.name)) maj(); garder(lireChoix()); });
  for (const b of choix.querySelectorAll('[data-pas]')) b.addEventListener('click', () => { const i = b.parentElement.querySelector('input'); const c = lireChoix(), [, a, z] = niveauxDe(c.activite)[c.niveau]; i.value = Math.min(+i.max, Math.max(+i.min, (+i.value || (i.name === 'kmTotal' ? Math.round((a + z) * .4 * c.jours / 5) * 5 : 0)) + +b.dataset.pas)); garder(lireChoix()); });
  choix.addEventListener('submit', ev => { ev.preventDefault(); const c = lireChoix(); garder({ ...c, vus: [], pages: [] }); if (chercherMassifs(c, []).liste.length) ouvrirListe(); else erreur(new Error(pourquoiRien(c))); });
  // L'accueil repart de zéro, sauf les habitudes : activité, pays, période, gens, nuits et niveau. Rend de quoi revenir.
  const remettre = () => { const g = lireStock(localStorage, CLE), { activite, pays, periode, personnes, mode, niveau: n, dure } = lireGarde(); ecrire(localStorage, CLE, null); if (activite) garder({ activite, pays: dure ? undefined : pays, periode, personnes, mode, niveau: n }); return () => ecrire(localStorage, CLE, g); };
  $('vider-surprise').prepend(picto('vider', 22)); $('vider-surprise').addEventListener('click', () => {
    const avant = lireChoix(), { jours, personnes, mode } = DEFAUT; f.dure.value = ''; garder({ activite: undefined, dure: undefined, pays: undefined, periode: undefined, jours, personnes, mode, forme: 'libre', kmTotal: '', niveau: 1 }); f.activite[0].checked = true; preparer(); f.periode.selectedIndex = 0; maj(); f.activite[0].checked = true; maj(); f.pays.selectedIndex = 0;
    dire('Choix réinitialisés', 'Annuler', () => { garder(avant); preparer(); });
  });
  $('ouvrir-surprise')?.addEventListener('click', () => { if ($('vue-surprise').hidden) montrer(); });
  return { ouvrir: montrer, preparer, lister, echec, remettre };
}
// En tête des propositions : la date, les raisons, et de quoi demander autre chose.
export function vueNotreChoix(s, autre) {
  const x = s.surprise, garde = horsGarde(x.depart, s.coord[1], x.mode);
  return el('section', { class: 'carton notre-choix', id: 'notre-choix' }, el('h2', {}, 'Pourquoi ce séjour'), el('p', {}, el('strong', {}, `Départ conseillé le ${jourFr(x.depart.debut)}`), `, depuis ${s.props[0].etapes[0].points[0].nom}.`), el('ul', { class: 'raisons' }, raisons(s.props[0], x).map(t => el('li', {}, t))), garde ? el('p', { class: 'avis' }, garde) : null,
    el('p', { class: 'note' }, 'Notes calculées d’après la carte et la météo passée, pas des avis. Appelle les refuges avant de partir.'), el('button', { type: 'button', class: 'second', id: 'autre-massif', onclick: autre }, 'Voir les autres massifs'));
}
