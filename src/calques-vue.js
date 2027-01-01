// Le panneau « Calques » : un seul bouton, des noms simples, et l'ordre qui suit la saison. En hiver la neige d'abord, en été l'effort d'abord.
import { PENTES, PENTES_ETE } from './calques.js';
import { TEINTES } from './avalanche-carte.js';
import { $, el, picto } from './ui.js';
const large = matchMedia('(min-width:960px)');
// Un petit aperçu des couleurs devant chaque calque : la légende, avant même de l'allumer.
const bande = l => `linear-gradient(180deg,${l.map((c, i) => `${c} ${i * 100 / l.length}% ${(i + 1) * 100 / l.length}%`).join()})`, teintes = l => l.map(x => x[1]);
const CHOIX = {
  hiver: { avalanche: ['Risque d’avalanche', 'Le niveau du jour, massif par massif', TEINTES.slice(1)], pente: ['Pentes raides', 'En couleur dès 20°, prudence dès 30°', teintes(PENTES)], officielles: ['Pentes officielles', 'Plus précises, dès 30°, France et Suisse', teintes(PENTES).slice(1)] },
  ete: { pente: ['Pentes', 'Plus c’est foncé, plus ça grimpe', teintes(PENTES_ETE)] },
}; CHOIX.ete.avalanche = CHOIX.hiver.avalanche; CHOIX.ete.officielles = CHOIX.hiver.officielles;
export function panneauCalques({ actifs, basculer, possible }) {
  const panneau = $('fonds'), fonds = el('div', { class: 'groupe-calques' }, ...panneau.childNodes), titre = el('h2', {}), avant = el('div', { class: 'groupe-calques' }), apres = el('div', { class: 'groupe-calques' });
  const ouvrir = oui => { panneau.hidden = !oui; for (const b of boutons) b.setAttribute('aria-expanded', String(oui)); };
  const nombre = el('b', { class: 'nombre-calques', hidden: true }), pilule = el('button', { type: 'button', id: 'ouvrir-calques' }, picto('fond', 20), el('span', {}, 'Calques'), nombre), boutons = [pilule, $('ouvrir-fonds')];
  panneau.replaceChildren(el('div', { class: 'tete-calques' }, titre, el('button', { type: 'button', class: 'rond', id: 'fermer-calques', 'aria-label': 'Fermer', onclick: () => ouvrir(false) }, picto('fermer'))), avant, fonds, apres);
  panneau.setAttribute('role', 'group'); panneau.setAttribute('aria-label', 'Calques'); $('legende').after(pilule); $('ouvrir-fonds').setAttribute('aria-label', 'Calques et fond de carte');
  // Sur téléphone le panneau monte du bas de l'écran, par-dessus le menu : la carte reste visible au-dessus.
  const placer = () => (large.matches ? $('carte').parentNode : document.body).append(panneau); placer(); large.addEventListener('change', placer);
  addEventListener('keydown', e => { if (e.key === 'Escape' && !panneau.hidden) { ouvrir(false); boutons.find(b => b.checkVisibility())?.focus(); } });
  const lignes = (saison, l) => l.filter(possible).map(k => { const [n, s, c] = CHOIX[saison][k]; return el('button', { type: 'button', class: 'ligne-calque', role: 'switch', 'aria-checked': String(actifs.has(k)), 'data-partout': k, onclick: () => basculer(k) }, el('i', { style: `background:${bande(c)}`, 'aria-hidden': 'true' }), el('span', {}, el('strong', {}, n), el('small', {}, s)), el('span', { class: 'va-et-vient', 'aria-hidden': 'true' })); });
  return { ouvrir, ouvert: () => !panneau.hidden, boutons, maj(saison) {
    const foyer = panneau.contains(document.activeElement) && document.activeElement.dataset.partout, hiver = saison === 'hiver', n = ['pente', 'avalanche', 'officielles'].filter(k => actifs.has(k) && possible(k)).length;
    titre.textContent = hiver ? 'Calques d’hiver' : 'Calques d’été'; nombre.hidden = !n; nombre.textContent = n; pilule.classList.toggle('allume', n > 0); panneau.dataset.saison = saison;
    avant.replaceChildren(...lignes(saison, hiver ? ['avalanche', 'pente', 'officielles'] : ['pente'])); apres.replaceChildren(...(hiver ? [] : [el('p', {}, 'S’il reste de la neige'), ...lignes(saison, ['avalanche', 'officielles'])])); apres.hidden = hiver;
    if (foyer) panneau.querySelector(`[data-partout=${foyer}]`)?.focus();
  } };
}
