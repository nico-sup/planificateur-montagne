// L'onglet « Carte » : les itinéraires partagés par leurs auteurs, et les circuits connus d'OpenStreetMap et, autour de soi, de petites boucles tracées par l'app. Les séjours créés par l'app n'y entrent jamais d'eux-mêmes.
import L from 'leaflet';
import { avecCompte, choixEtoiles, etoiles } from './avis-vue.js';
import { carte, montrerMoi, pastille, plein } from './carte.js';
import { formulaire, monProfil, ouvrirCompte, quiSuisJe } from './compte-vue.js';
import { cumul, distance } from './geo.js';
import { avecRelief } from './libre.js';
import { pseudoGarde } from './mien.js';
import { gpsPossible, suivreGps } from './natif.js';
import { dispo, enClair, serveur } from './nuage.js';
import { enBoucle, casesVues, effort, enchainer, garderPour, GENRES, jalons, morceau, MOTIFS, nomCircuit, TAGS } from './parcours.js';
import { ACTIVITES } from './sac.js';
import { bouclesPres, circuitsPres } from './services.js';
import { $, dire, ecrire, el, km, lireStock, nb, picto } from './ui.js';
const MASQUES = 'pm-parcours-masques', OU = 'pm-carte-ou', PRES = 11.5, RAYON = 'pm-carte-rayon', RAYONS = [10, 20, 30, 50], rayonVoulu = () => { const k = +lireStock(localStorage, RAYON); return RAYONS.includes(k) ? k : 30; }, FRAIS = 3e5, ll = ([x, y]) => [y, x], masques = () => { try { return JSON.parse(lireStock(localStorage, MASQUES)) || []; } catch { return []; } };
// L'effort se calcule avec la distance et la montée : sur un câble ou sur la neige, « Facile » tromperait.
const DANGERS = { ferrata: 'L’app ne connaît pas la difficulté de cette via ferrata. Vérifie sa cotation avant de partir.', skirando: 'L’app ne connaît ni la difficulté ni l’état de la neige. Lis le bulletin d’avalanche avant de partir.', raquettes: 'L’app ne connaît ni la difficulté ni l’état de la neige. Lis le bulletin d’avalanche avant de partir.' };
// `depart()` : où ouvrir la carte la première fois. `refaire(points, nom)` ouvre l'écran de tracé.
export function ecranParcours({ chercher, depart, refaire, abonner = () => null, profil = null }) {
  const calque = L.layerGroup(), toile = L.canvas({ tolerance: 9, padding: .2 }), vus = new Map(), circuits = new Map(), filtre = { sorte: '', activite: '', tag: '' }, visible = () => document.body.dataset.vue === 'carte'; let choisi = null, avant = null, attente = 0, autour = null, zone = null, soucis = new Map(), boucles = { l: [], cours: false }, ferme = false, montres = 20; // `ferme` : la session n'est pas ouverte, on propose le compte au lieu d'une panne
  const champ = el('input', { id: 'lieu-carte', autocomplete: 'off', autocapitalize: 'words', spellcheck: 'false', enterkeyhint: 'search', placeholder: 'Un village, un sommet, un lac', 'aria-label': 'Aller à un lieu', role: 'combobox', 'aria-expanded': 'false', 'aria-controls': 'suggestions-lieu-carte', 'aria-autocomplete': 'list' }), sugg = el('ul', { id: 'suggestions-lieu-carte', class: 'suggestions', role: 'listbox', 'aria-label': 'Lieux proposés', hidden: true });
  const choix = (nom, l) => l.map(([k, t]) => el('label', {}, el('input', { type: 'radio', name: `carte-${nom}`, value: k, checked: !k, onchange: () => { filtre[nom] = k; montres = 20; compteFiltres(); dessiner(); } }), el('span', {}, t)));
  const actifs = el('b', { class: 'nombre-filtres', hidden: true }), compteFiltres = () => { const n = !!filtre.activite + !!filtre.tag; actifs.hidden = !n; actifs.textContent = n; };
  const fiche = el('div', { id: 'parcours-choisi', 'aria-live': 'polite' }), etat = el('p', { class: 'note', role: 'status' }), liste = el('ul', { class: 'parcours' }), sansCompte = el('div', { class: 'note', id: 'carte-compte', hidden: true }, el('p', {}, 'Avec un compte, tu vois aussi les itinéraires partagés par les autres.'), el('button', { type: 'button', class: 'second', onclick: () => ouvrirCompte(() => charger()) }, 'Ouvrir mon compte')), panne = el('div', { class: 'alerte', id: 'panne-carte', role: 'alert', hidden: true }), suite = el('button', { type: 'button', class: 'second', id: 'suite-carte', hidden: true, onclick: () => { montres += 40; if (!zone?.reste) return dessiner(); zone.page++; chercherConnus(); } }, 'Afficher les suivants');
  const rayon = el('fieldset', { id: 'rayon-carte', hidden: true }, el('legend', {}, 'Rayon autour de toi'), el('div', { class: 'segments' }, RAYONS.map(k => el('label', {}, el('input', { type: 'radio', name: 'carte-rayon', value: k, checked: k === rayonVoulu(), onchange: () => { ecrire(localStorage, RAYON, k); if (autour) lancerAutour(autour.p); } }), el('span', {}, `${k} km`)))));
  const maj = el('p', { class: 'note', id: 'maj-circuits', hidden: true });
  // Les points de couleur des choix servent de légende à la carte.
  $('vue-carte').append(fiche, el('h1', { class: 'hors-vue' }, 'Itinéraires'), el('div', { class: 'recherche' }, champ, sugg), panne, etat, sansCompte, rayon, el('div', { class: 'segments sortes', role: 'group', 'aria-label': 'Afficher' }, choix('sorte', [['', 'Tout'], ['partages', 'Utilisateurs'], ['connus', 'Connus'], ['boucles', 'Boucles']])),
    el('details', { class: 'plus', id: 'filtres-carte' }, el('summary', {}, el('span', {}, 'Filtrer'), actifs), el('fieldset', {}, el('legend', {}, 'Activité'), el('div', { class: 'puces choix' }, choix('activite', [['', 'Toutes'], ...Object.entries(ACTIVITES).map(([k, a]) => [k, a.nom])]))), el('fieldset', {}, el('legend', {}, 'Tag'), el('div', { class: 'puces choix' }, choix('tag', [['', 'Tous'], ...TAGS])))),
    liste, suite, maj, el('p', { class: 'note' }, 'Tes séjours restent privés, sauf ceux que tu partages.'));
  chercher(champ, sugg, x => { champ.value = ''; champ.blur(); finAutour(); carte.setView(ll(x.coord), 13, { animate: false }); });
  // Le début du tracé. Pour un partagé, c'est le premier point après la coupe : jamais le vrai départ.
  const suiteDe = x => (x.suite ||= x.voies ? enchainer(x.lignes) : x.lignes[0]);
  // Une boucle part toujours de moi : son point est posé à son bout le plus loin, pour les distinguer.
  const debut = x => ll(x.loin || x.depart || suiteDe(x)[0]), loin = x => x.loin ? 0 : distance(autour.p, [debut(x)[1], debut(x)[0]]) / 1000, touche = x => (autour ? loin(x) <= autour.km : carte.getBounds().contains(debut(x)));
  // Un circuit connu n'a ni tag ni auteur : choisir un tag ne montre que les partagés.
  const partages = () => (filtre.sorte && filtre.sorte !== 'partages' ? [] : garderPour([...new Map([...vus.values()].flatMap(v => v.l).map(x => [x.id, x])).values()], filtre).filter(x => !masques().includes(x.id) && touche(x)).sort((a, b) => b.moyenne - a.moyenne || b.nb - a.nb));
  // Moins d'un kilomètre : une simple liaison entre deux sentiers, pas une sortie.
  const connus = () => ((filtre.sorte && filtre.sorte !== 'connus') || filtre.tag || (!autour && carte.getZoom() < 8) ? [] : [...new Map([...circuits.values()].flat().map(c => [c.id, c])).values()].filter(c => (c.genre ? ['', c.genre].includes(filtre.activite) : ['', 'rando', 'trail', 'balade'].includes(filtre.activite) && (filtre.activite !== 'trail' || c.course)) && (c.genre === 'ferrata' || kmDe(c) >= 1) && touche(c)));
  const tracees = () => (autour && ['', 'boucles'].includes(filtre.sorte) && !filtre.tag && ['', 'rando', 'trail', 'balade'].includes(filtre.activite) ? boucles.l : []);
  const kmDe = c => c.km || c.lignes.reduce((s, l) => s + cumul(l).at(-1), 0) / 1000;
  const nommer = (x, sorte) => (sorte === 'connus' ? nomCircuit(x) : sorte === 'boucles' ? { nom: x.par ? `Boucle : ${x.par}` : `Boucle ${x.cote}`, propre: false } : { nom: x.nom, propre: true }), titre = (b, x, sorte) => { const n = nommer(x, sorte); return el(b, n.propre ? { translate: 'no' } : {}, n.nom); };
  const resume = (x, sorte) => (sorte === 'connus' ? (x.grand ? `Grand tracé, ${km(kmDe(x))} km en tout` : x.genre ? `${GENRES[x.genre]}, ${km(kmDe(x))} km` : enBoucle(x) ? `Boucle connue, ${km(kmDe(x))} km` : `Circuit connu, ${km(kmDe(x))} km`) : sorte === 'boucles' ? `Tracée par l’app, ${km(x.km)} km, ${nb(x.dplus)} m de montée` : `${ACTIVITES[x.activite].nom}, ${km(x.km)} km, ${nb(x.dplus)} m de montée`);
  const ligne = ({ x, sorte }) => el('li', { class: sorte }, el('button', { type: 'button', class: 'ouvrir', 'data-parcours': x.id, onclick: () => choisir(x, sorte) }, el('span', {}, titre('strong', x, sorte), el('small', {}, resume(x, sorte)), autour ? el('small', { class: 'loin' }, sorte === 'boucles' ? 'Part de ta position' : x.grand ? `Passe à ${km(Math.max(.1, loin(x)))} km de toi` : `À ${km(Math.max(.1, loin(x)))} km de toi`) : null, sorte !== 'partages' ? null : el('small', { class: 'auteur' }, etoiles(x.moyenne, x.nb), el('span', { translate: 'no' }, `@${x.pseudo}`))), picto('retour', 20)));
  // Un point = une trace. Ceux qui se toucheraient à l'écran s'écartent un peu ; en approchant, chacun revient à son départ.
  const DESSIN = { partages: ['personne', '#ffd95e', '#16211b'], connus: ['trace', '#6b3fa0', '#fff'], boucles: ['boucle', '#c2410c', '#fff'] }, ECART = 32;
  function repere({ x, sorte }, pris, ouvert = false) {
    const ou = debut(x), xy = carte.latLngToContainerPoint(ou), libre = p => pris.every(q => q.distanceTo(p) >= ECART - 1); let p = xy; for (let k = 0; k < 18 && !libre(p); k++) { const r = k < 6 ? 1 : 2, a = (k < 6 ? k / 6 : (k - 6) / 12) * 2 * Math.PI; p = xy.add([Math.cos(a) * r * ECART, Math.sin(a) * r * ECART]); } if (!libre(p)) p = xy; pris.push(p);
    const n = nommer(x, sorte), m = L.marker(carte.containerPointToLatLng(p), { icon: pastille(`depart-carte ${sorte}${ouvert ? ' ouvert' : choisi ? ' pale' : ''}`, picto(sorte === 'connus' && enBoucle(x) ? 'boucle' : DESSIN[sorte][0], 18), 40), title: n.nom, zIndexOffset: ouvert ? 1000 : 0 }).on('click', () => !ouvert && choisir(x, sorte)).addTo(calque), e = m.getElement(); e.setAttribute('aria-label', n.nom); if (n.propre) e.setAttribute('translate', 'no');
  }
  function dessiner() {
    if (!visible()) return; calque.clearLayers(); const l = [...partages().map(x => ({ x, sorte: 'partages' })), ...tracees().map(x => ({ x, sorte: 'boucles' })), ...connus().map(x => ({ x, sorte: 'connus' }))].sort((a, b) => (autour ? loin(a.x) - loin(b.x) : 0)), p = l.filter(y => y.sorte === 'partages').length, pris = [];
    if (choisi) { const t = choisi.x.lignes.map(m => m.map(ll)), [, dedans, bord] = DESSIN[choisi.sorte]; for (const [color, weight] of [[bord, 9], [dedans, 5]]) L.polyline(t, { color, weight, interactive: false }).addTo(calque); repere(choisi, pris, true); }
    // Beaucoup de circuits à l'écran : de petits points, chacun à sa vraie place. Peu : des pastilles, écartées si elles se touchent.
    const vue = carte.getBounds(), autres = l.filter(y => choisi?.x.id !== y.x.id), petits = autres.filter(y => y.sorte === 'connus' && vue.contains(debut(y.x))).length > 30;
    for (const y of autres) if (petits && y.sorte === 'connus') L.circleMarker(debut(y.x), { renderer: toile, radius: 7, color: '#fff', weight: 2, fillColor: DESSIN.connus[1], fillOpacity: choisi ? .5 : 1, opacity: choisi ? .5 : 1, bubblingMouseEvents: false }).on('click', () => choisir(y.x, y.sorte)).addTo(calque); else repere(y, pris);
    if (autour && !choisi) L.circle(ll(autour.p), { radius: autour.km * 1000, color: '#1c63c4', weight: 2, dashArray: '6 7', fill: false, interactive: false, pane: 'moi' }).addTo(calque);
    const filtres = filtre.activite || filtre.tag || filtre.sorte, cours = zone?.cours || attendus > 0, seules = filtre.sorte === 'boucles', trace = autour && boucles.cours && (seules || !filtre.sorte); suite.hidden = (l.length <= montres && !(zone?.reste && ['', 'connus'].includes(filtre.sorte))) || cours; rayon.hidden = !autour;
    etat.textContent = trace && (seules || (!cours && !l.length)) ? 'Je trace de petites boucles autour de toi…' : seules ? (!autour ? 'Touche « Ma position » : l’app trace de petites boucles autour de toi.' : l.length ? `Boucles tracées depuis ta position : ${l.length}` : filtre.tag || filtre.activite ? 'Rien ici avec ces filtres.' : soucis.has('boucles') ? '' : 'Aucune petite boucle trouvée ici.') : cours ? (autour ? `Je cherche les itinéraires à moins de ${autour.km} km de toi…` : 'Je cherche les itinéraires…') : l.length ? (autour && zone?.reste ? `Les ${nb(l.length)} plus proches, à moins de ${autour.km} km de toi` : autour ? `Itinéraires à moins de ${autour.km} km de toi : ${l.length}` : `Départs sur cette carte : ${l.length}`) : filtres ? 'Rien ici avec ces filtres.' : soucis.size ? '' : autour?.km === RAYONS.at(-1) ? `Aucun itinéraire trouvé à moins de ${autour.km} km de toi.`: autour ? `Aucun itinéraire trouvé à moins de ${autour.km} km de toi. Choisis un rayon plus large.` : carte.getZoom() < PRES ? 'Approche la carte pour voir les circuits connus.' : 'Rien ici pour l’instant. Déplace la carte, ou partage un de tes itinéraires.';
    sansCompte.hidden = !dispo || (!!monProfil() && !ferme);
    panne.hidden = !soucis.size; panne.replaceChildren(...[...soucis.values()].map(t => el('p', {}, t)), soucis.size ? el('button', { type: 'button', class: 'second', onclick: () => { const sansBoucles = soucis.has('boucles'); soucis.clear(); if (autour) { if (sansBoucles) tracerBoucles(); chercherConnus(); } charger(); } }, 'Réessayer') : '');
    liste.replaceChildren(...l.slice(0, montres).map(ligne));
  }
  const enHaut = () => { if (document.body.classList.contains('carte-pleine')) plein(false); $('panneau').scrollTop = 0; scrollTo(0, 0); };
  function choisir(x, sorte) { avant ||= { c: carte.getCenter(), z: carte.getZoom() }; choisi = { x, sorte }; enHaut(); montrerChoisi(); carte.invalidateSize(); carte.fitBounds(x.lignes.flat().map(ll), { paddingTopLeft: [36, 36], paddingBottomRight: [70, 56], maxZoom: 15, animate: false }); dessiner(); }
  // Fermer ramène la carte là où elle était.
  function fermerChoisi() { const o = avant; choisi = avant = null; montrerChoisi(); if (o && visible()) carte.setView(o.c, o.z, { animate: false }); dessiner(); }
  function montrerChoisi() {
    $('vue-carte').classList.toggle('un-ouvert', !!choisi); const genre = (sorte, t) => el('p', { class: `genre ${sorte}` }, t), fermer = el('button', { type: 'button', class: 'rond', id: 'fermer-parcours', 'aria-label': 'Fermer', onclick: fermerChoisi }, picto('fermer', 22)), tete = (...t) => el('header', { class: 'tete-parcours' }, el('div', {}, ...t), fermer);
    if (!choisi) return fiche.replaceChildren(); const { x, sorte } = choisi, chiffres = (...l) => el('dl', { class: 'chiffres trois' }, l.map(([a, b]) => el('div', {}, el('dt', {}, a), el('dd', {}, b))));
    if (sorte === 'connus') {
      const long = kmDe(x), nom = nommer(x, sorte).nom, partie = x.grand ? morceau(x.lignes, x.depart) : null, corps = d => fiche.replaceChildren(...[tete(genre('connus', x.grand ? 'Grand tracé connu' : GENRES[x.genre] || (enBoucle(x) ? 'Boucle connue' : 'Circuit connu')), titre('h2', x, sorte)), chiffres(...[[x.grand ? 'En tout' : 'Distance', `${km(long)} km`], x.grand && autour && ['De toi', `${km(Math.max(.1, loin(x)))} km`], d != null && ['Montée', `${nb(d)} m`], d != null && !x.genre && ['Effort', effort(long, d)]].filter(Boolean)), DANGERS[x.genre] ? el('p', { class: 'note' }, DANGERS[x.genre]) : null, x.gestion ? el('p', {}, 'Balisé par ', el('span', { translate: 'no' }, x.gestion)) : null,
        el('button', { type: 'button', class: 'principal', id: 'refaire-parcours', onclick: () => refaire(jalons([partie || suiteDe(x)]), nom) }, 'Préparer cette sortie'), el('p', { class: 'note' }, x.grand ? 'Ce tracé continue plus loin : la carte montre ce qui passe près d’ici, et la sortie préparée garde 16 km au plus. Tracé : © les contributeurs d’OpenStreetMap.' : 'Départ donné à titre indicatif. Tracé : © les contributeurs d’OpenStreetMap.')].filter(Boolean)); corps(x.dplus); if (x.grand) return;
      // La montée se calcule avec le relief, une fois, et seulement si les tronçons se suivent vraiment.
      if (x.dplus === undefined) { x.dplus = null; if (cumul(suiteDe(x)).at(-1) > .9 * x.lignes.reduce((t, l) => t + cumul(l).at(-1), 0)) avecRelief({ pts: x.suite.map(([a, b]) => [a, b, null, 0, 0]) }).then(r => { if (r) { x.dplus = Math.round(r.dplus / 10) * 10; if (choisi?.x === x) corps(x.dplus); } }).catch(() => {}); } return;
    }
    if (sorte === 'boucles') {
      return fiche.replaceChildren(tete(genre('boucles', 'Boucle tracée par l’app'), titre('h2', x, sorte)), chiffres(['Distance', `${km(x.km)} km`], ['Montée', `${nb(x.dplus)} m`], ['Effort', effort(x.km, x.dplus)]),
        el('button', { type: 'button', class: 'principal', id: 'refaire-parcours', onclick: () => refaire(jalons(x.lignes), nommer(x, sorte).nom) }, 'Préparer cette sortie'), el('p', { class: 'note' }, 'Calculée sur les sentiers de la carte, elle part de ta position. Ce n’est pas un circuit balisé et personne ne l’a vérifiée. Renseigne-toi avant de partir. Tracé : © les contributeurs d’OpenStreetMap.'));
    }
    const mien = x.pseudo === pseudoGarde(), retirer = async ev => { ev.currentTarget.disabled = true; try { await (await serveur()).parcours.retirer(x.id); vus.clear(); fermerChoisi(); charger(); dire('Itinéraire retiré de la carte'); } catch (e) { dire(enClair(e)); montrerChoisi(); } };
    const note = el('div', {}), dit = el('span', {}, etoiles(x.moyenne, x.nb)), maj = r => { if (r) { Object.assign(x, r); dit.replaceChildren(etoiles(x.moyenne, x.nb)); dessiner(); } };
    const noter = async n => { if (!avecCompte(() => choisi?.x === x && montrerChoisi())) return montrerChoisi(); try { maj(await (await serveur()).parcours.noter(x.id, n)); dire('Note enregistrée'); } catch (e) { dire(enClair(e)); } };
    note.append(choixEtoiles(null, noter)); serveur().then(s => s.parcours.maNote(x.id)).then(n => { if (n && !note.querySelector(':checked')) note.replaceChildren(choixEtoiles(n, noter)); }).catch(() => {});
    fiche.replaceChildren(...[tete(genre('partages', 'Itinéraire d’un utilisateur'), titre('h2', x, sorte), el('p', { class: 'auteur' }, profil && !mien ? el('button', { type: 'button', class: 'lien arobase voir-profil', id: 'voir-auteur', translate: 'no', 'aria-label': `Profil de @${x.pseudo}`, onclick: () => profil(x.pseudo) }, `@${x.pseudo}`) : el('span', { class: 'arobase', translate: 'no' }, `@${x.pseudo}`), dit, mien ? null : abonner(x.pseudo)), el('p', {}, x.jours > 1 ? `${ACTIVITES[x.activite].nom}, ${x.jours} jours` : ACTIVITES[x.activite].nom)), chiffres(['Distance', `${km(x.km)} km`], ['Montée', `${nb(x.dplus)} m`], ['Effort', effort(x.km, x.dplus, x.jours)]), x.tags.length ? el('ul', { class: 'pratiques', 'aria-label': 'Tags' }, x.tags.map(k => el('li', {}, TAGS.find(([y]) => y === k)[1]))) : null, x.texte ? el('p', { class: 'texte-parcours', translate: 'no' }, x.texte) : null,
      el('button', { type: 'button', class: 'principal', id: 'refaire-parcours', onclick: () => refaire(jalons(x.lignes), x.nom) }, 'Préparer cette sortie'), el('p', { class: 'note' }, 'Écrit par un utilisateur, pas vérifié. La distance et la montée sont celles de la sortie entière, mais le début et la fin du tracé sont cachés. Renseigne-toi avant de partir.'), note,
      mien ? el('details', { class: 'plus', id: 'retirer-parcours' }, el('summary', {}, 'Retirer de la carte'), el('p', {}, 'Plus personne ne le verra. Il reste sur ton téléphone.'), el('button', { type: 'button', class: 'danger', onclick: retirer }, 'Retirer mon itinéraire')) : el('details', { class: 'plus', id: 'signaler-parcours' }, el('summary', {}, 'Signaler cet itinéraire'), el('p', {}, 'Son auteur ne saura pas que c’est toi. L’itinéraire sera masqué sur ton téléphone.'), formulaire([el('fieldset', {}, el('legend', {}, 'Que se passe-t-il ?'), el('div', { class: 'puces choix' }, MOTIFS.map(([k, t], i) => el('label', {}, el('input', { type: 'radio', name: 'motif', value: k, checked: !i }), el('span', {}, t)))))], 'Envoyer le signalement', async f => { await (await serveur()).parcours.signaler(x.id, f.elements.motif.value); ecrire(localStorage, MASQUES, JSON.stringify([...masques(), x.id].slice(-300))); fermerChoisi(); dire('Signalement envoyé'); }, 'danger'))].filter(Boolean));
  }
  let attendus = 0;
  async function charger() {
    if (!visible()) return; if (autour && !choisi) { const m = carte.getCenter(); if (distance(autour.p, [m.lng, m.lat]) > autour.km * 1200) finAutour(); }
    const b = carte.getBounds(), M = autour ? autour.km / 111 : .1, [w, s0, e, n] = autour ? [autour.p[0] - M * 1.5, autour.p[1] - M, autour.p[0] + M * 1.5, autour.p[1] + M] : [b.getWest() - M, b.getSouth() - M, b.getEast() + M, b.getNorth() + M], cases = casesVues([w, s0, e, n]), manque = (cases || []).filter(c => !(Date.now() - vus.get(c)?.quand < FRAIS)); if (cases) soucis.delete('grand'); else soucis.set('grand', 'La carte montre trop grand. Approche-la.');
    ecrire(localStorage, OU, JSON.stringify({ c: carte.getCenter(), z: carte.getZoom() }));
    // Des points fixes, tous les 9 km environ : revenir au même endroit ne redemande rien au serveur public.
    if (!autour && !choisi && carte.getZoom() >= 9) { const m = carte.getCenter().wrap(), coord = [Math.round(m.lng / .12) * .12, Math.round(m.lat / .08) * .08], large = carte.getZoom() < PRES, voulu = distance(coord, [b.getEast(), b.getNorth()]) / 1000, k = RAYONS.find(k => k >= voulu) || RAYONS.at(-1), cle = `${coord.map(v => v.toFixed(2))}|${k}|${large}`; if (zone?.cle !== cle) { zone = { cle, coord, km: k, page: 0, large }; montres = 20; chercherConnus(); } }
    if (dispo && monProfil() && manque.length) { const avant = manque.map(c => [c, vus.get(c)]); for (const c of manque) vus.set(c, { quand: Date.now(), l: vus.get(c)?.l || [] }); attendus++; dessiner(); try { const l = await (await serveur()).parcours.autour(manque); for (const c of manque) vus.set(c, { quand: Date.now(), l: [] }); vus.get(manque[0]).l = l; soucis.delete('partages'); ferme = false; } catch (e) { for (const [c, v] of avant) if (v) vus.set(c, v); else vus.delete(c); if (e?.clair && !quiSuisJe()) ferme = true; else soucis.set('partages', `Itinéraires partagés : ${enClair(e)}`); } attendus--; }
    dessiner();
  }
  // Les tracés connus de la zone en cours : tous d'un coup s'ils sont préparés, sinon vingt à la fois.
  async function chercherConnus() {
    const z = zone; if (!z) return; z.cours = true; soucis.delete('connus'); dessiner();
    try { const r = await circuitsPres(z.coord, z.km, z.page, z.large); circuits.set(`${z.cle}|${z.page}`, r.circuits); z.reste = r.reste; if (r.le) maj.textContent = `Circuits connus mis à jour le ${new Date(`${r.le}T12:00`).toLocaleDateString('fr-FR')}.`; maj.hidden = !r.le; } catch { if (z === zone) { soucis.set('connus', 'Les circuits connus ne répondent pas pour l’instant.'); zone = autour ? z : null; } }
    z.cours = false; if (z !== zone && zone) return; dessiner();
  }
  // ---- Autour de moi ----
  function finAutour() { if (!autour) return; autour = zone = null; boucles = { l: [], cours: false }; soucis.delete('boucles'); }
  function lancerAutour(p) {
    // Le serveur public reçoit une position arrondie à un kilomètre environ, jamais le point exact.
    autour = { p, km: rayonVoulu() }; const coord = p.map(v => +v.toFixed(2)); zone = { cle: `autour|${coord}|${autour.km}`, coord, km: autour.km, page: 0 }; soucis.clear(); montres = 20; cadrerAutour(); chercherConnus(); charger(); tracerBoucles();
  }
  // Le calcul d'itinéraire reçoit une position arrondie à cent mètres environ. Changer de rayon ne retrace rien.
  async function tracerBoucles() {
    const cle = autour.p.map(v => v.toFixed(3)).join(); if (boucles.cle === cle && (boucles.cours || boucles.l.length)) return; const b = boucles = { cle, l: [], cours: true }; dessiner();
    try { await bouclesPres(autour.p, l => { if (b !== boucles) return; b.l = l; dessiner(); }, () => b === boucles && visible()); } catch { if (b === boucles) soucis.set('boucles', 'Les petites boucles ne se calculent pas pour l’instant.'); }
    if (b === boucles) { b.cours = false; dessiner(); }
  }
  // La carte montre tout le rayon choisi, avec son cercle : rien de ce qui est trouvé ne reste hors de l'écran.
  function cadrerAutour() { const dy = autour.km / 111.32, dx = dy / Math.cos(autour.p[1] * Math.PI / 180), [x, y] = autour.p; carte.fitBounds([[y - dy, x - dx], [y + dy, x + dx]], { padding: [6, 6], animate: false }); }
  // Une seule mesure, puis le téléphone arrête de chercher. La position sert à placer la carte et à chercher autour : elle n'est ni gardée avec un itinéraire, ni envoyée à d'autres.
  let cherche = null, vuMoi = false; const moi = $('carte-moi'), finMoi = () => { cherche?.(); cherche = null; moi.removeAttribute('aria-busy'); }; moi.prepend(picto('position', 20)); moi.hidden = !gpsPossible();
  moi.addEventListener('click', () => {
    if (cherche) return; moi.setAttribute('aria-busy', 'true'); dire('Je cherche ta position…'); const rate = e => { finMoi(); dire(e?.code === 1 ? 'Position refusée. Autorise-la dans les réglages du téléphone, puis réessaie.' : 'Position introuvable pour l’instant. Mets-toi à découvert et attends un peu.'); };
    const arret = suivreGps(({ coords: c }) => { if (!cherche) return; finMoi(); if (!visible()) return; if (choisi) { avant = null; fermerChoisi(); } vuMoi = true; $('toast').hidden = true; montrerMoi([c.longitude, c.latitude], c.accuracy); carte.setView([c.latitude, c.longitude], 12, { animate: false }); lancerAutour([c.longitude, c.latitude]); }, e => cherche && rate(e)), minuteur = setTimeout(() => cherche && rate(), 20000);
    cherche = () => { clearTimeout(minuteur); arret(); };
  });
  carte.on('click', () => { if (visible() && choisi) fermerChoisi(); });
  carte.on('moveend', () => { if (!visible()) return; clearTimeout(attente); attente = setTimeout(charger, 500); });
  return {
    async entrer() {
      calque.addTo(carte); carte.invalidateSize(); { let o = null; try { o = JSON.parse(lireStock(localStorage, OU)); } catch { /* première fois */ } if (Number.isFinite(o?.c?.lat) && Number.isFinite(o.c.lng) && Number.isFinite(o.z)) carte.setView(o.c, o.z, { animate: false }); else { const c = await depart(); if (!visible()) return; carte.setView(ll(c), 12, { animate: false }); } }
      if (autour) { vuMoi = true; montrerMoi(autour.p); } montrerChoisi(); charger();
    },
    // Je viens de partager ou de retirer : la carte se relit, et s'ouvre sur ce que je viens de partager.
    oublier: ligne => { vus.clear(); choisi = avant = null; if (ligne) finAutour(); if (ligne) { const [lng, lat] = ligne[Math.floor(ligne.length / 2)]; ecrire(localStorage, OU, JSON.stringify({ c: { lat, lng }, z: 12 })); } }, quitter: () => { clearTimeout(attente); finMoi(); if (vuMoi) { vuMoi = false; montrerMoi(null); } calque.remove(); toile.remove(); },
  };
}
