// « Deux chemins, un seul refuge » à l'écran : la préparation en haut des étapes, puis les deux versions de chaque jour, et qui prend laquelle.
import { souligner } from './carte.js';
import { quiSuisJe } from './compte-vue.js';
import { AUTRE, conseil, duoDuJour, heuresPour, joursDoubles, lireChoix, mesChoix, possible, prepare, quiPrend, VERSIONS, versionDe } from './duo-garde.js';
import { heures } from './geo.js';
import { direMonChemin, surChemins } from './groupe-vue.js';
import { niveauJour } from './sections.js';
import { badge } from './sections-vue.js';
import { dire, el, km, nb, picto } from './ui.js';
const liste = l => (l.length > 1 ? `${l.slice(0, -1).join(', ')} et ${l.at(-1)}` : l[0]), COULEURS = { t: '#0b6fae', s: '#b3202f' };
const POURQUOI = { boucle: 'Départ et arrivée au même endroit : pas de second chemin ce jour-là.', carte: 'La carte a changé depuis cette recherche : relance-la pour avoir un second chemin ce jour-là.', seul: 'Un seul chemin ce jour-là : tout le groupe marche ensemble. Les autres lignes sont trop longues, trop semblables ou au-delà de ta difficulté.' };
// Deux boutons, un choix. Sert aussi sur la page « Démarrer ».
export const choixVersion = (t, i, choisir, plus = () => null) => el('div', { class: 'versions', role: 'group', 'aria-label': `Ton chemin le jour ${i + 1}` }, ['t', 's'].map(v => { const e = versionDe(t, i, v), mien = duoDuJour(t, i).mien === v;
  return el('button', { type: 'button', class: `version v-${v}`, 'data-version': `${i}${v}`, 'aria-pressed': String(mien), onclick: () => choisir(v) }, el('strong', {}, mien ? '✓ ' : '', VERSIONS[v]), el('span', {}, `${km(e.km)} km, ${nb(e.dplus)} m de montée`), el('span', {}, `${heures(e.heures)} de marche`), badge(niveauJour(e), ''), plus(v, e)); }));

// `versions` vient de main.js : { preparer(bouton), changer(jours, v), retirer() }.
export function duoSejour({ t, c, s, sauver, versCarte, versions }) {
  const rien = { tete: null, jours: t.etapes.map(() => null) }; if (!versions || !possible(t)) return rien;
  const numero = s.props.indexOf(t), dedans = () => !!s.groupe && !s.groupe.vote && s.groupe.i === numero, moi = () => quiSuisJe()?.uid || s.groupe?.chemins?.moi, gens = () => (dedans() ? s.groupe.chemins?.gens || [] : []), doubles = joursDoubles(t);
  // Mon choix part avec le séjour ouvert. S'il ne part pas, il reste sur ce téléphone, et c'est dit.
  const annoncer = async choix => { if (!dedans()) return; try { await direMonChemin(s.groupe.id, choix); } catch (e) { dire(`Choix gardé sur ton téléphone, mais ton groupe ne le voit pas encore. ${e.dit || ''}`.trim()); } };
  const choisir = (jours, v, foyer) => { const change = jours.filter(i => duoDuJour(t, i)?.mien !== v), choix = [...mesChoix(t)].map((x, i) => (jours.includes(i) && x !== '-' ? v : x)).join(''); if (change.length) versions.changer(change, v); annoncer(choix); if (change.length) document.querySelector(foyer)?.focus({ preventScroll: true }); };

  // --- En haut des étapes
  const tete = el('section', { class: 'bloc duo-tete', id: 'duo' }), b = el('button', { type: 'button', class: 'principal', id: 'preparer-duo', onclick: () => versions.preparer(b) }, doubles.length ? 'Compléter les jours changés' : 'Préparer les deux chemins');
  if (!prepare(t)) tete.append(el('h2', {}, 'Deux chemins, un seul refuge'), el('p', {}, 'Pas tous le même niveau ? Chaque jour, une version tranquille et une sportive. Vous vous retrouvez le soir au même endroit.'), el('div', { class: 'rang' }, b), s.groupe ? el('p', { class: 'note' }, 'Ton groupe existe déjà : chacun touche ce bouton sur son téléphone.') : c.personnes > 1 ? el('p', { class: 'note' }, 'Prépare-les avant de créer le groupe : chacun les recevra avec le séjour.') : '');
  else if (!doubles.length) tete.append(el('h2', {}, 'Un seul chemin par jour'), el('p', {}, 'Pas de seconde ligne assez différente avec tes critères. Augmente la distance par jour, ou essaie un autre séjour de la liste.'));
  else {
    const tout = v => doubles.every(i => duoDuJour(t, i).mien === v), bouton = (v, texte) => el('button', { type: 'button', 'data-tout': v, 'aria-pressed': String(tout(v)), onclick: () => choisir(doubles, v, `[data-tout="${v}"]`) }, texte), seuls = t.etapes.length - doubles.length;
    tete.append(el('h2', {}, 'Deux chemins, un seul refuge'), el('p', {}, seuls ? `Deux chemins ${doubles.length} jour${doubles.length > 1 ? 's' : ''} sur ${t.etapes.length}. ${seuls > 1 ? 'Les autres jours' : 'L’autre jour'}, vous marchez ensemble.` : 'Deux chemins chaque jour, et le même refuge le soir.'), el('div', { class: 'puces', role: 'group', 'aria-label': 'Ton chemin pour tout le séjour' }, bouton('t', 'Tranquille partout'), bouton('s', 'Sportive partout')), el('p', { class: 'note' }, 'Ou choisis jour par jour, plus bas. La carte, le GPX et l’activité suivent ton choix.'),
      el('details', { class: 'plus' }, el('summary', {}, 'Avant de vous séparer'), el('ul', {}, ['Au moins deux personnes, un téléphone chargé et la trace sur chaque chemin.', 'Convenez d’une heure d’arrivée au refuge, et de ce que vous faites si l’autre groupe n’est pas là.', `Les deux chemins respectent tes réglages, difficulté T${c.sac} au plus. « Tranquille » veut dire plus facile que l’autre, pas facile : regarde les alertes de chaque jour.`].map(x => el('li', {}, x))), el('button', { type: 'button', class: 'lien', id: 'retirer-duo', onclick: () => versions.retirer() }, 'Ne garder que mon chemin')));
  }

  // --- Dans chaque journée
  const jours = t.etapes.map(() => el('div', { class: 'duo-jour' })), remplir = i => {
    const x = duoDuJour(t, i); if (!x || !doubles.length) return; if (!x.autre) { jours[i].replaceChildren(el('p', { class: 'note' }, POURQUOI[x.raison] || POURQUOI.seul)); return; }
    const T = versionDe(t, i, 't'), S = versionDe(t, i, 's'), G = gens(), je = G.find(g => g.uid === moi()), avis = conseil(t, i, c, je?.rythme), ecart = S.heures - T.heures, { debut = 0, fin = 0, ou, retour } = x.ensemble || {}, foyer = jours[i].contains(document.activeElement) ? document.activeElement.dataset.version : null;
    const nom = g => (g.uid === moi() ? 'Toi' : g.prenom), autre = x.autre, attente = G.filter(g => !['t', 's'].includes(g.chemins?.[i]));
    const par = (v, e) => { const noms = v === x.mien ? x.parIci : autre.e.par, la = quiPrend(G, i, v); return el('span', { class: 'plus-version' }, noms?.length ? el('small', {}, `Par ${liste(noms)}`) : null, avis === v ? el('small', { class: 'conseil' }, 'Conseillée à ton allure') : null, la.length ? el('small', { class: 'gens' }, la.map(g => `${nom(g)}, environ ${heures(heuresPour(e, c, g.rythme))}`).join(' ; ')) : null); };
    const m = Math.round(ecart * 4) * 15, dit = m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60}` : ''}` : `${m} min`;
    const chemin = [debut > 300 ? `Ensemble sur ${km(debut / 1000)} km${ou ? `, jusqu’à ${ou}` : ''}` : 'Vous vous séparez dès le départ', fin > 300 ? `puis de nouveau sur les ${km(fin / 1000)} derniers km${retour ? `, à partir de ${retour}` : ''}` : `et vous vous retrouvez à l’arrivée, ${T.points.at(-1).nom}`].join(', ');
    jours[i].replaceChildren(...[el('h4', {}, 'Ton chemin ce jour-là'), choixVersion(t, i, v => choisir([i], v, `[data-version="${i}${v}"]`), par), el('p', { class: 'note' }, `${chemin}.${m ? ` À allure égale, la sportive prend environ ${dit} de plus : pour arriver ensemble, elle part plus tôt.` : ''}`),
      autre.perdus?.length ? el('p', { class: 'note' }, `La version ${VERSIONS[AUTRE[x.mien]].toLowerCase()} ne passe pas par ${liste(autre.perdus)}.`) : null, autre.e.alertes.length ? el('p', { class: 'note' }, `Sur la version ${VERSIONS[AUTRE[x.mien]].toLowerCase()} : ${autre.e.alertes.map(a => a.texte).join('. ')}.`) : null,
      G.length > 1 && attente.length ? el('p', { class: 'note' }, `Pas encore choisi : ${attente.map(nom).join(', ')}.`) : null,
      el('div', { class: 'rang' }, el('button', { type: 'button', class: 'second', 'data-comparer': i, onclick: () => versCarte(() => souligner(['t', 's'].map(v => ({ coords: versionDe(t, i, v).coords, couleur: COULEURS[v], tirets: v === 't' ? '2 11' : null, texte: `${VERSIONS[v]}${duoDuJour(t, i).mien === v ? ', ton chemin' : ''}` })))) }, 'Voir les deux sur la carte')), el('p', { class: 'note' }, 'Sur la carte : la tranquille en pointillés bleus, la sportive en trait rouge.')].filter(Boolean));
    if (foyer) jours[i].querySelector(`[data-version="${foyer}"]`)?.focus({ preventScroll: true });
  };
  const tous = () => jours.forEach((_, i) => remplir(i)); tous();
  // En direct : on ne redessine que si un choix a changé.
  surChemins((id, e) => {
    if (!dedans() || id !== s.groupe.id || !e.groupe || !e.membres.length || e.enLigne === false) return; const l = e.membres.map(({ uid, prenom, rythme, chemins }) => ({ uid, prenom, rythme, chemins: lireChoix(chemins) })).sort((a, b) => (a.uid < b.uid ? -1 : 1)), change = JSON.stringify(s.groupe.chemins?.gens) !== JSON.stringify(l);
    s.groupe.chemins = { quand: Date.now(), moi: quiSuisJe()?.uid, gens: l }; if (change) { sauver(); tous(); }
  });
  return { tete, jours };
}
