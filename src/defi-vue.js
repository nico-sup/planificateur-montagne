// Le défi de l'année à l'écran : la carte en haut du profil, la page du défi, le mot de fin d'activité, et le défi d'une autre personne sur son profil.
import { temps } from './activite.js';
import { ditDefi, nomDefi, phraseDefi, pictoDefi, unite } from './choix-defi.js';
import { cadre } from './compte-vue.js';
import { duree, lirePerso } from './defi-perso.js';
import { jourDuRang, lireDefi, NOMS, pictoDe, semaine } from './defi.js';
import { initiales } from './groupe.js';
import { TYPES } from './libre.js';
import { $, el, nb, picto, svg } from './ui.js';
const PALIERS = [7, 30, 100, 200, 300, 365], pluriel = (n, un, l) => `${nb(n)} ${n > 1 ? l : un}`;
const INITIALES = ['L', 'M', 'M', 'J', 'V', 'S', 'D'], JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'], MOIS = ['janv.', 'févr.', 'mars', 'avril', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

// La montée de l'année : chaque jour actif fait avancer sur la crête, et rien ne fait redescendre.
const CRETE = [[0, 118], [34, 108], [62, 112], [98, 92], [126, 97], [164, 74], [190, 80], [226, 56], [250, 61], [290, 34], [320, 22]];
const PAS = CRETE.slice(1).map((p, i) => Math.hypot(p[0] - CRETE[i][0], p[1] - CRETE[i][1])), LONG = PAS.reduce((a, b) => a + b, 0);
// Où l'on en est sur la crête : le point, et le chemin déjà fait.
function vers(f) { let r = Math.min(1, f) * LONG; for (let i = 0; i < PAS.length; i++) { if (r <= PAS[i]) { const k = r / PAS[i], [a, b] = CRETE[i], [c, d] = CRETE[i + 1], p = [a + (c - a) * k, b + (d - b) * k]; return { p, fait: [...CRETE.slice(0, i + 1), p] }; } r -= PAS[i]; } return { p: CRETE.at(-1), fait: CRETE }; }
export function montee(n, total, paliers) {
  const m = vers(n / total), t = l => l.map(p => p.map(v => v.toFixed(1)).join()).join(' ');
  return svg('svg', { viewBox: '0 0 340 140', class: 'montee', 'aria-hidden': 'true', preserveAspectRatio: 'xMidYMax meet' },
    svg('path', { class: 'loin-1', d: 'M0 96L40 66l26 18 44-44 34 32 30-20 48 30 40-46 36 26 42-20V140H0z' }), svg('polygon', { class: 'pres', points: `0,140 ${t(CRETE)} 340,40 340,140` }),
    svg('polyline', { class: 'chemin', points: t(CRETE) }), svg('polyline', { class: 'fait', points: t(m.fait) }),
    ...paliers.map(x => { const [a, b] = vers(x / total).p; return svg('circle', { cx: a, cy: b, r: 3, class: x <= n ? 'palier passe' : 'palier' }); }),
    svg('path', { class: 'fanion', d: 'M320 22V2l13 5-13 5' }), svg('circle', { class: 'halo', cx: m.p[0], cy: m.p[1], r: 11 }), svg('circle', { class: 'ici', cx: m.p[0], cy: m.p[1], r: 6 }));
}
const points = (r, petit = false) => el('ol', { class: petit ? 'semaine-defi petite' : 'semaine-defi', 'aria-label': 'Cette semaine' }, semaine(r).map((x, k) => el('li', { class: [x.fait && 'fait', x.auj && 'auj', x.futur && 'futur'].filter(Boolean).join(' ') || null, 'aria-label': `${JOURS[k]} : ${x.fait ? 'fait' : x.futur ? 'à venir' : x.auj ? 'à faire' : 'repos'}` }, petit ? null : el('span', { 'aria-hidden': 'true' }, INITIALES[k]), el('i', {}, x.fait ? picto('garde', petit ? 12 : 20) : null))));
function phrase(r) {
  if (r.choix !== 'jour') return phraseDefi(r);
  if (r.fait) return r.serie > 1 ? `C’est fait pour aujourd’hui. ${r.serie} jours de suite, bravo !` : 'C’est fait pour aujourd’hui. Bravo !';
  if (!r.n) return 'Dix minutes suffisent pour gagner ton premier jour.';
  return r.serie ? `Dix minutes aujourd’hui, et ta série passe à ${r.serie + 1} jours.` : `On repart quand tu veux : tes ${pluriel(r.n, 'jour', 'jours')} restent gagnés.`;
}
// Dans l'unité du défi choisi : jours, sorties, séances.
const mots = r => `${unite(r.choix, r.v)} sur ${nb(r.but)}${duree(r.choix) && ` ${duree(r.choix)}`}`, tete = (r, changer) => el('div', { class: 'tete-defi' }, changer ? el('button', { type: 'button', class: 'second', id: 'changer-defi', onclick: changer }, 'Changer de défi') : null, el('p', { class: 'sur-defi' }, `Défi ${r.an}`), el('p', { class: 'nom-defi' }, nomDefi(r.choix)), el('p', { class: 'nombre-defi' }, el('b', {}, nb(r.v)), ' ', el('span', {}, mots(r))), montee(r.v, r.but, r.choix === 'jour' ? PALIERS.slice(1, -1) : [.25, .5, .75].map(k => r.but * k)));

// ---- En haut de « Mes activités » ----
// Une carte par défi, à faire glisser. Celle d'après dépasse toujours un peu : un autre défi, ou la place pour en ajouter un.
export function carteDefi(l, { ouvrir, lancer }) {
  if (!lireDefi().depuis) return el('section', { class: 'carte-defi neuf', id: 'carte-defi' }, el('div', { class: 'pied-defi' }, el('h2', {}, 'Choisis ton défi de l’année'), el('p', {}, 'Une activité par jour, ou un défi à ta mesure. Tout compte, dès dix minutes.'), el('button', { type: 'button', class: 'principal', id: 'lancer-defi', onclick: () => lancer(0) }, 'Choisir mon défi')));
  return el('div', { class: 'piste-defis', role: 'group', 'aria-label': 'Mes défis', tabindex: 0 }, l.map((r, i) => uneCarte(r, i, { ouvrir: () => ouvrir(i), lancer: () => lancer(i) })), l.length < 5 ? el('button', { type: 'button', class: 'plus-defi', id: 'plus-defi', onclick: () => lancer(l.length) }, picto('ajouter', 32), el('strong', {}, 'Ajouter un défi'), el('small', {}, 'Tu peux en suivre plusieurs.')) : null);
}
function uneCarte(r, i, { ouvrir, lancer }) {
  return el('section', { class: 'carte-defi', id: i ? null : 'carte-defi' }, el('button', { type: 'button', class: 'ouvrir-defi', id: i ? null : 'ouvrir-defi', 'aria-label': `Défi ${r.an} : ${nb(r.v)} ${mots(r)}. Ouvrir`, onclick: ouvrir }, tete(r)), el('div', { class: 'pied-defi' }, points(r), el('p', {}, phrase(r)), el('button', { type: 'button', class: 'second', onclick: ouvrir }, 'Voir mon défi'), el('button', { type: 'button', class: 'lien', id: i ? null : 'changer-defi-profil', onclick: lancer }, 'Changer de défi')));
}
// ---- L'année, un point par jour ----
export function grille(r) {
  return el('div', { class: 'annee-defi', role: 'img', 'aria-label': `${pluriel(r.n, 'jour actif', 'jours actifs')} en ${r.an}` }, MOIS.map((nom, m) => {
    const debut = [...Array(r.jours.length).keys()].filter(i => +jourDuRang(r.an, i).slice(5, 7) === m + 1);
    return el('div', { class: 'mois-defi' }, el('span', {}, nom), el('div', {}, debut.map(i => el('i', { class: r.jours[i] === '1' ? 'fait' : i === r.ici ? 'auj' : i > r.ici ? 'futur' : null }))), el('b', {}, r.mois[m] ? nb(r.mois[m]) : ''));
  }));
}
export function parType(r) {
  const l = Object.entries(r.types).sort((a, b) => b[1] - a[1]); if (!l.length) return null; const max = l[0][1];
  return el('ul', { class: 'types-defi' }, l.map(([k, n]) => el('li', {}, picto(pictoDe(k), 24), el('span', {}, NOMS[k]), el('b', {}, nb(n)), el('span', { class: 'jauge', 'aria-hidden': 'true' }, el('i', { style: `width:${(n / max * 100).toFixed(0)}%` })))));
}
const chiffres = l => el('dl', { class: 'chiffres trois' }, l.map(([a, b]) => el('div', {}, el('dt', {}, a), el('dd', {}, b))));
const enJours = n => pluriel(n, 'jour', 'jours'), nombres = r => chiffres([['Série en cours', enJours(r.serie)], ['Meilleure série', enJours(r.record)], ['Activités', nb(r.total)]]);

// ---- Les amis ----
// `amis` : null pendant la lecture, sinon [{ de, b, uid, r, envoye }]. `r` null : la personne ne montre pas de défi.
function lesAmis(r, { principal = r, amis, moi, profil, bravo, versAmis, souci, bravos }) {
  const l = (amis || []).filter(x => x.r), rangs = [...l, { moi: true, de: moi, r: principal }].sort((a, b) => b.r.n - a.r.n);
  const ligne = x => el('li', { class: x.moi ? 'moi' : null }, x.moi ? el('span', { class: 'rond-ami', 'aria-hidden': 'true' }, initiales(x.de || 'Moi')) : el('button', { type: 'button', class: 'rond-ami', 'aria-label': `Profil de @${x.de}`, onclick: () => profil(x.uid) }, initiales(x.de)),
    el('div', {}, x.moi ? el('strong', {}, 'Toi') : el('strong', { class: 'arobase', translate: 'no' }, `@${x.de}`), el('small', {}, nomDefi(x.r.choix)), el('small', {}, `${nb(x.r.v)} ${mots(x.r)}`), points(x.r, true)),
    x.moi ? null : el('button', { type: 'button', class: 'second', disabled: x.envoye, onclick: async ev => { const b = ev.currentTarget; b.disabled = true; if (await bravo(x)) b.textContent = 'Envoyé'; else b.disabled = false; } }, x.envoye ? 'Envoyé' : x.r.fait ? 'Bravo !' : 'Encourager'));
  return el('section', { class: 'bloc', id: 'amis-defi' }, el('h2', {}, 'Avec mes amis'),
    bravos?.length ? el('p', { class: 'bravos', role: 'status' }, picto('main', 24), el('span', {}, bravos.length > 1 ? `${nb(bravos.length)} amis t’encouragent : ${bravos.map(x => `@${x}`).join(', ')}` : `@${bravos[0]} t’encourage`)) : null,
    souci ? el('p', { class: 'note' }, souci) : amis === null ? el('p', { class: 'note', role: 'status' }, 'Un instant…') : l.length ? el('ul', { class: 'liste-defi' }, rangs.map(ligne)) : el('p', {}, amis.length ? 'Tes amis ne montrent pas encore leur défi. Lance un défi commun : vous avancez ensemble, sans rien régler d’autre.' : 'À plusieurs, on tient mieux. Ajoute un ami : vous verrez vos jours et vous pourrez vous encourager.'),
    l.length || amis?.length || (amis === null && !souci) ? null : el('button', { type: 'button', class: 'second', id: 'defi-amis', onclick: versAmis }, 'Ajouter un ami'));
}
// ---- La page ----
export function montrerDefi(r, o) {
  const suivant = PALIERS.find(x => x > r.n), etat = lireDefi();
  $('vue-defi').replaceChildren(...[el('h1', { class: 'cache' }, `Défi ${r.an}`), el('section', { class: 'carte-defi pleine' }, tete(r, o.changer), el('div', { class: 'pied-defi' }, points(r), el('p', { class: 'mot-defi' }, phrase(r)), el('button', { type: 'button', class: r.fait ? 'second' : 'principal', id: 'bouger', onclick: o.demarrer }, r.fait ? 'Encore une activité' : 'Bouger aujourd’hui'), el('button', { type: 'button', class: 'lien', id: 'deja-faite', onclick: o.deja }, 'Ajouter une activité déjà faite'))),
    nombres(r),
    r.choix === 'jour' && suivant ? el('div', { class: 'prochain-defi' }, el('p', {}, el('strong', {}, suivant - r.n > 1 ? `Encore ${suivant - r.n} jours` : 'Encore 1 jour'), ` pour le timbre des ${suivant} jours`), el('div', { class: 'jauge', 'aria-hidden': 'true' }, el('i', { style: `width:${(r.n / suivant * 100).toFixed(1)}%` }))) : null,
    o.rappels ? el('button', { type: 'button', class: 'second', id: 'defi-rappels', onclick: o.rappels }, 'Mes rappels') : null,
    o.communs, lesAmis(r, o), el('button', { type: 'button', class: 'principal partager-defi', id: 'partager-defi', onclick: o.partager }, picto('partager', 20), 'Partager mon défi'),
    el('section', { class: 'bloc' }, el('h2', {}, 'Mon année'), grille(r)), parType(r) ? el('section', { class: 'bloc' }, el('h2', {}, 'Mes activités'), parType(r)) : null,
    el('details', { class: 'plus', id: 'regles-defi' }, el('summary', {}, 'Comment ça compte ?'), el('ul', {}, ['Une activité d’au moins dix minutes, ou d’un kilomètre, et le jour est gagné.', 'Un jour manqué n’efface rien : tes jours restent gagnés.', 'Un jour de repos par semaine ne casse pas ta série. Blessé, malade ou mauvais temps : repose-toi.', 'Tes activités depuis le 1er janvier comptent déjà.'].map(x => el('li', {}, x)))),
    el('details', { class: 'plus', id: 'reglages-defi' }, el('summary', {}, 'Qui voit mon défi ?'), o.peutMontrer ? el('label', { class: 'case' }, el('input', { type: 'checkbox', id: 'montrer-defi', checked: !!etat.montre, onchange: o.montrer }), el('span', {}, 'Le montrer sur mon profil', el('small', {}, 'Aux mêmes personnes que ton profil'))) : el('p', {}, 'Toi seul. Pour le montrer à tes amis, choisis un pseudo dans « Mon compte ».'), el('p', { class: 'note' }, 'Ils voient ton premier défi, où tu en es, tes jours, leur nombre et tes types d’activité. Jamais un lieu, un tracé ni une heure.'), el('button', { type: 'button', class: 'lien', id: 'arreter-defi', onclick: o.arreter }, 'Arrêter le défi'))].filter(Boolean));
}
// ---- Choisir ----
// Une carte par défi. Ceux d'après mes goûts d'abord.
export function montrerChoix({ pourToi, autres }, { an, rempli, prendre, creer, gouts, actuel, but }) {
  const d = $('amis'), ligne = c => el('button', { type: 'button', class: 'un-defi', 'data-defi': c, onclick: () => prendre(c) }, picto(pictoDefi(c), 28), el('span', {}, el('strong', {}, nomDefi(c)), el('small', {}, c === actuel ? 'Ton défi en ce moment' : c === 'dehors' || c.startsWith('sport:') ? `${nb(but(c))} ${unite(c, but(c))} d’ici fin décembre` : ditDefi(c))));
  cadre(d, `Ton défi ${an}`, el('button', { type: 'button', class: 'un-defi creer-defi', id: 'creer-defi', onclick: creer }, picto('ajouter', 28), el('span', {}, el('strong', {}, lirePerso(actuel) ? 'Modifier mon défi' : 'Créer mon défi'), el('small', {}, 'Tes activités, ton objectif, ta durée.'))), pourToi.length ? el('section', { class: 'choix-defi', id: 'defis-pour-toi' }, el('h3', {}, 'Pour toi'), pourToi.map(ligne)) : null, rempli ? null : el('div', { class: 'vers-gouts' }, el('p', {}, 'Dis ce que tu aimes, et je te propose des défis à ta mesure.'), el('button', { type: 'button', class: 'second', id: 'defi-gouts', onclick: gouts }, 'Dire mes goûts')),
    el('section', { class: 'choix-defi' }, el('h3', {}, pourToi.length ? 'D’autres défis' : 'Des idées de défis'), autres.map(ligne)), rempli ? el('button', { type: 'button', class: 'lien', id: 'defi-gouts', onclick: gouts }, 'Modifier mes goûts') : null); if (!d.open) d.showModal(); d.scrollTop = 0;
}
// Le défi choisi, à régler avant de dire oui. `lire` rend { c, but, v }, `pas` le change.
export function montrerReglage({ lire, pas, retour, suite }) {
  const d = $('amis'), moins = el('button', { type: 'button', class: 'second', 'aria-label': 'Moins' }, '−'), plus = el('button', { type: 'button', class: 'second', 'aria-label': 'Plus' }, '+'), nombre = el('output'), nom = el('strong'), fait = el('p', { class: 'note' });
  const maj = () => { const { c, but, v } = lire(); nom.textContent = nomDefi(c); nombre.replaceChildren(el('b', {}, nb(but)), ' ', el('span', {}, unite(c, but))); fait.textContent = v ? `Déjà ${nb(v)} depuis le 1er janvier : ça compte.` : 'On commence aujourd’hui.'; }; moins.onclick = () => { pas(-1); maj(); }; plus.onclick = () => { pas(1); maj(); }; maj();
  const c = lire().c; cadre(d, 'Mon objectif', el('div', { class: 'nom-regle' }, picto(pictoDefi(c), 32), el('div', {}, nom, el('small', {}, ditDefi(c)))), c === 'jour' ? el('div', { class: 'objectif' }, nombre) : el('div', { class: 'objectif regler-duree', role: 'group', 'aria-label': 'Mon objectif' }, moins, nombre, plus), fait, el('p', { class: 'note' }, 'Un jour manqué n’efface rien. Blessé, malade ou mauvais temps : repose-toi.'), ...suite, el('button', { type: 'button', class: 'lien', id: 'autre-defi', onclick: retour }, 'Voir les autres défis')); d.scrollTop = 0;
}
// ---- Une activité déjà faite, sans l'app ----
export function demanderSeance(garder) {
  const d = $('amis'); let type = null, minutes = 30, hier = false; const dit = el('output', {}, temps(1800)), ok = el('button', { type: 'button', class: 'principal', id: 'garder-seance', disabled: true, onclick: async () => { ok.disabled = true; d.close(); await garder(type, minutes * 60, hier); } }, 'Ajouter');
  const pas = n => () => { minutes = Math.min(720, Math.max(10, minutes + n)); dit.textContent = temps(minutes * 60); };
  const choix = el('div', { class: 'types-libre', role: 'group', 'aria-label': 'Quelle activité ?' }, Object.entries(TYPES).map(([k, [nom, p]]) => el('button', { type: 'button', 'data-type': k, 'aria-pressed': 'false', onclick: () => { type = k; for (const b of choix.children) b.setAttribute('aria-pressed', String(b.dataset.type === k)); ok.disabled = false; } }, picto(p, 24), nom)));
  const quand = el('div', { class: 'segments boutons', role: 'group', 'aria-label': 'Quel jour ?' }, [[false, 'Aujourd’hui'], [true, 'Hier']].map(([v, t]) => el('button', { type: 'button', 'aria-pressed': String(v === hier), onclick: ev => { hier = v; for (const b of quand.children) b.setAttribute('aria-pressed', String(b === ev.currentTarget)); } }, t)));
  cadre(d, 'Une activité déjà faite', choix, quand, el('div', { class: 'regler-duree', role: 'group', 'aria-label': 'Durée' }, el('button', { type: 'button', class: 'second', 'aria-label': 'Cinq minutes de moins', onclick: pas(-5) }, '−'), dit, el('button', { type: 'button', class: 'second', 'aria-label': 'Cinq minutes de plus', onclick: pas(5) }, '+')), ok); if (!d.open) d.showModal();
}
// ---- Juste après « Terminer » ----
export function motDuJour(r, premiere, ouvrir) {
  return el('section', { class: 'jour-gagne', id: 'jour-gagne', role: 'status' }, el('span', { class: 'medaille' }, el('b', {}, nb(r.n))), el('div', {}, el('strong', {}, premiere ? (r.n > 1 ? `${nb(r.n)} jours gagnés !` : 'Premier jour gagné !') : 'Encore une aujourd’hui, bravo !'), el('small', {}, r.choix !== 'jour' ? `${nb(r.v)} ${mots(r)}` : r.serie > 1 ? `${r.serie} jours de suite` : `Défi ${r.an}`)), points(r), el('button', { type: 'button', class: 'second', onclick: ouvrir }, 'Voir mon défi'));
}
// ---- Sur le profil d'une autre personne ----
export const defiDe = r => el('section', { class: 'defi-public', id: 'defi-public' }, tete(r), el('div', { class: 'pied-defi' }, points(r), nombres(r), parType(r), el('details', { class: 'plus' }, el('summary', {}, 'Son année'), grille(r))));

// ---- L'image à partager ----
// Dessinée sur ce téléphone : des nombres et la crête, ni lieu ni tracé.
export async function imageDefi(r, pseudo, nomApp, dit = x => x) {
  await document.fonts?.ready; const c = document.createElement('canvas'), L = c.width = 1080, H = c.height = 1350, g = c.getContext('2d'), s = getComputedStyle(document.documentElement), v = n => s.getPropertyValue(n).trim(), titre = '"Titres","Arial Narrow",sans-serif', texte = '"Red Hat Text Variable",system-ui,sans-serif';
  const ciel = g.createLinearGradient(0, 0, 0, H); ciel.addColorStop(0, v('--ciel1')); ciel.addColorStop(.75, v('--ciel2')); g.fillStyle = ciel; g.fillRect(0, 0, L, H);
  const ecrireLa = (t, x, y, px, poids = 800, police = titre, couleur = v('--sur-ciel')) => { g.font = `${poids} ${px}px ${police}`; g.fillStyle = couleur; g.fillText(t, x, y); };
  ecrireLa(dit(`Défi ${r.an}`), 80, 150, 64); ecrireLa(nb(r.v), 70, 440, 330, 800, titre, v('--astre')); ecrireLa(dit(mots(r)), 80, 530, 62); if (r.choix !== 'jour') ecrireLa(dit(nomDefi(r.choix)), 80, 610, 44, 600, texte); else if (r.serie > 1) ecrireLa(dit(`${r.serie} jours de suite`), 80, 610, 44, 600, texte);
  const X = x => x / 340 * L, Y = y => 640 + y * 2.9, trace = (l, ferme) => { g.beginPath(); l.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](X(x), Y(y))); if (ferme) { g.lineTo(L, H); g.lineTo(0, H); g.closePath(); } };
  g.fillStyle = v('--m2'); trace([[0, 96], [40, 66], [66, 84], [110, 40], [144, 72], [174, 52], [222, 82], [262, 36], [298, 62], [340, 42]], true); g.fill(); g.fillStyle = v('--m4'); trace([...CRETE, [340, 40]], true); g.fill();
  g.strokeStyle = v('--astre'); g.lineWidth = 12; g.lineJoin = g.lineCap = 'round'; const { p, fait } = vers(r.v / r.but); trace(fait); g.stroke(); g.beginPath(); g.arc(X(p[0]), Y(p[1]), 24, 0, 7); g.fillStyle = v('--astre'); g.fill(); g.lineWidth = 8; g.strokeStyle = '#fff'; g.stroke();
  // L'année, un point par jour, sur le flanc de la montagne.
  const pas = 24.6; [...r.jours].forEach((x, i) => { const k = i % 37, j = Math.floor(i / 37); g.beginPath(); g.arc(92 + k * pas, 1005 + j * pas, 8, 0, 7); g.globalAlpha = x === '1' ? 1 : .25; g.fillStyle = x === '1' ? v('--astre') : '#fff'; g.fill(); }); g.globalAlpha = 1;
  ecrireLa([pseudo && `@${pseudo}`, nomApp].filter(Boolean).join('  ·  '), 80, 1306, 42, 700, texte, '#fff');
  return new Promise(ok => c.toBlob(ok, 'image/png'));
}
