// La page « Démarrer » : le séjour du moment, le jour à marcher, et un seul gros bouton. Ouverte depuis la barre du bas, à tout moment.
import { journee, temps } from './activite.js';
import { gpsPossible } from './natif.js';
import { duoDuJour } from './duo-garde.js';
import { choixVersion } from './duo-vue.js';
import { heures } from './geo.js';
import { aujourdhui, enCours } from './sejour.js';
import { jourPropose, ordonner, tracePrevue } from './depart.js';
import { niveauJour } from './sections.js';
import { badge } from './sections-vue.js';
import { dernierType, retenirType, sansGps, TYPES } from './libre.js';
import { alerteDe } from './sac.js';
import { $, ecrire, el, jourFr, km, lireStock, nb, picto } from './ui.js';
const AUTRES = 4, CLE = 'pm-depart';
const quandPart = (s, ec) => { const d = s.criteres.date, j = aujourdhui(); return ec?.id === s.id ? 'Séjour en cours' : d && d > j ? `Départ prévu le ${jourFr(d, false)}` : d === j ? 'C’est aujourd’hui' : null; };
const nomDe = s => `${s.nom}${s.versNom ? ` vers ${s.versNom}` : ''}`;
const NEIGE = 'Sans itinéraire, l’app ne te prévient d’aucun danger. Lis le bulletin d’avalanche avant de partir, et prends DVA, pelle et sonde.';
export const PRUDENCE = { skirando: NEIGE, raquettes: NEIGE, ferrata: 'Sans itinéraire, l’app ne connaît ni la difficulté ni l’état de la voie. Renseigne-toi avant de partir, auprès d’un guide ou de l’office de tourisme.', alpi: 'Sans itinéraire, l’app ne te prévient d’aucun danger. Renseigne-toi sur les conditions du jour, auprès d’un guide ou d’un refuge.' };
// Partir sans itinéraire : on dit ce que l'on fait, et c'est tout.
function sansItineraire(lancer, inviter) {
  let type = dernierType(); const avis = el('p', { class: 'avis', role: 'status', hidden: true }), go = el('button', { type: 'button', class: 'principal lancer', id: 'partir-libre', onclick: () => { go.disabled = true; retenirType(type); lancer(type); } }, picto('depart', 26), el('span', {}));
  const choix = [[false, 'Dehors, avec ta trace'], [true, 'Sans GPS, juste le temps']].map(([sans, titre]) => el('section', { class: 'groupe-types' }, el('h3', {}, titre), el('div', { class: 'types-libre', role: 'group', 'aria-label': titre }, Object.entries(TYPES).filter(([k]) => sansGps(k) === sans).map(([k, [nom, p]]) => el('button', { type: 'button', 'data-type': k, onclick: () => { type = k; maj(); } }, picto(p, 24), nom)))));
  const gps = el('p', { class: 'alerte' }, 'Cet appareil ne donne pas sa position : l’activité ne peut pas démarrer ici.'), dit = el('p', { class: 'note' });
  const avec = inviter && gpsPossible() ? el('button', { type: 'button', class: 'second', id: 'inviter-libre', onclick: () => { retenirType(type); inviter(type); } }, picto('groupe', 20), 'Inviter un ami') : null;
  const maj = () => { const sans = sansGps(type); if (avec) { avec.disabled = !type; avec.hidden = sans; } gps.hidden = sans || gpsPossible(); go.hidden = !gps.hidden; dit.textContent = sans ? 'À la fin, ton temps est enregistré. Le GPS reste éteint.' : 'À la fin, ton tracé, ta distance, ta montée et ton temps sont enregistrés.'; for (const b of choix.flatMap(x => [...x.querySelectorAll('button')])) b.setAttribute('aria-pressed', String(b.dataset.type === type)); go.disabled = !type; go.lastChild.textContent = type ? 'Démarrer' : 'Choisis ton activité'; avis.hidden = !PRUDENCE[type]; avis.textContent = PRUDENCE[type] || ''; }; maj();
  return el('section', { class: 'depart', id: 'depart-libre', 'aria-label': 'Partir sans itinéraire' }, el('h2', {}, 'Que fais-tu aujourd’hui ?'), choix, avis, gps, go, avec, dit);
}
// `partir(s, i, j)` lance l'enregistrement, `voir(s, i)` ouvre la fiche (ou les propositions si i est absent).
export function montrerDepart(liste, { voulu = null, version = null, groupe = () => null, partis = () => [], jourLance = () => null, ditPartis, partir, partirLibre, inviterLibre = null, inviterSortie = null, voir, creer, proposer, sejours, entrainement }) {
  const ec = enCours(), l = ordonner(liste, aujourdhui(), ec), boite = $('vue-demarrer'), tete = texte => el('header', { class: 'titre' }, el('h1', {}, 'Démarrer'), texte ? el('p', { class: 'note' }, texte) : null);
  if (!l.length) return boite.replaceChildren(tete('Pars comme tu veux : l’app mesure tout.'), sansItineraire(partirLibre, inviterLibre), el('div', { class: 'vide' }, el('h2', {}, 'Ou suis un itinéraire'), el('p', {}, 'Trouve un séjour, même d’une seule journée, et enregistre-le. Tu le lanceras ensuite d’ici.'), el('button', { type: 'button', class: 'principal', id: 'depart-creer', onclick: creer }, 'Je sais où aller'), el('button', { type: 'button', class: 'second', id: 'depart-proposer', onclick: proposer }, 'Propose-moi un endroit'), entrainement ? el('button', { type: 'button', class: 'second', id: 'depart-entrainement', onclick: entrainement }, 'Une sortie d’un jour') : null));
  let s = l.find(x => x.id === voulu?.id) || l.find(x => partis(x).length) || l.find(x => tracePrevue(x, ec) >= 0) || l[0], i = voulu?.id === s.id && s.props[voulu.i] ? voulu.i : tracePrevue(s, ec), j = 0;
  const jourDe = () => { const k = groupe(s, i) ? jourLance(partis(s)) : null; j = !s.props[i] ? 0 : s.props[i].etapes[k] ? k : jourPropose(s, s.props[i], aujourdhui(), ec); }; jourDe();
  function carte() {
    const t = s.props[i], note = quandPart(s, ec); if (!t) return el('section', { class: 'depart' }, note ? el('p', { class: 'depart-quand' }, note) : null, el('h2', {}, nomDe(s)), el('p', {}, `Cette recherche a ${s.props.length} itinéraires. Ouvre celui que tu veux marcher.`), el('button', { type: 'button', class: 'principal', id: 'choisir-itineraire', onclick: () => voir(s) }, 'Choisir l’itinéraire'));
    const e = t.etapes[j], fait = journee(s.activites?.[t.nom], j), n = niveauJour(e), dure = alerteDe(s.criteres), avec = groupe(s, i), eux = avec ? partis(s) : [], go = (x, ev) => { ev.currentTarget.disabled = true; partir(s, i, j, x); }, seul = fait ? `Reprendre le jour ${j + 1}` : `Démarrer le jour ${j + 1}`;
    return el('section', { class: 'depart', 'aria-label': 'Ta prochaine journée' }, note ? el('p', { class: 'depart-quand' }, note) : null, el('h2', {}, t.nom),
      t.etapes.length > 1 ? el('div', { class: 'puces choix-jour', role: 'group', 'aria-label': 'Quel jour marches-tu ?' }, t.etapes.map((x, k) => { const vu = journee(s.activites?.[t.nom], k); return el('button', { type: 'button', 'data-jour': k, 'aria-pressed': String(k === j), 'aria-label': `Jour ${k + 1}${vu ? ', déjà enregistré' : ''}`, onclick: () => { j = k; dessiner(); boite.querySelector(`[data-jour="${k}"]`).focus({ preventScroll: true }); } }, `J${k + 1}${vu ? ' ✓' : ''}`); })) : null,
      el('p', { class: 'depart-ou' }, e.titre), el('dl', { class: 'chiffres' }, [['Distance', `${km(e.km)} km`], ['Montée', `${nb(e.dplus)} m`], ['Marche', heures(e.heures)]].map(([a, b]) => el('div', {}, el('dt', {}, a), el('dd', {}, b)))),
      version && duoDuJour(t, j)?.autre ? choixVersion(t, j, v => { if (duoDuJour(s.props[i], j)?.mien === v) return; version(s, i, j, v); dessiner(); boite.querySelector(`[data-version="${j}${v}"]`)?.focus({ preventScroll: true }); }) : null, badge(n, 'Au plus dur : '),
      eux.length ? el('p', { class: 'depart-eux', role: 'status' }, ditPartis(eux)) : null,
      gpsPossible() ? (avec ? [el('button', { type: 'button', class: 'principal lancer', id: 'partir-ensemble', onclick: ev => go(true, ev) }, picto('depart', 26), eux.length ? 'Rejoindre le groupe' : 'Démarrer avec le groupe'), el('p', { class: 'note' }, 'Vous vous voyez sur la carte. Ton point n’est partagé que pendant cette journée, jusqu’à « Terminer ».'), el('button', { type: 'button', class: 'second', id: 'partir', onclick: ev => go(false, ev) }, 'Démarrer sans partager ma position')] : el('button', { type: 'button', class: 'principal lancer', id: 'partir', onclick: ev => go(false, ev) }, picto('depart', 26), seul)) : el('p', { class: 'alerte' }, 'Cet appareil ne donne pas sa position : l’activité ne peut pas démarrer ici.'),
      inviterSortie && !avec && !s.groupe && gpsPossible() ? el('button', { type: 'button', class: 'second', id: 'inviter-sortie', onclick: () => inviterSortie(s, i) }, picto('groupe', 20), 'Inviter un ami') : null,
      fait ? el('p', { class: 'note' }, `Déjà enregistré : ${km(fait.km)} km en ${temps(fait.duree)}. La suite s’y ajoute.`) : null, dure ? el('p', { class: 'avis' }, dure) : null,
      el('button', { type: 'button', class: 'lien', id: 'voir-sejour', onclick: () => voir(s, i) }, s.classique ? 'Voir la sortie en entier' : 'Voir le séjour en entier'));
  }
  // Un séjour voulu, en cours, du jour, ou un groupe déjà parti : son itinéraire passe devant. Sinon, comme la dernière fois.
  let libre = !(voulu || partis(s).length || quandPart(s, ec) && !(s.criteres.date > aujourdhui())) && lireStock(localStorage, CLE) === 'libre';
  const modes = () => el('div', { class: 'segments boutons', id: 'mode-depart', role: 'group', 'aria-label': 'Avec ou sans itinéraire ?' }, [[false, 'Mon itinéraire'], [true, 'Sans itinéraire']].map(([v, nom]) => el('button', { type: 'button', 'data-libre': String(v), 'aria-pressed': String(v === libre), onclick: () => { if (v === libre) return; libre = v; ecrire(localStorage, CLE, v ? 'libre' : null); dessiner(); boite.querySelector(`[data-libre="${v}"]`).focus({ preventScroll: true }); } }, nom)));
  function dessiner() {
    if (libre) { if (!boite.querySelector('#depart-libre')) boite.replaceChildren(tete(), modes(), sansItineraire(partirLibre, inviterLibre)); return; }
    const reste = l.filter(x => x !== s), ligne = x => { const k = tracePrevue(x, ec), t = x.props[k], sous = quandPart(x, ec) || (t ? nomDe(x) : `${x.props.length} itinéraires au choix`); return el('li', {}, el('button', { type: 'button', onclick: () => { s = x; i = k; jourDe(); dessiner(); $('panneau').scrollTop = 0; scrollTo(0, 0); } }, el('span', {}, el('strong', {}, t ? t.nom : nomDe(x)), el('small', {}, sous)), picto('retour', 20))); };
    boite.replaceChildren(tete(), modes(), carte(), ...(reste.length ? [el('h2', {}, 'Un autre séjour'), el('ul', { class: 'depart-autres' }, reste.slice(0, AUTRES).map(ligne))] : []), ...(reste.length > AUTRES ? [el('button', { type: 'button', class: 'second', onclick: sejours }, `Voir mes ${l.length} séjours`)] : []));
  }
  dessiner();
  // Quelqu'un du groupe vient de partir : la page le dit, sans changer le séjour affiché.
  return () => { if (!boite.querySelector('.lancer:disabled')) { if (partis(s).length) jourDe(); dessiner(); } };
}
