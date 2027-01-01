// La météo des 7 jours à l'écran : quel jour partir, et quoi faire chaque jour si le temps se gâte.
import { aujourdhui } from './sejour.js';
import { ajouterNuit, dureeSejour, etapeDuJour, nuitsEnPlus, retirerNuit } from './calendrier.js';
import { souligner } from './carte.js';
import { ageHeures, dateDe, departs, fiabiliteJour, heure, indexDe, JOURS, jugerSejour, lirePrevisions, maintenant, VERDICTS } from './meteo.js';
import { el, km, nb, picto, svg, web } from './ui.js';
const jourSem = (iso, court = false) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('fr-FR', { weekday: court ? 'short' : 'long', day: 'numeric', ...(court ? {} : { month: 'long' }), timeZone: 'UTC' });
const OFFICIEL = { fr: [['Météo-France, montagne', 'https://meteofrance.com/meteo-montagne'], ['Vigilance Météo-France', 'https://vigilance.meteofrance.fr']], it: [['Meteo Aeronautica Militare', 'https://www.meteoam.it']], ch: [['MétéoSuisse', 'https://www.meteosuisse.admin.ch']], es: [['AEMET', 'https://www.aemet.es']] };
export const puceVerdict = (v, texte) => el('span', { class: `verdict v${v ?? 'x'}` }, el('i', { 'aria-hidden': 'true' }, v == null ? '?' : VERDICTS[v].signe), texte ?? (v == null ? 'Pas de prévision' : VERDICTS[v].nom));
// Frise de la journée : quand tu marches, quand tu es en haut, quand l'orage menace, quand il pleut.
function frise(v, p) {
  const W = 340, g = 58, X = h => g + (Math.max(4, Math.min(22, h)) - 4) / 18 * (W - g - 6), s = svg('svg', { viewBox: `0 0 ${W} 96`, class: 'frise', role: 'img', 'aria-label': `Marche de ${heure(v.depart)} à ${heure(v.arrivee)}, en hauteur de ${heure(v.haut)} à ${heure(v.finHaut)}. ${v.orages.length ? `Risque d’orage ${v.orages.map(o => `de ${heure(o.a)} à ${heure(o.b)}`).join(' et ')}` : 'Pas d’orage prévu'}.` }), r = (a, b, y, h, c) => { if (Math.min(22, b) > Math.max(4, a)) s.append(svg('rect', { x: X(a), y, width: Math.max(2, X(b) - X(a)), height: h, rx: 3, class: c })); }, t = (x, y, m, a = 'start') => { const n = svg('text', { x, y, 'text-anchor': a }); n.textContent = m; s.append(n); };
  for (const h of [6, 9, 12, 15, 18, 21]) { s.append(svg('line', { x1: X(h), x2: X(h), y1: 4, y2: 78, class: 'grille' })); t(X(h), 92, `${h} h`, 'middle'); }
  t(0, 19, 'Marche'); r(v.depart, v.arrivee, 11, 6, 'f-marche'); r(v.haut, v.finHaut, 7, 14, 'f-haut'); t(0, 44, 'Orage'); for (const o of v.orages) r(o.a, o.b, 32, 14, o.n === 2 ? 'f-orage' : 'f-risque'); t(0, 70, 'Pluie'); for (let h = 4; h < 22; h++) { const mm = p.pluie[v.jour * 24 + h + 1] || 0; if (mm >= .1) { const x = Math.min(16, 3 + mm * 3); r(h + .08, h + .92, 74 - x, x, 'f-pluie'); } }
  return s;
}
const solution = (x, versCarte, decaler) => el('li', { class: `sol s-${x.type}` }, el('strong', {}, x.titre), el('span', {}, x.texte), x.planB?.coords.length > 1 ? el('div', { class: 'rang' }, el('button', { type: 'button', class: 'second', onclick: () => versCarte(() => souligner([{ coords: x.planB.coords, couleur: '#1c2b23', texte: x.titre }])) }, 'Sur la carte')) : null, x.type === 'rester' && decaler ? el('div', { class: 'rang' }, el('button', { type: 'button', class: 'second', onclick: () => decaler(x.etape) }, x.etape ? 'Décaler la suite d’un jour' : 'Décaler le départ d’un jour')) : null);
export function etapeMeteo(t, m, v, versCarte, decaler) {
  if (v.passe) return null; const e = t.etapes[v.j], p = m.points[v.j - m.premier], dans = v.jour < JOURS;
  return el('div', { class: 'jour-meteo' }, el('div', { class: 'tete-meteo' }, el('h3', {}, `J${v.j + 1}${dans ? `, ${jourSem(dateDe(m, v.jour))}` : ''}`), puceVerdict(v.verdict)), el('p', { class: 'note' }, `${e.titre}. Prévision ${dans ? `pour ${nb(p?.z ?? e.max)} m, ${fiabiliteJour(v.jour)}` : 'pas encore disponible : au-delà de 7 jours'}.`),
    v.verdict == null ? null : el('dl', { class: 'mesures' }, [[v.verdict === 2 ? 'Si tu partais à' : 'Départ conseillé', heure(v.depart)], [v.verdict === 2 ? 'Tu arriverais à' : 'Arrivée', heure(v.arrivee)], ['Au point haut', v.t ? `${v.t[0]} à ${v.t[1]} °C` : 'inconnu'], ['Rafales', v.rafales == null ? 'inconnu' : `${Math.round(v.rafales)} km/h`], ['Pluie en marchant', `${km(v.pluie)} mm`], ['Gel à partir de', v.iso == null ? 'inconnu' : `${nb(v.iso)} m`]].map(([a, b]) => el('div', {}, el('dt', {}, a), el('dd', {}, b)))),
    v.verdict == null ? null : frise(v, p), v.motifs.length && v.verdict != null ? el('ul', { class: 'motifs' }, v.motifs.map(x => el('li', {}, `${x}.`))) : null,
    v.solutions.length ? el('div', {}, el('h4', {}, 'Tes solutions'), el('ul', { class: 'solutions' }, v.solutions.map(x => solution(x, versCarte, decaler)))) : null);
}
export const consignesOrage = () => el('details', { class: 'consignes' }, el('summary', {}, 'Si l’orage te surprend'), el('ul', {}, ['Quitte tout de suite crête, col, sommet, câbles et échelles, et descends.', 'Éloigne-toi des arbres isolés, de l’eau et du pied des parois. Pas d’abri sous un surplomb ni à l’entrée d’une grotte.', 'Pose bâtons et piolet à l’écart.', 'Si la foudre est proche, accroupis-toi pieds joints sur ton sac, à plusieurs mètres des autres.', 'Attends 30 minutes après le dernier tonnerre avant de repartir.', 'Secours en montagne en Europe : 112.'].map(x => el('li', {}, x))));
// Le bloc complet. `etat` survit aux changements d'onglet ; la dernière prévision reste enregistrée pour servir sans réseau.
export function meteoSejour({ t, c, sauver, versCarte, changerDate, redessiner, change }) {
  const boite = el('div', { class: 'bloc meteo7' }), hiver = c.saison === 'hiver', n = t.etapes.length; let choix = null, erreur = '', encours = false;
  // Séjour déjà commencé : on ne regarde que les étapes qui restent.
  const debutChoisi = m => { const i = c.date ? indexDe(m, c.date) : null; return i != null && i < JOURS && i + dureeSejour(t) > maintenant(m).jour ? i : null; };
  // Une nuit de plus : toutes les étapes suivantes glissent d'un jour, dans la fiche, le PDF et les réservations.
  const decaler = j => { if (!j) { const x = calculer(); changerDate(dateDe(x.m, x.d + 1)); return; } ajouterNuit(t, j); sauver(); redessiner(`La suite est décalée d’un jour : une nuit de plus, ${t.etapes[j].points[0].nom}`); };
  const calculer = () => { const m = t.meteo; if (!m) return null; const mien = debutChoisi(m), l = departs(t, m, { hiver }), d = choix ?? mien ?? (l.find(x => x.conseille) || l[0])?.debut; return { m, mien, l, d, jours: d == null ? [] : jugerSejour(t, m, d, { hiver }) }; };
  function montrer() {
    const x = calculer(); if (!x) { boite.replaceChildren(el('h2', {}, 'Météo des 7 jours'), encours ? el('p', { role: 'status' }, 'Lecture de la prévision…') : el('p', { class: 'alerte' }, `Météo indisponible. ${erreur}`), encours ? '' : el('div', { class: 'rang' }, el('button', { type: 'button', class: 'second', onclick: () => charger(true) }, 'Réessayer'))); return; }
    const { m, mien, l, d, jours } = x, age = ageHeures(m), vieux = age > 12, vus = jours.filter(v => v.verdict != null), pire = vus.length ? Math.max(...vus.map(v => v.verdict)) : null, commence = mien != null && mien < maintenant(m).jour;
    const quand = new Date(m.lu).toLocaleString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' });
    boite.replaceChildren(...[el('h2', {}, 'Météo des 7 jours'),
      vieux ? el('p', { class: 'alerte' }, `Cette prévision date du ${quand}. Elle a pu changer : relis-la dès que tu as du réseau, ou demande au refuge.`) : el('p', { class: 'note' }, `Lue ${quand}, au point haut de chaque étape.`),
      erreur && !vieux ? el('p', { class: 'note' }, `Mise à jour impossible : ${erreur}`) : null,
      commence ? el('p', {}, `Séjour en cours : jour ${maintenant(m).jour - mien + 1} sur ${dureeSejour(t)}.`) : l.length ? el('div', { class: 'choix-depart' }, el('h3', {}, 'Quel jour partir'), el('div', { class: 'departs', role: 'group', 'aria-label': 'Jour de départ' }, l.map(q => el('button', { type: 'button', 'aria-pressed': String(q.debut === d), onclick: () => { choix = q.debut; montrer(); } }, el('span', {}, jourSem(q.date, true)), puceVerdict(q.pire), el('small', {}, q.conseille && q.complet ? 'Le plus sûr' : q.complet ? '\u00a0' : `${q.conseille ? 'À confirmer : ' : ''}${q.vus} jour${q.vus > 1 ? 's' : ''} sur ${n}`)))), d !== mien ? el('div', { class: 'rang' }, el('button', { type: 'button', class: 'principal', onclick: () => changerDate(dateDe(m, d)) }, `Partir ${jourSem(dateDe(m, d))}`)) : null) : null,
      hiver ? el('p', { class: 'alerte' }, 'En hiver, un beau ciel ne suffit pas : c’est le bulletin d’avalanche du jour qui décide.') : null,
      pire === 2 ? el('p', { class: 'alerte' }, `${vus.filter(v => v.verdict === 2).map(v => `J${v.j + 1}`).join(', ')} : à ne pas faire comme prévu. Regarde les solutions.`) : null,
      ...jours.flatMap(v => [nuitsEnPlus(t, v.j) ? nuitPlus(t, v.j, () => { retirerNuit(t, v.j); sauver(); redessiner('Nuit en plus retirée'); }) : null, etapeMeteo(t, m, v, versCarte, decaler)]), consignesOrage(),
      el('ul', { class: 'liens' }, [...(OFFICIEL[t.pays] || []), ['Alertes officielles en Europe', 'https://www.meteoalarm.org']].map(([a, b]) => el('li', {}, web(b, a)))),
      el('p', { class: 'note' }, 'Prévision Open-Meteo, calculée par modèle. En montagne, un orage peut naître en moins d’une heure sans être prévu : regarde le ciel, écoute le gardien, et renonce au moindre doute.'),
      el('div', { class: 'rang' }, el('button', { type: 'button', class: 'second', disabled: encours, onclick: () => charger(true) }, encours ? 'Lecture…' : 'Relire la prévision'))].filter(Boolean));
  }
  async function charger(force = false) {
    if (encours) return; if (!force && t.meteo && ageHeures(t.meteo) < 1) { montrer(); change?.(); return; } encours = true; montrer();
    try { const j = c.date ? Math.round((Date.parse(aujourdhui()) - Date.parse(c.date)) / 864e5) : 0, premier = j > 0 ? Math.max(0, etapeDuJour(t, j)) : 0; t.meteo = await lirePrevisions(t.etapes, premier); erreur = ''; sauver(); } catch (e) { erreur = e.message; }
    encours = false; montrer(); change?.();
  }
  // Pour la fiche de chaque journée : seulement si les dates choisies tombent dans la prévision, et si elle est fraîche.
  const pourJour = i => { const x = calculer(); if (!x || x.mien == null || ageHeures(x.m) > 24) return null; const v = jugerSejour(t, x.m, x.mien, { hiver })[i]; return v?.verdict == null ? null : { v, m: x.m }; };
  return { boite, charger, pourJour };
}
// Rappel d'une nuit ajoutée, avec de quoi revenir en arrière.
export const nuitPlus = (t, j, retirer) => el('div', { class: 'nuit-plus' }, el('span', {}, `${nuitsEnPlus(t, j) > 1 ? `${nuitsEnPlus(t, j)} nuits` : 'Une nuit'} de plus avant J${j + 1} : ${t.etapes[j].points[0].nom}. Appelle le refuge pour confirmer.`), el('button', { type: 'button', class: 'second', onclick: retirer }, 'Retirer'));
export function bandeau(x, ouvrir) {
  if (!x) return null; const { v, m } = x, s = v.solutions[0];
  return el('div', { class: 'bandeau-meteo' }, picto('orage', 22), el('div', {}, puceVerdict(v.verdict), el('span', {}, `${jourSem(dateDe(m, v.jour)).replace(/^./, x => x.toUpperCase())}${v.motifs[0] ? ` : ${v.motifs[0].charAt(0).toLowerCase()}${v.motifs[0].slice(1)}` : ''}. ${s ? `${s.titre}.` : `Départ vers ${heure(v.depart)}.`}`), el('button', { type: 'button', class: 'second', onclick: ouvrir }, 'Voir les solutions et l’horaire')));
}
