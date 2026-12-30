// L'onglet « Carte » : les itinéraires partagés par leurs auteurs, et les circuits connus d'OpenStreetMap. Les séjours créés par l'app n'y entrent jamais d'eux-mêmes.
import L from 'leaflet';
import { avecCompte, choixEtoiles, etoiles } from './avis-vue.js';
import { carte, plein } from './carte.js';
import { formulaire } from './compte-vue.js';
import { cumul } from './geo.js';
import { pseudoGarde } from './mien.js';
import { dispo, enClair, serveur } from './nuage.js';
import { casesVues, garderPour, jalons, MOTIFS, TAGS } from './parcours.js';
import { ACTIVITES } from './sac.js';
import { circuitsAutour } from './services.js';
import { $, dire, ecrire, el, km, lireStock, nb } from './ui.js';
const MASQUES = 'pm-parcours-masques', OU = 'pm-carte-ou', PRES = 11.5, FRAIS = 3e5, ll = ([x, y]) => [y, x], masques = () => { try { return JSON.parse(lireStock(localStorage, MASQUES)) || []; } catch { return []; } };
// `depart()` : où ouvrir la carte la première fois. `sorties(lieu)` cherche autour. `refaire(points, nom)` ouvre l'écran de tracé.
export function ecranParcours({ chercher, depart, sorties, refaire }) {
  const calque = L.layerGroup(), vus = new Map(), circuits = new Map(), filtre = { sorte: '', activite: '', tag: '' }, visible = () => document.body.dataset.vue === 'carte'; let choisi = null, attente = 0, tour = 0, souci = '';
  const champ = el('input', { id: 'lieu-carte', autocomplete: 'off', autocapitalize: 'words', spellcheck: 'false', enterkeyhint: 'search', placeholder: 'Un village, un sommet, un lac', 'aria-label': 'Aller à un lieu', role: 'combobox', 'aria-expanded': 'false', 'aria-controls': 'suggestions-lieu-carte', 'aria-autocomplete': 'list' }), sugg = el('ul', { id: 'suggestions-lieu-carte', class: 'suggestions', role: 'listbox', 'aria-label': 'Lieux proposés', hidden: true });
  const choix = (nom, titre, l) => el('label', {}, titre, el('select', { id: `carte-${nom}`, onchange: ev => { filtre[nom] = ev.target.value; choisi = null; dessiner(); } }, l.map(([k, t]) => el('option', { value: k }, t))));
  const fiche = el('div', { id: 'parcours-choisi', 'aria-live': 'polite' }), etat = el('p', { class: 'note', role: 'status' }), liste = el('ul', { class: 'sejours parcours' });
  $('vue-carte').append(fiche, el('header', { class: 'titre' }, el('h1', {}, 'Itinéraires'), el('p', { class: 'note' }, 'Ceux que les utilisateurs ont choisi de partager, et les circuits connus. Tes séjours restent privés.')), el('div', { class: 'recherche' }, champ, sugg),
    el('div', { class: 'filtres-carte' }, choix('sorte', 'Afficher', [['', 'Tout'], ['partages', 'Partagés'], ['connus', 'Connus']]), choix('activite', 'Activité', [['', 'Toutes'], ...Object.entries(ACTIVITES).map(([k, a]) => [k, a.nom])]), choix('tag', 'Tag', [['', 'Tous'], ...TAGS])), etat, liste);
  chercher(champ, sugg, x => { champ.value = ''; champ.blur(); choisi = null; carte.setView(ll(x.coord), 13, { animate: false }); });
  const cadreVu = () => carte.getBounds().pad(.1), touche = l => { const b = cadreVu(); return l.flat().some(p => b.contains(ll(p))); };
  // Un circuit connu n'a ni tag ni auteur : choisir un tag ne montre que les partagés.
  const partages = () => (filtre.sorte === 'connus' ? [] : garderPour([...new Map([...vus.values()].flatMap(v => v.l).map(x => [x.id, x])).values()], filtre).filter(x => !masques().includes(x.id) && touche(x.lignes)).sort((a, b) => b.moyenne - a.moyenne || b.nb - a.nb));
  // Moins d'un kilomètre : une simple liaison entre deux sentiers, pas une sortie.
  const connus = () => (filtre.sorte === 'partages' || filtre.tag || !['', 'rando', 'trail', 'balade'].includes(filtre.activite) || carte.getZoom() < PRES - 1.5 ? [] : [...new Map([...circuits.values()].flat().map(c => [c.id, c])).values()].filter(c => (filtre.activite !== 'trail' || c.course) && kmDe(c) >= 1 && touche(c.lignes)));
  const kmDe = c => c.km || c.lignes.reduce((s, l) => s + cumul(l).at(-1), 0) / 1000;
  function dessiner() {
    if (!visible()) return; calque.clearLayers(); const p = partages(), c = connus(), trait = (x, sorte) => { const oui = choisi && choisi.x.id === x.id, t = x.lignes.map(l => l.map(ll)), ouvrir = ev => { L.DomEvent.stop(ev); choisir(x, sorte); };
      L.polyline(t, { color: oui ? '#16211b' : '#fff', weight: oui ? 10 : 7, opacity: .9, interactive: false }).addTo(calque); L.polyline(t, { color: sorte === 'connus' ? '#1f6f8b' : oui ? '#ffd95e' : '#c2410c', weight: 4, dashArray: sorte === 'connus' ? '7 7' : null, interactive: false }).addTo(calque); L.polyline(t, { weight: 26, opacity: 0 }).on('click', ouvrir).addTo(calque); };
    for (const x of c) if (choisi?.x.id !== x.id) trait(x, 'connus'); for (const x of p) if (choisi?.x.id !== x.id) trait(x, 'partages'); if (choisi) trait(choisi.x, choisi.sorte);
    const vide = !p.length && !c.length; etat.textContent = souci || (vide ? (carte.getZoom() < PRES ? 'Approche la carte pour voir les circuits connus.' : 'Rien ici pour l’instant. Déplace la carte, ou partage un de tes itinéraires.') : `Sur cette carte, partagés : ${p.length}, connus : ${c.length}`);
    const ligne = (x, sorte, ...bas) => el('li', { class: sorte }, el('button', { type: 'button', class: 'ouvrir', 'data-parcours': x.id, onclick: () => choisir(x, sorte) }, el('strong', { translate: 'no' }, x.nom), ...bas));
    liste.replaceChildren(...p.slice(0, 40).map(x => ligne(x, 'partages', etoiles(x.moyenne, x.nb), el('span', { class: 'note' }, `${ACTIVITES[x.activite].nom}, ${km(x.km)} km, ${nb(x.dplus)} m de montée`))), ...c.slice(0, 40).map(x => ligne(x, 'connus', el('span', { class: 'note' }, `Circuit connu, ${km(kmDe(x))} km`))));
  }
  function choisir(x, sorte) { choisi = { x, sorte }; if (document.body.classList.contains('carte-pleine')) plein(false); carte.fitBounds(x.lignes.flat().map(ll), { padding: [30, 30], maxZoom: 15, animate: false }); dessiner(); montrerChoisi(); $('panneau').scrollTop = 0; scrollTo(0, 0); }
  function montrerChoisi() {
    if (!choisi) return fiche.replaceChildren(); const { x, sorte } = choisi, fermer = el('button', { type: 'button', class: 'second', onclick: () => { choisi = null; montrerChoisi(); dessiner(); } }, 'Fermer');
    if (sorte === 'connus') return fiche.replaceChildren(el('article', { class: 'carton' }, el('h2', { translate: 'no' }, x.nom), el('p', {}, `Circuit connu, ${km(kmDe(x))} km`), x.gestion ? el('p', { class: 'note' }, 'Balisé par ', el('span', { translate: 'no' }, x.gestion)) : null, el('div', { class: 'rang' }, el('button', { type: 'button', class: 'principal', onclick: () => sorties({ nom: x.nom, coord: x.lignes[0][0] }) }, 'Voir les sorties ici'), fermer), el('p', { class: 'note' }, 'Tracé : © les contributeurs d’OpenStreetMap.')));
    const mien = x.pseudo === pseudoGarde(), retirer = async ev => { ev.currentTarget.disabled = true; try { await (await serveur()).parcours.retirer(x.id); vus.clear(); choisi = null; montrerChoisi(); charger(); dire('Itinéraire retiré de la carte'); } catch (e) { dire(enClair(e)); montrerChoisi(); } };
    const note = el('div', {}), dit = el('span', {}, etoiles(x.moyenne, x.nb)), maj = r => { if (r) { Object.assign(x, r); dit.replaceChildren(etoiles(x.moyenne, x.nb)); dessiner(); } };
    const noter = async n => { if (!avecCompte(() => choisi?.x === x && montrerChoisi())) return montrerChoisi(); try { maj(await (await serveur()).parcours.noter(x.id, n)); dire('Note enregistrée'); } catch (e) { dire(enClair(e)); } };
    note.append(choixEtoiles(null, noter)); serveur().then(s => s.parcours.maNote(x.id)).then(n => { if (n && !note.querySelector(':checked')) note.replaceChildren(choixEtoiles(n, noter)); }).catch(() => {});
    fiche.replaceChildren(el('article', { class: 'carton' }, el('h2', { translate: 'no' }, x.nom), el('p', {}, dit, ' ', el('span', { class: 'arobase', translate: 'no' }, `@${x.pseudo}`)), el('p', {}, `${ACTIVITES[x.activite].nom}, ${km(x.km)} km, ${nb(x.dplus)} m de montée`), x.jours > 1 ? el('p', {}, `${x.jours} jours`) : null, x.tags.length ? el('ul', { class: 'pratiques', 'aria-label': 'Tags' }, x.tags.map(k => el('li', {}, TAGS.find(([y]) => y === k)[1]))) : null, x.texte ? el('p', { class: 'texte-parcours', translate: 'no' }, x.texte) : null,
      el('p', { class: 'note' }, 'Écrit par un utilisateur, pas vérifié. Le début et la fin du tracé sont cachés. Renseigne-toi avant de partir.'), el('div', { class: 'rang' }, el('button', { type: 'button', class: 'principal', id: 'refaire-parcours', onclick: () => refaire(jalons(x.lignes), x.nom) }, 'Préparer cette sortie'), fermer), note,
      mien ? el('details', { class: 'plus', id: 'retirer-parcours' }, el('summary', {}, 'Retirer de la carte'), el('p', {}, 'Plus personne ne le verra. Il reste sur ton téléphone.'), el('button', { type: 'button', class: 'danger', onclick: retirer }, 'Retirer mon itinéraire')) : el('details', { class: 'plus', id: 'signaler-parcours' }, el('summary', {}, 'Signaler cet itinéraire'), el('p', {}, 'Son auteur ne saura pas que c’est toi. L’itinéraire sera masqué sur ton téléphone.'), formulaire([el('fieldset', {}, el('legend', {}, 'Que se passe-t-il ?'), el('div', { class: 'puces choix' }, MOTIFS.map(([k, t], i) => el('label', {}, el('input', { type: 'radio', name: 'motif', value: k, checked: !i }), el('span', {}, t)))))], 'Envoyer le signalement', async f => { await (await serveur()).parcours.signaler(x.id, f.elements.motif.value); ecrire(localStorage, MASQUES, JSON.stringify([...masques(), x.id].slice(-300))); choisi = null; montrerChoisi(); dessiner(); dire('Signalement envoyé'); }, 'danger'))));
  }
  async function charger() {
    if (!visible()) return; const moi = ++tour, b = cadreVu(), cases = casesVues([b.getWest(), b.getSouth(), b.getEast(), b.getNorth()]), manque = (cases || []).filter(c => !(Date.now() - vus.get(c)?.quand < FRAIS)); souci = cases ? '' : 'La carte montre trop grand. Approche-la.'; const taches = [];
    ecrire(localStorage, OU, JSON.stringify({ c: carte.getCenter(), z: carte.getZoom() })); dessiner();
    if (dispo && manque.length) taches.push(serveur().then(s => s.parcours.autour(manque)).then(l => { for (const c of manque) vus.set(c, { quand: Date.now(), l: [] }); vus.get(manque[0]).l = l; }).catch(e => { souci = `Itinéraires partagés : ${enClair(e)}`; }));
    // Des points fixes, tous les 5 km environ : revenir au même endroit ne redemande rien au serveur public.
    const m = carte.getCenter().wrap(), coin = [Math.round(m.lng / .06) * .06, Math.round(m.lat / .04) * .04], k = coin.map(v => v.toFixed(2)).join();
    if (carte.getZoom() >= PRES && !circuits.has(k)) taches.push(circuitsAutour(coin).then(x => { circuits.set(k, x.circuits); }).catch(() => { souci = 'Les circuits connus ne répondent pas pour l’instant. Déplace la carte pour réessayer.'; }));
    if (!taches.length) return; if (!souci) etat.textContent = 'Je cherche les itinéraires…'; await Promise.all(taches.map(t => t.then(() => moi === tour && !souci && dessiner()))); if (moi === tour) dessiner();
  }
  carte.on('moveend', () => { if (!visible()) return; clearTimeout(attente); attente = setTimeout(charger, 500); });
  return {
    async entrer() {
      calque.addTo(carte); carte.invalidateSize(); { let o = null; try { o = JSON.parse(lireStock(localStorage, OU)); } catch { /* première fois */ } if (Number.isFinite(o?.c?.lat) && Number.isFinite(o.c.lng) && Number.isFinite(o.z)) carte.setView(o.c, o.z, { animate: false }); else { const c = await depart(); if (!visible()) return; carte.setView(ll(c), 12, { animate: false }); } }
      montrerChoisi(); charger();
    },
    // Je viens de partager ou de retirer : la carte se relit, et s'ouvre sur ce que je viens de partager.
    oublier: ligne => { vus.clear(); choisi = null; if (ligne) { const [lng, lat] = ligne[Math.floor(ligne.length / 2)]; ecrire(localStorage, OU, JSON.stringify({ c: { lat, lng }, z: 12 })); } }, quitter: () => { clearTimeout(attente); calque.remove(); },
  };
}
