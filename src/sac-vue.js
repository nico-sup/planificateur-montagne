// La rubrique « Sac » : le poids visé et estimé, ce qui se partage dans le groupe, puis la liste de chacun.
import { monProfil, quiSuisJe } from './compte-vue.js';
import { contexteSac } from './fiche.js';
import { porterAuGroupe, surSac } from './groupe-vue.js';
import { conseils } from './profil.js';
import { ACTIVITES, activiteDe, direPoids, ecrirePrises, LIMITES, lirePrises, preparer, raisons } from './sac.js';
import { age } from './groupe.js';
import { dire, el } from './ui.js';
const bloc = (titre, ...x) => el('section', { class: 'bloc' }, el('h2', {}, titre), ...x), kilos = g => `${(g / 1000).toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} kg`;

export function ongletSac({ t, f, c, s, sauver, groupe }) {
  const mien = activiteDe(c), boite = el('div', { class: 'pan' }), numero = s.props.indexOf(t), coches = (s.coches ||= {}), pourMoi = conseils(monProfil() || {}); let envoi = false, direct = false;
  const choisie = () => (ACTIVITES[f.sac] && ACTIVITES[f.sac].saison === ACTIVITES[mien].saison ? f.sac : mien), dedans = () => !!s.groupe && s.groupe.i === numero, gens = () => (dedans() ? s.groupe.sac?.gens || [] : []);
  const coche = o => { const k = `${t.nom}|sac|${o.id}`; return el('input', { type: 'checkbox', checked: !!coches[k], onchange: ev => { if (ev.target.checked) coches[k] = 1; else delete coches[k]; sauver(); } }); };
  const nomDe = o => (o.n > 1 ? `${o.nom} (il en faut ${o.n})` : o.nom);
  const ligne = o => el('li', {}, el('label', {}, coche(o), el('span', {}, nomDe(o), o.allege ? el('small', { class: 'allege' }, 'Allégé pour tenir le poids') : null), o.g && !o.soi ? el('span', { class: 'gr' }, direPoids(o.g * o.n)) : null));

  // Prendre ou laisser un objet commun. On n'affiche que ce que le serveur a accepté.
  async function porter(o, d) {
    if (envoi) return; const moi = quiSuisJe()?.uid, x = gens().find(p => p.uid === moi); if (!x) return; const l = lirePrises(x.sac), n = (l[o.id] || 0) + d; if (n > 0) l[o.id] = n; else delete l[o.id];
    envoi = true; dessiner(); try { const sac = ecrirePrises(l); await porterAuGroupe(s.groupe.id, sac); const y = gens().find(p => p.uid === moi); if (y) y.sac = sac; sauver(); } catch (e) { dire(e.dit || 'Ton choix n’est pas parti. Réessaie.'); } finally { envoi = false; dessiner(); }
  }
  function partage(r) {
    const l = r.objets.filter(o => o.commun); if (!l.length) return null; const G = gens();
    if (!dedans() || !G.length) return bloc('À partager', el('p', {}, r.personnes > 1 ? `Un seul pour tout le monde : à ${r.personnes}, chacun porte ${direPoids(r.part)} au lieu de ${direPoids(r.commun)}.` : 'Tu pars seul : tu portes tout.'), el('ul', { class: 'coches' }, l.map(ligne)), groupe && !dedans() && r.personnes > 1 ? el('div', { class: 'rang' }, el('button', { type: 'button', class: 'second du-groupe', id: 'sac-groupe', onclick: groupe }, 'Partager la liste en groupe')) : dedans() ? el('p', { class: 'note', role: 'status' }, 'La répartition du groupe arrive dès que tu as du réseau.') : null);
    const moi = quiSuisJe()?.uid || s.groupe.sac.moi, P = G.map(x => ({ ...x, prises: lirePrises(x.sac) })), pris = o => P.reduce((a, x) => a + (x.prises[o.id] || 0), 0), reste = l.filter(o => pris(o) < o.n), peut = direct && P.some(x => x.uid === moi);
    return el('section', { class: 'bloc sac-commun', id: 'sac-commun' }, el('h2', {}, 'À partager'), el('p', { role: 'status' }, reste.length ? `Encore ${reste.length} objet${reste.length > 1 ? 's' : ''} à prendre. Tout le groupe voit qui porte quoi.` : 'Tout est pris : le groupe a ce qu’il faut.'), direct ? null : el('p', { class: 'note' }, `Répartition lue ${age(Date.now() - s.groupe.sac.quand)}. Il faut du réseau pour la changer.`),
      el('ul', { class: 'communs' }, l.map(o => { const n = pris(o), je = P.find(x => x.uid === moi)?.prises[o.id] || 0, qui = P.filter(x => x.prises[o.id]).map(x => `${x.uid === moi ? 'Toi' : x.prenom}${x.prises[o.id] > 1 ? ` (${x.prises[o.id]})` : ''}`).join(', ');
        return el('li', { class: n >= o.n ? 'pris' : null }, el('div', {}, el('strong', {}, o.nom), el('small', {}, `${direPoids(o.g)}${o.n > 1 ? ` pièce, ${n} pris sur ${o.n}` : ''}. ${qui || 'Personne pour l’instant'}`)), el('span', { class: 'gestes' }, je ? el('button', { type: 'button', class: 'second', disabled: envoi || !peut, 'aria-label': `Laisser : ${o.nom}`, onclick: () => porter(o, -1) }, 'Laisser') : null, n < o.n ? el('button', { type: 'button', class: 'principal', disabled: envoi || !peut, 'aria-label': `Je le prends : ${o.nom}`, onclick: () => porter(o, 1) }, je ? 'Un de plus' : 'Je prends') : null)); })),
      el('ul', { class: 'caractere' }, P.map(x => el('li', {}, `${x.uid === moi ? 'Toi' : x.prenom} : ${direPoids0(l.reduce((a, o) => a + (x.prises[o.id] || 0) * o.g, 0))}`))));
  }
  const direPoids0 = g => (g ? direPoids(g) : 'rien');
  function dessiner() {
    const k = choisie(), G = gens(), x = { ...contexteSac(t, c), personnes: Math.max(c.personnes || 1, G.length) }, r = preparer(k, x), moi = quiSuisJe()?.uid || s.groupe?.sac?.moi, mes = lirePrises(G.find(p => p.uid === moi)?.sac), porte = r.objets.filter(o => o.commun).reduce((a, o) => a + (mes[o.id] || 0) * o.g, 0), choisi = G.some(p => Object.keys(lirePrises(p.sac)).length), total = r.propre + (choisi ? porte : r.part), trop = total - r.cible, cats = [...new Set(r.objets.filter(o => !o.commun).map(o => o.cat))];
    const foyer = boite.contains(document.activeElement) ? document.activeElement.getAttribute('aria-label') || document.activeElement.dataset.activite : null;
    boite.replaceChildren(...[el('h2', { class: 'cache' }, 'Le sac'), el('div', { class: 'puces tris', role: 'group', 'aria-label': 'Type de séjour' }, Object.entries(ACTIVITES).filter(([, a]) => a.saison === ACTIVITES[mien].saison).map(([q, a]) => el('button', { type: 'button', 'data-activite': q, 'aria-pressed': String(q === k), onclick: () => { f.sac = q; sauver(); dessiner(); } }, a.nom))), LIMITES[k] ? el('p', { class: 'note' }, LIMITES[k]) : null,
      el('section', { class: `poids-sac${trop > 50 ? ' trop' : ''}`, id: 'poids-sac' }, el('h2', {}, 'Ton sac'), el('p', { class: 'grand' }, el('strong', {}, kilos(total)), el('span', {}, `pour ${kilos(r.cible)} au plus`)), el('div', { class: 'jauge', 'aria-hidden': 'true' }, el('i', { style: `width:${Math.min(100, total / r.cible * 100).toFixed(0)}%` })), el('p', {}, r.regle), r.gain > 300 ? el('p', {}, `${kilos(r.gain)} de moins qu’avec du matériel classique.`) : null, trop > 50 ? el('p', { class: 'alerte' }, `Encore ${direPoids(trop)} de trop. ${r.part && r.personnes > 1 ? 'Répartis mieux ce qui se partage, ou prévois' : 'Prévois'} un ravitaillement en route. Ne retire rien de ce qui te protège.`) : null,
        el('ul', { class: 'caractere' }, raisons(k, x).map(y => el('li', {}, y))),
        el('details', {}, el('summary', {}, 'Comment ce poids est calculé'), el('p', {}, 'Les poids sont estimés, avec l’eau et la nourriture, sans ce que tu portes sur toi. Pèse ton sac avant de partir.'), el('p', {}, 'L’app part du matériel qui convient au type de séjour. Si le sac dépasse la limite, elle allège d’abord ce qui fait gagner le plus. Elle n’allège jamais dans ce but ce qui te protège : veste, habits chauds, lampe, pharmacie, matériel technique.'), x.nuits && x.nuitAlt ? el('p', {}, 'La température de nuit est une moyenne d’après le mois et l’altitude. Regarde la météo avant de choisir ton couchage.') : null)),
      partage(r), pourMoi.length ? bloc('Pour toi', el('ul', {}, pourMoi.map(y => el('li', {}, y)))) : null,
      el('div', { class: 'listes' }, cats.map(q => el('div', {}, el('h3', {}, q), el('ul', { class: 'coches' }, r.objets.filter(o => o.cat === q && !o.commun).map(ligne))))),
      r.laisse.length ? bloc('Laisse à la maison', el('ul', {}, r.laisse.map(y => el('li', {}, y)))) : null,
      f.parIA && f.materiel?.length ? el('details', { class: 'plus' }, el('summary', {}, 'Les conseils de l’IA pour ce séjour'), f.materiel.map(m => el('div', {}, el('h3', {}, m.nom), el('ul', {}, m.objets.map(o => el('li', {}, o)))))) : null].filter(Boolean));
    if (foyer) [...boite.querySelectorAll('button')].find(b => !b.disabled && (b.getAttribute('aria-label') === foyer || b.dataset.activite === foyer))?.focus({ preventScroll: true });
  }
  dessiner();
  // En direct : on ne redessine que si la répartition a changé, pour ne pas bouger la page sous le doigt.
  surSac((id, e) => {
    if (!dedans() || id !== s.groupe.id) { if (direct || boite.querySelector('#sac-commun') || dedans()) { direct = false; dessiner(); } return; }
    if (!e.groupe || !e.membres.length) { if (direct) { direct = false; dessiner(); } return; }
    const l = e.membres.map(m => ({ uid: m.uid, prenom: m.prenom, sac: m.sac || '' })).sort((a, b) => (a.uid < b.uid ? -1 : 1)), avant = s.groupe.sac, change = JSON.stringify(avant?.gens) !== JSON.stringify(l), relie = e.enLigne !== false; if (relie) s.groupe.sac = { quand: Date.now(), moi: quiSuisJe()?.uid, gens: l };
    if (change && relie) sauver(); if ((change && relie) || relie !== direct) { direct = relie; dessiner(); }
  });
  return boite;
}
