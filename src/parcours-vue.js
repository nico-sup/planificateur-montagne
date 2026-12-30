// L'onglet « Carte » : les itinéraires partagés par leurs auteurs, et les circuits connus d'OpenStreetMap. Les séjours créés par l'app n'y entrent jamais d'eux-mêmes.
import L from 'leaflet';
import { avecCompte, choixEtoiles, etoiles } from './avis-vue.js';
import { carte, montrerMoi, pastille, plein } from './carte.js';
import { formulaire } from './compte-vue.js';
import { cumul, distance } from './geo.js';
import { pseudoGarde } from './mien.js';
import { gpsPossible, suivreGps } from './natif.js';
import { dispo, enClair, serveur } from './nuage.js';
import { casesVues, garderPour, jalons, MOTIFS, TAGS } from './parcours.js';
import { ACTIVITES } from './sac.js';
import { circuitsAutour } from './services.js';
import { $, dire, ecrire, el, km, lireStock, nb, picto } from './ui.js';
const MASQUES = 'pm-parcours-masques', OU = 'pm-carte-ou', PRES = 11.5, FRAIS = 3e5, ll = ([x, y]) => [y, x], masques = () => { try { return JSON.parse(lireStock(localStorage, MASQUES)) || []; } catch { return []; } };
// `depart()` : où ouvrir la carte la première fois. `sorties(lieu)` cherche autour. `refaire(points, nom)` ouvre l'écran de tracé.
export function ecranParcours({ chercher, depart, sorties, refaire }) {
  const calque = L.layerGroup(), vus = new Map(), circuits = new Map(), filtre = { sorte: '', activite: '', tag: '' }, visible = () => document.body.dataset.vue === 'carte'; let choisi = null, tas = null, avant = null, attente = 0, tour = 0, souci = '';
  const champ = el('input', { id: 'lieu-carte', autocomplete: 'off', autocapitalize: 'words', spellcheck: 'false', enterkeyhint: 'search', placeholder: 'Un village, un sommet, un lac', 'aria-label': 'Aller à un lieu', role: 'combobox', 'aria-expanded': 'false', 'aria-controls': 'suggestions-lieu-carte', 'aria-autocomplete': 'list' }), sugg = el('ul', { id: 'suggestions-lieu-carte', class: 'suggestions', role: 'listbox', 'aria-label': 'Lieux proposés', hidden: true });
  const choix = (nom, l) => l.map(([k, t]) => el('label', {}, el('input', { type: 'radio', name: `carte-${nom}`, value: k, checked: !k, onchange: () => { filtre[nom] = k; compteFiltres(); dessiner(); } }), el('span', {}, t)));
  const actifs = el('b', { class: 'nombre-filtres', hidden: true }), compteFiltres = () => { const n = !!filtre.activite + !!filtre.tag; actifs.hidden = !n; actifs.textContent = n; };
  const fiche = el('div', { id: 'parcours-choisi', 'aria-live': 'polite' }), etat = el('p', { class: 'note', role: 'status' }), liste = el('ul', { class: 'parcours' });
  // Les points de couleur des trois choix servent de légende à la carte.
  $('vue-carte').append(fiche, el('h1', { class: 'hors-vue' }, 'Itinéraires'), el('div', { class: 'recherche' }, champ, sugg), el('div', { class: 'segments sortes', role: 'group', 'aria-label': 'Afficher' }, choix('sorte', [['', 'Tout'], ['partages', 'Partagés'], ['connus', 'Connus']])),
    el('details', { class: 'plus', id: 'filtres-carte' }, el('summary', {}, el('span', {}, 'Filtrer'), actifs), el('fieldset', {}, el('legend', {}, 'Activité'), el('div', { class: 'puces choix' }, choix('activite', [['', 'Toutes'], ...Object.entries(ACTIVITES).map(([k, a]) => [k, a.nom])]))), el('fieldset', {}, el('legend', {}, 'Tag'), el('div', { class: 'puces choix' }, choix('tag', [['', 'Tous'], ...TAGS])))),
    etat, liste, el('p', { class: 'note' }, 'Tes séjours restent privés, sauf ceux que tu partages.'));
  chercher(champ, sugg, x => { champ.value = ''; champ.blur(); carte.setView(ll(x.coord), 13, { animate: false }); });
  // Le début du tracé. Pour un partagé, c'est le premier point après la coupe : jamais le vrai départ.
  const debut = x => ll(x.lignes[0][0]), touche = x => carte.getBounds().contains(debut(x));
  // Un circuit connu n'a ni tag ni auteur : choisir un tag ne montre que les partagés.
  const partages = () => (filtre.sorte === 'connus' ? [] : garderPour([...new Map([...vus.values()].flatMap(v => v.l).map(x => [x.id, x])).values()], filtre).filter(x => !masques().includes(x.id) && touche(x)).sort((a, b) => b.moyenne - a.moyenne || b.nb - a.nb));
  // Moins d'un kilomètre : une simple liaison entre deux sentiers, pas une sortie.
  const connus = () => (filtre.sorte === 'partages' || filtre.tag || !['', 'rando', 'trail', 'balade'].includes(filtre.activite) || carte.getZoom() < PRES - 1.5 ? [] : [...new Map([...circuits.values()].flat().map(c => [c.id, c])).values()].filter(c => (filtre.activite !== 'trail' || c.course) && kmDe(c) >= 1 && touche(c)));
  const kmDe = c => c.km || c.lignes.reduce((s, l) => s + cumul(l).at(-1), 0) / 1000;
  const resume = (x, sorte) => (sorte === 'connus' ? `Circuit connu, ${km(kmDe(x))} km` : `${ACTIVITES[x.activite].nom}, ${km(x.km)} km, ${nb(x.dplus)} m de montée`);
  const ligne = ({ x, sorte }) => el('li', { class: sorte }, el('button', { type: 'button', class: 'ouvrir', 'data-parcours': x.id, onclick: () => choisir(x, sorte) }, el('span', {}, el('strong', { translate: 'no' }, x.nom), el('small', {}, resume(x, sorte)), sorte === 'connus' ? null : etoiles(x.moyenne, x.nb)), picto('retour', 20)));
  // Un point par départ, regroupés quand ils se touchent. Le tracé ne se dessine que pour l'itinéraire ouvert.
  function repere(classe, contenu, nom, ou, clic, z = 0) { const m = L.marker(ou, { icon: pastille(`depart-carte ${classe}`, contenu, 44), title: nom, zIndexOffset: z }).on('click', clic).addTo(calque), e = m.getElement(); e.setAttribute('aria-label', nom); e.setAttribute('translate', 'no'); return e; }
  function dessiner() {
    if (!visible()) return; calque.clearLayers(); const l = [...partages().map(x => ({ x, sorte: 'partages' })), ...connus().map(x => ({ x, sorte: 'connus' }))], p = l.filter(y => y.sorte === 'partages').length, amas = [];
    for (const y of l) { if (choisi?.x.id === y.x.id) continue; const xy = carte.latLngToContainerPoint(debut(y.x)), g = amas.find(g => g.xy.distanceTo(xy) < 40); if (g) g.l.push(y); else amas.push({ xy, l: [y] }); }
    for (const g of amas) { const [y] = g.l, n = g.l.length, pale = choisi ? ' pale' : ''; if (n === 1) repere(y.sorte + pale, picto('trace', 18), y.x.nom, debut(y.x), () => choisir(y.x, y.sorte)); else repere(`${g.l.some(z => z.sorte === 'partages') ? 'partages' : 'connus'}${pale}`, String(n), `${n} itinéraires`, debut(y.x), () => ouvrirAmas(g.l)).removeAttribute('translate'); }
    if (choisi) { const t = choisi.x.lignes.map(m => m.map(ll)); for (const [color, weight] of [['#16211b', 9], ['#ffd95e', 5]]) L.polyline(t, { color, weight, interactive: false }).addTo(calque); repere(`${choisi.sorte} ouvert`, picto('trace', 22), choisi.x.nom, debut(choisi.x), () => {}, 1000); }
    etat.textContent = souci || (l.length ? `Départs sur cette carte : ${l.length}` : filtre.activite || filtre.tag ? 'Rien ici avec ces filtres.' : carte.getZoom() < PRES ? 'Approche la carte pour voir les circuits connus.' : 'Rien ici pour l’instant. Déplace la carte, ou partage un de tes itinéraires.');
    liste.replaceChildren(...l.slice(0, p > 40 ? 80 : p + 40).map(ligne));
  }
  const enHaut = () => { if (document.body.classList.contains('carte-pleine')) plein(false); $('panneau').scrollTop = 0; scrollTo(0, 0); };
  function choisir(x, sorte) { avant ||= { c: carte.getCenter(), z: carte.getZoom() }; choisi = { x, sorte }; tas = null; enHaut(); montrerChoisi(); carte.invalidateSize(); carte.fitBounds(x.lignes.flat().map(ll), { paddingTopLeft: [36, 36], paddingBottomRight: [70, 56], maxZoom: 15, animate: false }); dessiner(); }
  // Des départs au même endroit ne se séparent pas en zoomant : on les propose en liste.
  function ouvrirAmas(l) { if (l.every(y => distance(y.x.lignes[0][0], l[0].x.lignes[0][0]) < 80)) { choisi = null; tas = l; enHaut(); montrerChoisi(); dessiner(); } else carte.fitBounds(l.map(y => debut(y.x)), { padding: [50, 50], maxZoom: 17 }); }
  // Fermer ramène la carte là où elle était.
  function fermerChoisi() { const o = avant; choisi = tas = avant = null; montrerChoisi(); if (o && visible()) carte.setView(o.c, o.z, { animate: false }); dessiner(); }
  function montrerChoisi() {
    $('vue-carte').classList.toggle('un-ouvert', !!(choisi || tas)); const fermer = el('button', { type: 'button', class: 'rond', id: 'fermer-parcours', 'aria-label': 'Fermer', onclick: fermerChoisi }, picto('fermer', 22)), tete = (...t) => el('header', { class: 'tete-parcours' }, el('div', {}, ...t), fermer);
    if (tas) return fiche.replaceChildren(tete(el('h2', {}, `${tas.length} itinéraires partent d’ici`)), el('ul', { class: 'parcours' }, tas.map(ligne)));
    if (!choisi) return fiche.replaceChildren(); const { x, sorte } = choisi, chiffres = (...l) => el('dl', { class: 'chiffres trois' }, l.map(([a, b]) => el('div', {}, el('dt', {}, a), el('dd', {}, b))));
    if (sorte === 'connus') return fiche.replaceChildren(tete(el('h2', { translate: 'no' }, x.nom), el('p', {}, `Circuit connu, ${km(kmDe(x))} km`)), x.gestion ? el('p', {}, 'Balisé par ', el('span', { translate: 'no' }, x.gestion)) : '', el('button', { type: 'button', class: 'principal', onclick: () => sorties({ nom: x.nom, coord: x.lignes[0][0] }) }, 'Voir les sorties ici'), el('p', { class: 'note' }, 'Départ donné à titre indicatif. Tracé : © les contributeurs d’OpenStreetMap.'));
    const mien = x.pseudo === pseudoGarde(), retirer = async ev => { ev.currentTarget.disabled = true; try { await (await serveur()).parcours.retirer(x.id); vus.clear(); fermerChoisi(); charger(); dire('Itinéraire retiré de la carte'); } catch (e) { dire(enClair(e)); montrerChoisi(); } };
    const note = el('div', {}), dit = el('span', {}, etoiles(x.moyenne, x.nb)), maj = r => { if (r) { Object.assign(x, r); dit.replaceChildren(etoiles(x.moyenne, x.nb)); dessiner(); } };
    const noter = async n => { if (!avecCompte(() => choisi?.x === x && montrerChoisi())) return montrerChoisi(); try { maj(await (await serveur()).parcours.noter(x.id, n)); dire('Note enregistrée'); } catch (e) { dire(enClair(e)); } };
    note.append(choixEtoiles(null, noter)); serveur().then(s => s.parcours.maNote(x.id)).then(n => { if (n && !note.querySelector(':checked')) note.replaceChildren(choixEtoiles(n, noter)); }).catch(() => {});
    fiche.replaceChildren(...[tete(el('h2', { translate: 'no' }, x.nom), el('p', { class: 'auteur' }, dit, el('span', { class: 'arobase', translate: 'no' }, `@${x.pseudo}`))), chiffres(['Distance', `${km(x.km)} km`], ['Montée', `${nb(x.dplus)} m`], x.jours > 1 ? ['Durée', `${x.jours} jours`] : ['Activité', ACTIVITES[x.activite].nom]), x.tags.length ? el('ul', { class: 'pratiques', 'aria-label': 'Tags' }, x.tags.map(k => el('li', {}, TAGS.find(([y]) => y === k)[1]))) : null, x.texte ? el('p', { class: 'texte-parcours', translate: 'no' }, x.texte) : null,
      el('button', { type: 'button', class: 'principal', id: 'refaire-parcours', onclick: () => refaire(jalons(x.lignes), x.nom) }, 'Préparer cette sortie'), el('p', { class: 'note' }, 'Écrit par un utilisateur, pas vérifié. Le début et la fin du tracé sont cachés. Renseigne-toi avant de partir.'), note,
      mien ? el('details', { class: 'plus', id: 'retirer-parcours' }, el('summary', {}, 'Retirer de la carte'), el('p', {}, 'Plus personne ne le verra. Il reste sur ton téléphone.'), el('button', { type: 'button', class: 'danger', onclick: retirer }, 'Retirer mon itinéraire')) : el('details', { class: 'plus', id: 'signaler-parcours' }, el('summary', {}, 'Signaler cet itinéraire'), el('p', {}, 'Son auteur ne saura pas que c’est toi. L’itinéraire sera masqué sur ton téléphone.'), formulaire([el('fieldset', {}, el('legend', {}, 'Que se passe-t-il ?'), el('div', { class: 'puces choix' }, MOTIFS.map(([k, t], i) => el('label', {}, el('input', { type: 'radio', name: 'motif', value: k, checked: !i }), el('span', {}, t)))))], 'Envoyer le signalement', async f => { await (await serveur()).parcours.signaler(x.id, f.elements.motif.value); ecrire(localStorage, MASQUES, JSON.stringify([...masques(), x.id].slice(-300))); fermerChoisi(); dire('Signalement envoyé'); }, 'danger'))].filter(Boolean));
  }
  async function charger() {
    if (!visible()) return; const moi = ++tour, b = carte.getBounds(), cases = casesVues([b.getWest() - .1, b.getSouth() - .1, b.getEast() + .1, b.getNorth() + .1]), manque = (cases || []).filter(c => !(Date.now() - vus.get(c)?.quand < FRAIS)); souci = cases ? '' : 'La carte montre trop grand. Approche-la.'; const taches = [];
    ecrire(localStorage, OU, JSON.stringify({ c: carte.getCenter(), z: carte.getZoom() })); dessiner();
    if (dispo && manque.length) taches.push(serveur().then(s => s.parcours.autour(manque)).then(l => { for (const c of manque) vus.set(c, { quand: Date.now(), l: [] }); vus.get(manque[0]).l = l; }).catch(e => { souci = `Itinéraires partagés : ${enClair(e)}`; }));
    // Des points fixes, tous les 5 km environ : revenir au même endroit ne redemande rien au serveur public.
    const m = carte.getCenter().wrap(), coin = [Math.round(m.lng / .06) * .06, Math.round(m.lat / .04) * .04], k = coin.map(v => v.toFixed(2)).join();
    if (carte.getZoom() >= PRES && !circuits.has(k)) taches.push(circuitsAutour(coin).then(x => { circuits.set(k, x.circuits); }).catch(() => { souci = 'Les circuits connus ne répondent pas pour l’instant. Déplace la carte pour réessayer.'; }));
    if (!taches.length) return; if (!souci) etat.textContent = 'Je cherche les itinéraires…'; await Promise.all(taches.map(t => t.then(() => moi === tour && !souci && dessiner()))); if (moi === tour) dessiner();
  }
  // Une seule mesure, puis le téléphone arrête de chercher. La position sert à placer la carte : elle n'est ni gardée avec un itinéraire, ni envoyée à d'autres.
  let cherche = null, vuMoi = false; const moi = $('carte-moi'), finMoi = () => { cherche?.(); cherche = null; moi.removeAttribute('aria-busy'); }; moi.append(picto('position')); moi.hidden = !gpsPossible();
  moi.addEventListener('click', () => {
    if (cherche) return; moi.setAttribute('aria-busy', 'true'); const rate = e => { finMoi(); dire(e?.code === 1 ? 'Position refusée. Autorise-la dans les réglages du téléphone, puis réessaie.' : 'Position introuvable pour l’instant. Mets-toi à découvert et attends un peu.'); };
    const arret = suivreGps(({ coords: c }) => { if (!cherche) return; finMoi(); if (!visible()) return; if (choisi || tas) { avant = null; fermerChoisi(); } vuMoi = true; montrerMoi([c.longitude, c.latitude], c.accuracy); carte.setView([c.latitude, c.longitude], Math.max(13, Math.min(15, carte.getZoom())), { animate: false }); }, e => cherche && rate(e)), minuteur = setTimeout(() => cherche && rate(), 20000);
    cherche = () => { clearTimeout(minuteur); arret(); };
  });
  carte.on('click', () => { if (visible() && (choisi || tas)) fermerChoisi(); });
  carte.on('moveend', () => { if (!visible()) return; clearTimeout(attente); attente = setTimeout(charger, 500); });
  return {
    async entrer() {
      calque.addTo(carte); carte.invalidateSize(); { let o = null; try { o = JSON.parse(lireStock(localStorage, OU)); } catch { /* première fois */ } if (Number.isFinite(o?.c?.lat) && Number.isFinite(o.c.lng) && Number.isFinite(o.z)) carte.setView(o.c, o.z, { animate: false }); else { const c = await depart(); if (!visible()) return; carte.setView(ll(c), 12, { animate: false }); } }
      montrerChoisi(); charger();
    },
    // Je viens de partager ou de retirer : la carte se relit, et s'ouvre sur ce que je viens de partager.
    oublier: ligne => { vus.clear(); choisi = tas = avant = null; if (ligne) { const [lng, lat] = ligne[Math.floor(ligne.length / 2)]; ecrire(localStorage, OU, JSON.stringify({ c: { lat, lng }, z: 12 })); } }, quitter: () => { clearTimeout(attente); finMoi(); if (vuMoi) { vuMoi = false; montrerMoi(null); } calque.remove(); },
  };
}
