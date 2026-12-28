// Où l'on dort, nuit par nuit : une ligne par nuit dans le formulaire, une liste de refuges triée selon les km par jour, et le choix sur la carte.
import { carte, montrerLits, montrerNuits, plein } from './carte.js';
import { ressemble, simple } from './envies.js';
import { distance } from './geo.js';
import { ecrireNuits, lireNuits, poserNuit, proposer, reserveSur, TOITS } from './nuits.js';
import { enTente } from './tente.js';
import { chercherLieu, litsAutour, suggererPres } from './services.js';
import { $, dire, el, km, nb, picto } from './ui.js';
const MODES = { refuge: ['refuge', 'cabane', 'gite'], tente: ['camping', 'refuge', 'cabane'], mixte: ['refuge', 'cabane', 'gite', 'camping'] }, env = v => `environ ${km(Math.max(1, Math.round(v)))} km`;
// `outils` : lire() les critères, ecrire(nuits), bouts() rend le départ et l'arrivée déjà placés, zone() la carte déjà chargée.
export function choisirNuits(outils) {
  const boite = $('dortoir'); let ouverte = 0, liste = [], n = 0, surCarte = false;
  const nuits = () => lireNuits(outils.lire().nuits), poser = (l, avant, dit) => { outils.ecrire(ecrireNuits(l)); maj(); dire(dit, 'Annuler', () => { outils.ecrire(ecrireNuits(avant)); maj(); }); };
  function maj() {
    const c = outils.lire(), l = nuits(), total = c.jours - 1; $('champ-nuits').hidden = total < 1; montrerNuits(outils.visible() ? l.filter(x => x.n <= total) : []);
    const ligne = i => { const x = l.find(y => y.n === i); return el('li', {}, el('button', { type: 'button', class: x ? 'nuit-choisie' : null, 'data-nuit': i, onclick: () => ouvrir(i) }, el('b', {}, picto('lune', 16), String(i)), el('span', {}, x ? x.nom : 'L’app choisit', el('small', {}, x ? [TOITS[x.type], x.alt && `${nb(x.alt)} m`].filter(Boolean).join(', ') : `Nuit ${i} : touche pour choisir ${c.mode === 'tente' ? 'où planter la tente' : 'un refuge'}`))), x ? el('button', { type: 'button', class: 'rond', 'aria-label': `Ne plus imposer ${x.nom}`, onclick: () => poser(l.filter(y => y.n !== i), l, `Nuit ${i} : l’app choisit`) }, picto('fermer', 18)) : null); };
    const vus = maj.tout || total <= 5 ? total : Math.max(4, ...l.map(x => Math.min(total, x.n))); $('liste-nuits').replaceChildren(...Array.from({ length: Math.max(0, vus) }, (_, i) => ligne(i + 1)), ...(vus < total ? [el('li', {}, el('button', { type: 'button', class: 'plus-nuits', onclick: () => { maj.tout = true; maj(); } }, `Voir les ${total} nuits`))] : []));
    const pris = l.filter(x => x.n <= total).length; $('note-nuits').textContent = pris ? `L’itinéraire relie ${pris === total && pris > 1 ? 'ces endroits' : pris > 1 ? 'ces endroits et complète les autres nuits' : total > 1 ? 'cet endroit et complète les autres nuits' : 'cet endroit'}, avec plusieurs lignes possibles entre chacun.` : ''; $('note-nuits').hidden = !pris;
  }
  // Départ, nuits déjà choisies et arrivée, dans l'ordre : de quoi estimer les km de chaque côté.
  async function reperes(c) {
    const { depart, arrivee } = outils.bouts(), l = nuits().filter(x => x.n < c.jours && x.coord && x.n !== n), a = depart || (c.zone && await chercherLieu(c.zone).then(x => x.coord)); if (!a) throw new Error('Choisis d’abord ton départ : la liste part de là.');
    return [{ n: 0, coord: a, nom: 'le départ' }, ...l, ...(arrivee && distance(a, arrivee) > 800 ? [{ n: c.jours, coord: arrivee, nom: 'l’arrivée' }] : [])];
  }
  function cadre(r, c) { // zone où cette nuit peut tomber
    const a = [...r].filter(x => x.n < n).sort((x, y) => y.n - x.n)[0], b = [...r].filter(x => x.n > n).sort((x, y) => x.n - y.n)[0], jour = c.kmMax * 1.15 / 1.4; if (!b) return { centre: a.coord, rayon: Math.min(30, Math.max(8, (n - a.n) * jour)) };
    const f = (n - a.n) / (b.n - a.n); return { centre: a.coord.map((v, i) => v + (b.coord[i] - v) * f), rayon: Math.min(30, Math.max(12, jour, distance(a.coord, b.coord) / 2000 + 4)) };
  }
  function habiller(x, r, c) {
    const av = [...r].filter(q => q.n < n).sort((p, q) => q.n - p.n)[0], ap = [...r].filter(q => q.n > n).sort((p, q) => p.n - q.n)[0], de = q => (q.n === 0 ? 'le départ' : q.n === c.jours ? 'l’arrivée' : q.nom);
    const suite = (v, q, d, sens) => (v == null || !q ? null : d > 1 ? `${env(v)} par jour ${sens} ${de(q)}` : `${env(v)} ${sens} ${de(q)}`), t = [suite(x.avant, av, n - av.n, 'depuis'), ap ? suite(x.apres, ap, ap.n - n, 'jusqu’à') : x.apres != null ? `${env(x.apres)}${c.jours - n > 1 ? ' par jour' : ''} pour revenir au départ` : null].filter(Boolean).join(', puis ');
    return { ...x, detail: [TOITS[x.type], x.alt && `${nb(x.alt)} m`, x.places && `${x.places} places`].filter(Boolean).join(', '), trajet: t ? t[0].toUpperCase() + t.slice(1) : '', avis: x.avant > c.kmMax * 1.15 || x.apres > c.kmMax * 1.15 ? 'Plus long que tes km par jour' : x.avant != null && n - av.n === 1 && x.avant < c.kmMin * .6 ? 'Étape courte' : null };
  }
  async function ouvrir(i) {
    const moi = ++ouverte, c = outils.lire(), pris = nuits().find(x => x.n === i); n = i; liste = [];
    const champ = el('input', { type: 'search', id: 'chercher-lit', autocomplete: 'off', placeholder: 'Nom du refuge', 'aria-label': 'Chercher un refuge par son nom', enterkeyhint: 'search', oninput: () => { montrerListe(); lointain(); } }), zone = el('div', { id: 'lits' }, el('p', { class: 'note', role: 'status' }, 'Je cherche les refuges à portée…'));
    boite.replaceChildren(el('div', { class: 'tete-feuille' }, el('h2', { id: 't-dortoir' }, `Où dormir la nuit ${i} ?`), el('button', { type: 'button', class: 'rond', 'aria-label': 'Fermer', onclick: () => boite.close() }, picto('fermer'))), champ,
      el('div', { class: 'rang pleins' }, el('button', { type: 'button', class: 'second', id: 'lits-carte', onclick: versCarte }, 'Choisir sur la carte'), pris ? el('button', { type: 'button', class: 'second', onclick: () => { const l = nuits(); boite.close(); poser(l.filter(x => x.n !== i), l, `Nuit ${i} : l’app choisit`); } }, 'Laisser l’app choisir') : null), zone, el('p', { class: 'note' }, `Distances estimées à vol d’oiseau, puis allongées comme en montagne. Le vrai chemin est calculé à la recherche.${c.mode === 'tente' ? ' Près d’un refuge, l’app lit aussi la règle du lieu à ce moment-là.' : ''}`));
    if (!boite.open) boite.showModal();
    try {
      const r = await reperes(c); if (moi !== ouverte) return; const { centre, rayon } = cadre(r, c), types = MODES[c.mode], ici = l => l.filter(x => types.includes(x.type) && !x.gene && !(c.mode !== 'refuge' && x.sansTente) && distance(x.coord, centre) < rayon * 1150).map(x => (c.mode === 'tente' ? { ...enTente(x), regle: z?.tentes?.find(t => distance(t.coord, x.coord) < 60)?.regle } : x)), z = outils.zone();
      const dates = { personnes: c.personnes, date: c.date, n: i, hiver: c.saison === 'hiver' }, ranger = l => { liste = proposer(ici(l).map(x => ({ ...x, reserve: reserveSur(x, dates) })), i, { jours: c.jours, kmMin: c.kmMin, kmMax: c.kmMax, reperes: r, boucle: c.forme === 'boucle' }).map(x => habiller(x, r, c)); montrerListe(); if (surCarte) surLaCarte(); };
      const connus = z ? ici(z.lieux) : []; if (connus.length > 5 && distance(z.centre || centre, centre) + rayon * 700 < (z.rayonKm || 0) * 1000) return ranger(connus); if (connus.length) ranger(connus);
      const l = await litsAutour(centre, rayon); if (moi === ouverte) ranger(l);
    } catch (e) { if (moi === ouverte && !liste.length) zone.replaceChildren(el('p', { class: 'alerte' }, /Choisis d’abord/.test(e.message) ? e.message : 'La liste des refuges ne se charge pas pour le moment. Écris un nom, ou choisis un point sur la carte.')); }
  }
  const prendre = x => { const avant = nuits(), { liste: l, refus } = poserNuit(avant, n, x); if (refus) return dire(refus); if (boite.open) boite.close(); finCarte(); poser(l, avant, `Nuit ${n} : ${x.nom}`); };
  function montrerListe() {
    const z = $('lits'), t = $('chercher-lit')?.value.trim() || ''; if (!z) return; const l = t.length > 1 ? liste.map(x => [x, simple(x.nom).includes(simple(t)) ? 3 : ressemble(t, x.nom)]).filter(([, f]) => f > 1).sort((a, b) => b[1] - a[1] || a[0].k - b[0].k).map(([x]) => x) : liste, vus = l.slice(0, t ? 20 : 14), pris = nuits().find(x => x.n === n);
    z.replaceChildren(...(vus.length ? [el('ul', { class: 'lits' }, vus.map(x => el('li', {}, el('button', { type: 'button', 'aria-pressed': String(!!pris?.coord && distance(pris.coord, x.coord) < 60), onclick: () => prendre(x) }, picto(x.type === 'camping' || x.type === 'bivouac' ? 'camping' : 'refuge', 22), el('span', {}, el('strong', {}, x.nom), el('small', {}, x.detail), x.trajet ? el('small', {}, x.trajet) : null, x.reserve ? el('small', { class: 'reserve' }, `${x.reserve.replace(/^« [^»]+ » /, '').replace(/^: /, '').replace(/^./, y => y.toUpperCase())}.`) : null), x.bien && !x.reserve ? el('em', { class: 'bon' }, 'Dans tes km') : x.avis ? el('em', {}, x.avis) : null))))] : [el('p', { class: 'note' }, t ? `Rien à portée pour « ${t} ».` : 'Aucun refuge connu à portée. Augmente tes km par jour, ou choisis un point sur la carte.')]), el('div', { id: 'lits-loin' }));
  }
  // Un nom absent de la liste : on demande au service de lieux, sans insister.
  let minuterie = 0; function lointain() {
    clearTimeout(minuterie); const t = $('chercher-lit').value.trim(), moi = ouverte; if (t.length < 3) return;
    minuterie = setTimeout(async () => { try { const c = outils.lire(), r = await reperes(c), { centre } = cadre(r, c), l = (await suggererPres(t, AbortSignal.timeout(6000), centre)).filter(x => ['refuge', 'village', 'lieu'].includes(x.type) && !liste.some(y => distance(y.coord, x.coord) < 400)).slice(0, 4), z = $('lits-loin'); if (moi !== ouverte || $('chercher-lit')?.value.trim() !== t || !z || !l.length) return;
      z.replaceChildren(el('h3', {}, 'Autres lieux'), el('ul', { class: 'lits' }, l.map(x => el('li', {}, el('button', { type: 'button', onclick: () => prendre({ ...x, type: x.type === 'lieu' ? 'point' : x.type }) }, picto(x.type === 'refuge' ? 'refuge' : 'lieu', 22), el('span', {}, el('strong', {}, x.nom), el('small', {}, x.detail))))))); } catch { /* la liste déjà affichée suffit */ } }, 350);
  }
  // --- Sur la carte
  function surLaCarte() { montrerLits(liste.slice(0, 80), n, prendre); if (liste.length) { const b = liste.filter(x => x.bien).concat(liste.slice(0, 6)).slice(0, 30).map(x => [x.coord[1], x.coord[0]]); carte.fitBounds(b, { padding: [50, 90], maxZoom: 13, animate: false }); } }
  function versCarte() { surCarte = true; boite.close(); outils.pointer(n); plein(true); surLaCarte(); }
  function finCarte() { if (!surCarte) return; surCarte = false; montrerLits([], n, prendre); outils.finPointer(); }
  return { maj, ouvrir, prendre: x => prendre(x), finCarte, touche: (n0, lieu) => { n = n0; const pres = liste.filter(x => distance(x.coord, lieu.coord) < 300).sort((a, b) => distance(a.coord, lieu.coord) - distance(b.coord, lieu.coord))[0]; prendre(pres || { ...lieu, type: TOITS[lieu.type] ? lieu.type : 'point' }); },
    // « Dormir ici » depuis une fiche de refuge : laquelle des nuits ?
    laquelle(l, c, choisi) {
      const deja = lireNuits(c.nuits), fait = i => { const { liste: neuf, refus } = poserNuit(deja, i, l); if (refus) return dire(refus); boite.close(); choisi(ecrireNuits(neuf)); }; if (c.jours === 2) return fait(1); if (c.jours < 2) return dire('Un séjour d’un jour n’a pas de nuit : ajoute un jour dans la recherche'); ouverte++;
      boite.replaceChildren(el('div', { class: 'tete-feuille' }, el('h2', { id: 't-dortoir' }, `Dormir ici : ${l.nom}`), el('button', { type: 'button', class: 'rond', 'aria-label': 'Fermer', onclick: () => boite.close() }, picto('fermer'))), el('p', {}, 'Quelle nuit ?'), el('ul', { class: 'lits' }, Array.from({ length: c.jours - 1 }, (_, i) => { const x = deja.find(y => y.n === i + 1); return el('li', {}, el('button', { type: 'button', onclick: () => fait(i + 1) }, picto('lune', 22), el('span', {}, el('strong', {}, `Nuit ${i + 1}`), el('small', {}, x ? `Remplace ${x.nom}` : 'Pas encore choisie')))); }))); boite.showModal();
    } };
}
