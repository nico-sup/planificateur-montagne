// L'écran « Je trace » : toucher la carte pose un point, l'app relie les points dans leur ordre (src/traceur.js). Le tracé en cours est gardé sur l'appareil.
import L from 'leaflet';
import { ALLURES, allureSortie, CLE, criteresSortie, saufHiver } from './classiques-vue.js';
import { carte, pastille, plein } from './carte.js';
import { couleur } from './export.js';
import { profil } from './fiche-vue.js';
import { cumul, distance, heures } from './geo.js';
import { gpsPossible } from './natif.js';
import { decoder } from './groupe.js';
import { avecRelief } from './libre.js';
import { memeChemin } from './parcours.js';
import { nettoyer } from './planner.js';
import { altitudesIGN, nommerDepart, relier } from './services.js';
import { allerRetour, chiffrer, coller, deduire, deplacer, echanger, ferme, lirePoints, LOIN, Memoire, MODES, POINTS_MAX, reperesDe, retirer, role, rouvrir, segmentsDe, sortie } from './traceur.js';
import { $, dire, ecrire, el, km, lireStock, nb, picto } from './ui.js';
const BROUILLON = 'pm-trace', CLE_MODE = 'pm-trace-mode', PRES = 16, ll = c => [c[1], c[0]];
const vide = () => ({ points: [], mode: MODES[lireStock(localStorage, CLE_MODE)] ? lireStock(localStorage, CLE_MODE) : 'route', nom: '', id: null, fini: false });
// `finir(sortie, traceur, id)` ouvre la fiche. `chercher(champ, liste, choisi)` branche la recherche de lieux. `ici()` donne la position. `voir()` affiche l'écran.
export function ecranTrace({ finir, chercher, ici, voir, retour }) {
  let v = vide(), avant = [], panne = null, tourne = false, depart = null, cherche = null; const memoire = new Memoire(), calque = L.layerGroup(), reperes = L.layerGroup(), visible = () => document.body.dataset.vue === 'tracer';
  try { const g = JSON.parse(lireStock(localStorage, BROUILLON)); if (g) v = { ...v, points: lirePoints(g.points), mode: MODES[g.mode] ? g.mode : v.mode, nom: String(g.nom || '').slice(0, 80), id: g.id || null, fini: !!g.fini, exact: g.exact || null, souple: !!g.souple, manque: g.manque || null }; } catch { /* brouillon illisible */ }
  const garder = () => ecrire(localStorage, BROUILLON, v.points.length ? JSON.stringify(v) : null), criteres = (a = allureSortie()) => nettoyer({ ...criteresSortie({ nom: depart?.nom || 'Départ', coord: v.points[0]?.coord || [0, 0], pays: depart?.pays }, a, 1), forme: 'libre', kmMax: 100, ...(a === 'trail' && v.mode === 'route' ? { rythme: 9.5 } : {}) }); // on court plus vite sur une route que sur un sentier
  const suite = () => memoire.suite(v.points, v.mode), complet = s => v.points.length > 1 && s.every(Boolean) && s.some(x => x.coords.length > 1);

  // ---- Changer les points ----
  function poser(points, dit) {
    if (points.length > POINTS_MAX) return dire(`${POINTS_MAX} points au plus. Retires-en un, ou espace-les davantage`); if (points.some((p, i) => i && distance(p.coord, points[i - 1].coord) > LOIN * 1000)) return dire(`Ce point est à plus de ${LOIN} km du précédent. Pose un point entre les deux`);
    avant.push(v.points); if (avant.length > 60) avant.shift(); v = { ...v, points, fini: false }; panne = null; carte.closePopup(); garder(); dessiner(); calculer(); if (dit) dire(dit, 'Annuler', annuler);
  }
  function annuler() { if (!avant.length) return; v = { ...v, points: avant.pop(), fini: false }; panne = null; carte.closePopup(); garder(); dessiner(); calculer(); }
  const ajouter = p => poser([...v.points, p]), revenir = () => poser([...v.points, v.points[0]]);
  const faireRetour = () => { const l = allerRetour(v.points); if (l) poser(l); else dire(`Trop de points pour ajouter le retour : ${POINTS_MAX} au plus`); };
  function neuf() { avant = []; v = vide(); depart = null; panne = null; garder(); }

  // Un tracé repris de la carte se suit tel quel. Si le serveur propose le même chemin, on garde le sien, qui connaît le sol et la difficulté. Sinon le tracé d'origine, au sol « non renseigné ».
  let lent = false;
  async function fidele(a, b, mode, l) {
    const x = lent ? null : await Promise.race([relier(a.coord, b.coord, mode).catch(() => null), new Promise(ok => setTimeout(ok, 8000, null))]); if (x && memeChemin(x.coords, l, v.souple)) return x; lent ||= !x; // serveur muet ou débordé : on n'attend pas à chaque morceau
    const d = []; l.forEach((q, i) => { const p = l[i - 1], n = p ? Math.max(1, Math.ceil(distance(p, q) / 50)) : 1; for (let k = 1; k <= n; k++) d.push(p ? [0, 1].map(j => p[j] + (q[j] - p[j]) * k / n) : q); });
    const coords = await altitudesIGN(d).catch(() => null) || (await avecRelief({ pts: d.map(p => [...p, null, 0, 0]) }))?.pts.map(p => p.slice(0, 3)); if (!coords) throw new Error('Pas de réseau pour lire le relief de ce tracé.'); return { coords, segments: [{ m: Math.round(cumul(coords).at(-1)) || 1, tags: {} }] };
  }

  // ---- Relier : seulement les morceaux qui manquent, un à la fois ----
  async function calculer() {
    if (tourne) return; tourne = true;
    try {
      while (!panne) {
        const { points, mode } = v, s = memoire.suite(points, mode), i = s.findIndex(x => !x); if (i < 0) break; const a = points[i], b = points[i + 1], exact = v.exact?.[`${a.coord}|${b.coord}`], x = exact ? null : deduire(points, s, i);
        if (x) { memoire.garder(a, b, mode, x); continue; } dessiner();
        try { memoire.garder(a, b, mode, exact ? await fidele(a, b, mode, decoder(exact)) : await relier(a.coord, b.coord, mode)); } catch (e) { const l = v.points, k = l.findIndex((p, j) => j && l[j - 1].coord === a.coord && p.coord === b.coord); if (k > 0 && v.mode === mode) panne = { i: k - 1, texte: /réseau|network|fetch/i.test(`${e.service || ''} ${e.message}`) ? 'Pas de réseau pour relier ces points.' : e.message }; }
      }
    } finally { tourne = false; dessiner(); }
    nommerLeDepart();
  }
  // Le nom du village du départ. Sans réponse, la sortie s'appelle autrement, rien n'est bloqué.
  async function nommerLeDepart() {
    const p = v.points[0], c = String(p?.coord); if (!p || depart?.c === c || v.points.length < 2) return; depart = { c, nom: p.nom || null, pays: null }; const d = await nommerDepart(p.coord).catch(() => null); if (d && depart.c === c) { depart = { c, nom: p.nom || d.nom, pays: d.pays }; if (visible()) majNom(); }
  }

  // ---- La carte ----
  // Toucher la trace déjà faite pose le point dessus : le retour reprend alors exactement la même route.
  function accrocher(latlng) {
    const p = carte.latLngToContainerPoint(latlng); let mieux = null;
    for (const x of suite()) if (x) for (let i = 1, a = x.coords.length && carte.latLngToContainerPoint(ll(x.coords[0])); i < x.coords.length; i++) { const b = carte.latLngToContainerPoint(ll(x.coords[i])), q = L.LineUtil.closestPointOnSegment(p, a, b), d = q.distanceTo(p); if (d < PRES && (!mieux || d < mieux.d)) mieux = { d, q }; a = b; }
    const c = mieux ? carte.containerPointToLatLng(mieux.q) : latlng.wrap(); return [+c.lng.toFixed(5), +c.lat.toFixed(5)];
  }
  carte.on('click', ev => {
    if (!visible() || surRepere()) return; if (carte._popup?.isOpen()) return;
    if (carte.getZoom() < 11) { carte.setView(ev.latlng, 13); return dire('Carte rapprochée. Touche maintenant ton départ, bien sur la route ou le chemin'); } ajouter({ coord: accrocher(ev.latlng) });
  });
  let dernier = 0; const surRepere = () => Date.now() - dernier < 350; // un glissement ou un appui sur un repère n'ajoute pas de point en plus
  function menu(r) {
    const p = r.p, i = r.i, n = v.points.length; return el('div', { class: 'bulle-carte' }, el('strong', {}, p.nom || role(v.points, i)), el('button', { type: 'button', class: 'second', onclick: () => poser([...v.points, p]) }, i === 0 && n > 1 ? 'Revenir ici' : 'Repasser ici'), el('button', { type: 'button', class: 'second', onclick: () => poser(retirer(v.points, i)) }, 'Retirer'));
  }
  function dessinerCarte(s) {
    calque.clearLayers(); reperes.clearLayers(); if (!visible()) return; calque.addTo(carte); reperes.addTo(carte); const c = couleur(0);
    s.forEach((x, i) => { if (!x) L.polyline([ll(v.points[i].coord), ll(v.points[i + 1].coord)], { color: panne?.i === i ? '#c62222' : '#16211b', weight: 3, dashArray: '4 9', interactive: false }).addTo(calque); }); const faits = s.filter(x => x?.coords.length > 1).map(x => x.coords.map(ll));
    for (const p of faits) L.polyline(p, { color: '#fff', weight: 9, opacity: .95, interactive: false }).addTo(calque); for (const p of faits) L.polyline(p, { color: c, weight: 5, interactive: false }).addTo(calque);
    for (const r of reperesDe(v.points)) {
      const m = L.marker(ll(r.p.coord), { icon: pastille(`${r.fin ? 'bout' : 'passage'}${r.signe.length > 2 ? ' long' : ''}`, r.signe, 34), title: `${r.p.nom || role(v.points, r.i)}. Fais glisser pour déplacer`, draggable: true, autoPan: true, zIndexOffset: r.fin ? 700 : 600 }).addTo(reperes);
      m.on('dragstart', () => carte.closePopup()); m.on('dragend', () => { dernier = Date.now(); const q = m.getLatLng().wrap(); poser(deplacer(v.points, r.i, [q.lng, q.lat])); });
      m.on('click', () => { dernier = Date.now(); if (r.i === 0 && v.points.length > 1 && !ferme(v.points) && v.points.at(-1) !== r.p) return revenir(); L.popup({ offset: [0, -12] }).setLatLng(m.getLatLng()).setContent(menu(r)).openOn(carte); });
    }
  }
  function cadrer() { const c = suite().filter(Boolean).flatMap(x => x.coords.map(ll)), l = c.length > 1 ? c : v.points.map(p => ll(p.coord)); if (l.length > 1) carte.fitBounds(l, { padding: [44, 44], maxZoom: 16, animate: false }); else if (l.length) carte.setView(l[0], Math.max(14, carte.getZoom()), { animate: false }); }

  // ---- Le panneau ----
  const bouton = (p, texte, faire, attrs = {}) => el('button', { type: 'button', onclick: faire, ...attrs }, picto(p, 20), el('span', {}, texte)), bAnnuler = bouton('vider', 'Annuler', annuler, { class: 'second', id: 'annuler-point' }), bRetour = bouton('aller-retour', 'Aller-retour', faireRetour, { class: 'second', id: 'aller-retour' }), resume = el('p', { class: 'resume-trace', role: 'status' }), outils = el('div', { class: 'rang' }, bAnnuler, bRetour);
  $('barre-trace').after(el('button', { type: 'button', class: 'principal valider', id: 'fin-carte-trace', onclick: () => plein(false) }, 'Terminé')); $('barre-trace').append(resume, outils);
  const guide = el('p', { class: 'note', id: 'guide-trace' }), souci = el('div', { class: 'avis', id: 'panne-trace', hidden: true }), chiffres = el('dl', { class: 'chiffres', id: 'chiffres-trace' }), dessin = el('div', {}), incomplet = el('p', { class: 'avis', id: 'manque-trace', hidden: true }), neige = el('p', { class: 'avis', hidden: true }, 'En cette saison, il peut y avoir de la neige ou du verglas là-haut, et des routes fermées. Vérifie avant de partir.'), liste = el('ol', { class: 'passages-choisis points-trace', 'aria-label': 'Tes points, dans l’ordre' });
  const choix = (nom, l, lire, faire) => { const g = el('div', { class: 'segments boutons', role: 'group', 'aria-label': nom }, l.map(([k, t]) => el('button', { type: 'button', 'data-k': k, onclick: () => { faire(k); maj(); } }, t))), maj = () => { for (const b of g.children) b.setAttribute('aria-pressed', String(b.dataset.k === lire())); }; maj(); g.maj = maj; return g; };
  const allure = choix('Course ou marche', [['trail', 'Course à pied'], ['rando', 'Rando']], allureSortie, a => { ecrire(localStorage, CLE, a); dessiner(); }), mode = choix('Par où passer', Object.entries(MODES), () => v.mode, k => { if (k === v.mode) return; v = { ...v, mode: k }; panne = null; ecrire(localStorage, CLE_MODE, k); garder(); dessiner(); calculer(); });
  const champ = el('input', { id: 'lieu-trace', autocomplete: 'off', autocapitalize: 'words', spellcheck: 'false', enterkeyhint: 'search', role: 'combobox', 'aria-expanded': 'false', 'aria-controls': 'suggestions-trace', 'aria-autocomplete': 'list' }), propos = el('ul', { id: 'suggestions-trace', class: 'suggestions', role: 'listbox', 'aria-label': 'Lieux proposés', hidden: true }), etiquette = el('label', { for: 'lieu-trace' });
  const nom = el('input', { id: 'nom-trace', maxlength: 60, autocomplete: 'off', enterkeyhint: 'done', oninput: () => { v.nom = nom.value; garder(); } }), autour = bouton('position', 'Partir d’où je suis', () => ici(c => { carte.setView(ll(c), 15, { animate: false }); poser([{ coord: c.map(x => +x.toFixed(5)) }, ...v.points]); }), { class: 'second', id: 'trace-ici' });
  const vider = bouton('corbeille', 'Effacer', () => { const n = v.nom; poser([], 'Tracé effacé'); v.nom = n; }, { class: 'vider', id: 'effacer-trace' }), voirB = el('button', { type: 'button', class: 'principal', id: 'finir-trace', onclick: terminer }, 'Voir la sortie'), champNom = el('div', { class: 'champ' }, el('label', { for: 'nom-trace' }, 'Nom ', el('small', {}, 'facultatif')), nom);
  $('vue-tracer').append(el('header', { class: 'titre' }, el('h1', {}, 'Je trace'), guide), incomplet, souci, chiffres, dessin, neige, el('div', { class: 'champ' }, el('span', { class: 'cache' }, 'Allure'), allure), el('div', { class: 'champ' }, mode), liste, el('div', { class: 'champ' }, etiquette, el('div', { class: 'recherche' }, champ, propos)), autour, champNom, el('p', { class: 'note' }, 'Tracé sur les chemins d’OpenStreetMap, par BRouter. L’app garde ton ordre, même si tu repasses au même endroit. Regarde les panneaux sur place : une route ou un chemin peut être fermé.'), el('div', { class: 'action' }, vider, voirB));
  chercher(champ, propos, p => { champ.value = ''; champ.blur(); const premier = !v.points.length; ajouter({ coord: p.coord.map(x => +x.toFixed(5)), nom: p.nom }); if (premier) carte.setView(ll(p.coord), 14, { animate: false }); else cadrer(); });
  const majNom = () => { const s = suite(); try { nom.placeholder = complet(s) ? sortie(v.points, s, criteres(), { depart: depart?.nom }).nom : 'Donné par l’app'; } catch { nom.placeholder = 'Donné par l’app'; } };
  function dessiner() {
    const s = suite(), n = v.points.length, x = chiffrer(s, criteres()), fini = complet(s), boucle = ferme(v.points); if (visible()) dessinerCarte(s); else { calque.remove(); reperes.remove(); return; }
    guide.textContent = !n ? 'Touche la carte à l’endroit du départ.' : n === 1 ? 'Touche maintenant le premier endroit où tu veux passer.' : boucle ? 'Tu reviens au départ. Touche « Voir la sortie », ou continue.' : 'Continue, ou touche le départ pour y revenir. « Aller-retour » ajoute le retour par le même chemin.';
    incomplet.hidden = !v.manque || !n; if (v.manque) incomplet.textContent = `Tracé incomplet : ${km(v.manque[0])} km repris sur ${km(v.manque[1])} km. Le reste n’est pas relié sur OpenStreetMap. Ajoute des points, ou suis les panneaux sur place.`;
    const cours = n > 1 && !fini && !panne; resume.hidden = n < 2; resume.textContent = `${x ? `${km(x.km)} km, ${nb(x.dplus)} m de montée` : ''}${cours ? `${x ? '… ' : ''}Calcul du chemin…` : ''}`; $('vue-tracer').classList.toggle('sans-point', !n); outils.hidden = !n && !avant.length; bAnnuler.disabled = !avant.length; bRetour.disabled = n < 2 || boucle;
    $('aide-trace')?.remove(); if (!n) $('barre-trace').append(el('p', { id: 'aide-trace' }, 'Touche la carte pour poser le départ'));
    souci.hidden = !panne; if (panne) souci.replaceChildren(el('strong', {}, `Entre ${nomPoint(panne.i)} et ${nomPoint(panne.i + 1)}`), el('p', {}, `${panne.texte} Tes points sont gardés.`), el('button', { type: 'button', class: 'second', onclick: () => { panne = null; dessiner(); calculer(); } }, 'Réessayer'));
    chiffres.hidden = !x; dessin.replaceChildren(); neige.hidden = !x || saufHiver(new Date()) || x.max < 900;
    if (x) { chiffres.replaceChildren(...[['Distance', `${km(x.km)} km`], ['Montée', `${nb(x.dplus)} m`], [allureSortie() === 'trail' ? 'Course' : 'Marche', heures(x.heures)]].map(([a, b]) => el('div', {}, el('dt', {}, a), el('dd', {}, b)))); if (fini) dessin.append(profil({ bilan: { km: x.km, min: x.min, max: x.max }, etapes: [{ coords: x.coords }] }, false)); }
    for (const g of [allure, mode]) g.maj(); etiquette.textContent = n ? 'Ajouter un lieu par son nom' : 'Ou partir d’un lieu, par son nom'; champ.placeholder = n ? 'Un col, un lac, un village' : 'L’Alpe d’Huez, un parking, un col'; autour.hidden = !!n || !gpsPossible(); champNom.hidden = !fini; if (document.activeElement !== nom) nom.value = v.nom; majNom(); voirB.disabled = !fini;
    liste.hidden = !n; liste.replaceChildren(...v.points.map((p, i) => { const t = nomPoint(i), b = (q, a, f, off) => el('button', { type: 'button', class: 'rond', 'aria-label': a, disabled: off, onclick: f }, q); return el('li', {}, el('b', {}, i === 0 ? 'D' : i === n - 1 ? 'A' : String(i)), el('span', {}, p.nom || role(v.points, i)), b(fleche(false), `Monter ${t}`, () => poser(echanger(v.points, i, i - 1)), !i), b(fleche(true), `Descendre ${t}`, () => poser(echanger(v.points, i, i + 1)), i === n - 1), b(picto('fermer', 18), `Retirer ${t}`, () => poser(retirer(v.points, i)))); }));
  }
  const fleche = bas => { const p = picto('retour', 18); p.style.rotate = bas ? '-90deg' : '90deg'; return p; }, nomPoint = i => { const p = v.points[i]; return p?.nom || role(v.points, i).toLowerCase().replace(/^(départ|arrivée)$/, x => (x === 'départ' ? 'le départ' : 'l’arrivée')).replace(/^passage/, 'le passage'); };
  async function terminer() {
    const s = suite(); if (!complet(s)) return; voirB.disabled = true; voirB.textContent = 'Un instant…'; const points = v.points;
    try {
      const x = coller(s.filter(m => m.coords.length)), z = await altitudesIGN(x.coords).catch(() => null); if (!visible() || v.points !== points) return; const a = allureSortie(), c = criteres(a);
      const p = sortie(points, s, c, { nom: v.nom, depart: depart?.nom, pays: depart?.pays, altitudes: z }), id = await finir(p, { points, mode: v.mode, nom: v.nom, segments: segmentsDe(s) }, c, v.id, depart); v = { ...v, id, fini: true }; avant = []; garder(); $('toast').hidden = true;
    } catch (e) { dire(`La sortie n’a pas pu s’ouvrir : ${e.message}`); } finally { voirB.textContent = 'Voir la sortie'; dessiner(); }
  }
  return {
    // Deux points posés vite ne doivent pas zoomer. Une sortie finie laisse la place à une nouvelle ; un tracé en route se retrouve.
    entrer(neuve = true, centre = null) { carte.doubleClickZoom.disable(); if (neuve && v.fini) neuf(); if (!v.points.length && centre) carte.setView(ll(centre), 14, { animate: false }); carte.invalidateSize(); dessiner(); if (v.points.length) cadrer(); calculer(); },
    // Un itinéraire de la carte à refaire : ses points deviennent un nouveau tracé, à ajuster.
    charger({ points, exact, souple = false, manque = null }, nom) { lent = false; const l = v.fini ? [] : v.points; neuf(); if (l.length) { avant = [l]; dire('Ton tracé en cours est remplacé', 'Annuler', annuler); } v = { ...vide(), points: lirePoints(points), exact, souple, manque, mode: 'chemin', nom: String(nom || '').slice(0, 80) }; garder(); voir(); },
    modifier(s) { avant = []; panne = null; v = { ...vide(), points: lirePoints(s.traceur.points), mode: s.traceur.mode, nom: s.traceur.nom || '', id: s.id, fini: true }; depart = { c: String(v.points[0]?.coord), nom: s.nom, pays: s.pays }; try { rouvrir(s, memoire); } catch { /* recalculé */ } garder(); voir(); }, enRoute: () => !v.fini && v.points.length > 0, quitter: () => { carte.doubleClickZoom.enable(); calque.remove(); reperes.remove(); },
  };
}
