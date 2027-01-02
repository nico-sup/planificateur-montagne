// La rubrique « Sac » : le poids visé et estimé, ce qui se partage dans le groupe, puis la liste de chacun.
import { monProfil, quiSuisJe } from './compte-vue.js';
import { contexteSac } from './fiche.js';
import { porterAuGroupe, surSac } from './groupe-vue.js';
import { avis, comparer, lireMateriel, nomComplet, nomType, pourGroupe, precision, TYPES } from './materiel.js';
import { allerMateriel, jeLAi } from './materiel-vue.js';
import { aChercher } from './pret.js';
import { pretVisible } from './pret-vue.js';
import { conseils } from './profil.js';
import { ACTIVITES, activiteDe, activitesDe, direPoids, ecrirePrises, enSaison, limiteSaison, lirePrises, preparer, raisons } from './sac.js';
import { ajouterObjet, direCeQueJai } from './sac-groupe-vue.js';
import { dessin } from './dessins.js';
import { aRepondu, ecrirePlus, equilibrer, lirePlus, listeCommune, MAX_PLUS, nouveauRepere, poidsDe, proposer, sansPerdus } from './sac-groupe.js';
import { age } from './groupe.js';
import { $, dire, el, picto } from './ui.js';
const bloc = (titre, ...x) => el('section', { class: 'bloc' }, el('h2', {}, titre), ...x), kilos = g => `${(g / 1000).toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} kg`;

export function ongletSac({ t, f, c, s, sauver, groupe, allerAuSac }) {
  const mien = activiteDe(c), laSaison = c.saison === 'hiver' ? 'hiver' : 'ete', boite = el('div', { class: 'pan' }), numero = s.props.indexOf(t), coches = (s.coches ||= {}), pourMoi = conseils(monProfil() || {}); let envoi = false, direct = false, filtre = '', essaye = null, deplie = null;
  const choisie = () => (enSaison(f.sac, laSaison) ? f.sac : mien), dedans = () => !!s.groupe && s.groupe.i === numero, gens = () => (dedans() ? s.groupe.sac?.gens || [] : []);
  const coche = o => { const k = `${t.nom}|sac|${o.id}`; return el('input', { type: 'checkbox', checked: !!coches[k], onchange: ev => { if (ev.target.checked) coches[k] = 1; else delete coches[k]; sauver(); } }); };
  const nomDe = o => (o.n > 1 ? `${o.nom} (il en faut ${o.n})` : o.nom);
  // `m` : mon matériel comparé à ce sac. Un objet que j'ai est montré avec son nom et son vrai poids.
  let m = { ai: {}, manque: [], ecart: 0 };
  const ligne = o => { const l = m.ai[o.id], g = l && !o.commun && l[0].g ? l[0].g : o.g * o.n; return el('li', {}, el('label', {}, dessin(o.id), coche(o), el('span', {}, nomDe(o), l ? el('small', { class: 'mien-sac' }, `Tu l’as${l.some(precision) ? ` : ${(o.n > 1 ? l : l.slice(0, 1)).map(nomComplet).join(' ou ')}` : ''}. ${avis(o, l[0])}`.trim()) : o.allege ? el('small', { class: 'allege' }, 'Allégé pour tenir le poids') : null), o.g && !o.soi ? el('span', { class: 'gr' }, direPoids(g)) : null), l?.length > 1 && o.n === 1 ? lequel(o, l) : null); };
  // Plusieurs modèles du même objet : on propose les miens, le plus adapté d'abord. Le choix reste avec les cases du séjour, sous le seul repère de l'objet.
  const cleChoix = id => `${t.nom}|modele|${id}`, lequel = (o, l) => el('select', { class: 'lequel', 'aria-label': `Lequel prends-tu ? ${nomType(o.id, choisie())}`, onchange: ev => { coches[cleChoix(o.id)] = ev.target.value; sauver(); dessiner(); } }, l.map((x, i) => el('option', { value: x.id, selected: !i }, nomComplet(x))));
  // Ce que mon profil change à ce sac. En groupe, le matériel commun a déjà sa liste « À trouver ».
  function monMateriel(r, k, seul) {
    const vu = r.objets.filter(o => TYPES[o.id] && (seul || !o.commun)), manque = vu.filter(o => !m.ai[o.id]), n = vu.length - manque.length, b = (classe, texte) => el('button', { type: 'button', class: classe, id: 'vers-materiel', onclick: () => allerMateriel(lireMateriel().length ? null : k) }, texte);
    if (!lireMateriel().length) return el('section', { class: 'bloc', id: 'mon-sac' }, el('h2', {}, 'Ce que tu as déjà'), el('p', {}, 'Note ton matériel une fois dans ton profil : chaque sac te dira ce qu’il te manque.'), b('second', 'Noter mes affaires'));
    return el('section', { class: 'bloc', id: 'mon-sac' }, el('h2', {}, 'Ce que tu as déjà'), el('p', {}, manque.length ? `Tu as ${n} objet${n > 1 ? 's' : ''} sur ${vu.length}, d’après ton profil.` : 'Tu as tout ce qu’il faut, d’après ton profil.'), el('div', { class: 'jauge', 'aria-hidden': 'true' }, el('i', { style: `width:${n / Math.max(1, vu.length) * 100}%` })),
      manque.length ? el('details', { class: 'plus', open: deplie ?? manque.length < 7, ontoggle: ev => { deplie = ev.target.open; } }, el('summary', {}, `À trouver : ${manque.length} objet${manque.length > 1 ? 's' : ''}`), el('ul', { class: 'a-trouver' }, manque.map(o => el('li', {}, el('span', {}, o.nom), el('button', { type: 'button', class: 'second', 'aria-label': `Je l’ai : ${nomType(o.id, k)}`, onclick: () => jeLAi(o.id, k, dessiner) }, 'Je l’ai'))))) : null, pretVisible && aChercher(manque).length ? el('button', { type: 'button', class: 'second', id: 'vers-pret', onclick: () => $('o8').click() }, picto('aller-retour', 20), 'Emprunter près de chez toi') : null, b('second', 'Voir mes affaires'));
  }

  // Changer ma fiche dans le groupe. On n'affiche que ce que le serveur a accepté.
  const mienne = () => gens().find(p => p.uid === quiSuisJe()?.uid);
  async function noter(x) { if (envoi || !mienne()) throw Object.assign(new Error('occupé'), { dit: 'Un autre choix est en train de partir. Réessaie dans un instant.' }); envoi = true; dessiner(); try { await porterAuGroupe(s.groupe.id, x); const y = mienne(); if (y) Object.assign(y, x); sauver(); } finally { envoi = false; dessiner(); } }
  const tenter = async (x, fait) => { try { await noter(x); fait?.(); } catch (e) { dire(e.dit || 'Ton choix n’est pas parti. Réessaie.'); } };
  // Prendre ou laisser un objet, ou plusieurs d'un coup : { te: 1, ph: 1 }.
  function porter(l, quoi) { const x = mienne(); if (!x) return; const p = sansPerdus(lirePrises(x.sac), l); for (const [id, d] of Object.entries(quoi)) p[id] = Math.max(0, (p[id] || 0) + d); return tenter({ sac: ecrirePrises(p) }); }
  function direMien(l) { const x = mienne(); if (x) direCeQueJai(l, sansPerdus(lirePrises(x.ai), l), async ai => { await noter({ ai: ecrirePrises(ai) }); dire('C’est noté, le groupe le voit'); }); }
  // Tant que je n'ai pas répondu pour ce groupe, mon profil parle pour moi. « ? » en tête : la question reste posée pour le reste. Une réponse donnée à la main n'est jamais changée.
  function completer() {
    const y = mienne(); if (!direct || envoi || !y || aRepondu(y)) return; const communs = preparer(mien, { ...contexteSac(t, c), personnes: Math.max(c.personnes || 1, gens().length) }).objets.filter(o => o.commun), avant = lirePrises(y.ai), x = Object.fromEntries(Object.entries(avant).filter(([id]) => !TYPES[id])), ai = `?${ecrirePrises({ ...x, ...pourGroupe(communs, lireMateriel()) })}`;
    if (ai === (y.ai || '?') || ai === essaye) return; essaye = ai; noter({ ai }).then(() => dire('Le groupe voit ce que tu as, d’après ton profil')).catch(() => {});
  }
  function ajouter(l) {
    const x = mienne(); if (!x) return; if (lirePlus(x.plus).length >= MAX_PLUS) return dire(`Tu as déjà ajouté ${MAX_PLUS} objets. Un autre membre peut ajouter la suite.`);
    ajouterObjet(async (o, jai) => { const y = mienne(); if (!y) return; const id = nouveauRepere([...listeCommune([], gens()).map(z => z.id), ...gens().flatMap(z => Object.keys({ ...lirePrises(z.sac), ...lirePrises(z.ai) }))]), ai = `${aRepondu(y) ? '' : '?'}${ecrirePrises({ ...sansPerdus(lirePrises(y.ai), l), [id]: o.n })}`; await noter({ plus: ecrirePlus([...lirePlus(y.plus), { id, ...o }]), ...(jai ? { ai } : {}) }); dire(`Ajouté : ${o.nom}`); });
  }
  function oter(o) { const x = mienne(); if (!x) return; const avant = { plus: x.plus }; tenter({ plus: ecrirePlus(lirePlus(x.plus).filter(y => y.id !== o.id)) }, () => dire(`Retiré de la liste : ${o.nom}`, 'Annuler', () => tenter(avant))); }
  function partage(r, l) {
    if (!l.length && !dedans()) return null; const G = gens();
    if (!dedans() || !G.length) return bloc('À partager', el('p', {}, r.personnes > 1 ? `Un seul pour tout le monde : à ${r.personnes}, chacun porte ${direPoids(r.part)} au lieu de ${direPoids(r.commun)}.` : 'Tu pars seul : tu portes tout.'), el('ul', { class: 'coches' }, r.objets.filter(o => o.commun).map(ligne)), groupe && !dedans() && r.personnes > 1 ? el('div', { class: 'rang' }, el('button', { type: 'button', class: 'second du-groupe', id: 'sac-groupe', onclick: groupe }, 'Partager la liste en groupe')) : dedans() ? el('p', { class: 'note', role: 'status' }, 'La répartition du groupe arrive dès que tu as du réseau.') : null);
    const moi = quiSuisJe()?.uid || s.groupe.sac.moi, nom = x => (x.uid === moi ? 'Toi' : x.prenom), liste = t => (t.length < 2 ? t.join('') : `${t.slice(0, -1).join(', ')} et ${t.at(-1)}`), de = uid => nom(G.find(x => x.uid === uid));
    const P = G.map(x => ({ ...x, prises: lirePrises(x.sac), a: lirePrises(x.ai) })), pris = o => P.reduce((a, x) => a + (x.prises[o.id] || 0), 0), reste = l.filter(o => pris(o) < o.n), je = P.find(x => x.uid === moi), peut = direct && !!je, bouge = { disabled: envoi || !peut };
    const idee = proposer(l, G), repondu = P.filter(aRepondu), attendus = P.filter(x => !aRepondu(x) && x.uid !== moi), detail = part => l.filter(o => part[o.id]).map(o => `${o.nom}${part[o.id] > 1 ? ` (${part[o.id]})` : ''}`).join(', '), mien = idee.parts[moi] || {}, maPart = Object.keys(mien).length, mieux = !reste.length && equilibrer(l, G);
    const combien = (x, n) => `${x.uid === moi ? 'toi' : x.prenom}${n > 1 ? ` (${n})` : ''}`;
    return el('section', { class: 'bloc sac-commun', id: 'sac-commun' }, el('h2', {}, picto('groupe', 24), 'Le sac du groupe'), el('p', { role: 'status' }, reste.length ? `Encore ${reste.length} objet${reste.length > 1 ? 's' : ''} à prendre. Tout le groupe voit qui porte quoi.` : 'Tout est pris : le groupe a ce qu’il faut.'), direct ? null : el('p', { class: 'note' }, `Répartition lue ${age(Date.now() - s.groupe.sac.quand)}. Il faut du réseau pour la changer.`),
      el('div', { class: 'rang' }, el('button', { type: 'button', class: je && aRepondu(je) ? 'second' : 'principal', id: 'jai', ...bouge, onclick: () => direMien(l) }, je && aRepondu(je) ? 'Changer ce que j’ai' : 'Dire ce que j’ai'), el('button', { type: 'button', class: 'second', id: 'ajouter-objet', ...bouge, onclick: () => ajouter(l) }, 'Ajouter un objet')),
      repondu.length && attendus.length ? el('p', { class: 'note' }, `Pas encore de réponse : ${liste(attendus.map(nom))}.`) : null,
      idee.reste ? el('div', { class: 'proposition-sac', id: 'proposition-sac' }, el('h3', {}, 'Qui prend quoi ? Une idée'), el('p', {}, 'L’app répartit ce que vous avez, pour que chacun porte à peu près le même poids commun.'),
        el('ul', {}, P.map(x => { const p = idee.parts[x.uid] || {}; return el('li', {}, el('strong', {}, nom(x)), el('span', {}, detail(p) || 'Rien de plus'), el('small', {}, `En tout ${direPoids0(poidsDe(x.prises, l) + poidsDe(p, l))}`)); })),
        maPart ? el('button', { type: 'button', class: 'principal', id: 'ma-part', ...bouge, onclick: () => porter(l, mien) }, 'Je prends ma part') : el('p', { class: 'note' }, 'Rien de plus pour toi. Les autres acceptent leur part sur leur téléphone.')) : null,
      repondu.length && idee.manque.length ? el('p', { class: 'avis', id: 'a-trouver' }, el('strong', {}, 'À trouver'), el('span', {}, `${attendus.length || !aRepondu(je || {}) ? 'Personne n’a encore dit avoir' : 'Personne n’a'} : ${idee.manque.map(o => `${o.nom}${o.n > 1 ? ` (${o.n})` : ''}`).join(', ')}.`)) : null,
      mieux ? el('p', { class: 'note', id: 'equilibre' }, `Pour équilibrer, « ${mieux.o.nom} » peut passer de ${mieux.de === moi ? 'ton sac' : `chez ${de(mieux.de)}`} à ${mieux.a === moi ? 'toi' : de(mieux.a)}.`) : null,
      el('div', { class: 'puces tris filtre-sac', role: 'group', 'aria-label': 'Voir le sac de' }, [['', 'Tout'], ...P.map(x => [x.uid, `${nom(x)} : ${direPoids0(poidsDe(x.prises, l))}`])].map(([u, m]) => el('button', { type: 'button', 'aria-pressed': String(u === filtre), onclick: () => { filtre = u; dessiner(); } }, m))),
      el('ul', { class: 'communs' }, l.map(o => { const n = pris(o), k = je?.prises[o.id] || 0, porteurs = P.filter(x => x.prises[o.id]), qui = liste(porteurs.map(x => combien(x, x.prises[o.id]))), chez = P.filter(x => x.a[o.id]);
        if (filtre && !porteurs.some(x => x.uid === filtre)) return null; return el('li', { class: n >= o.n ? 'pris' : null }, dessin(o.id), el('div', {}, el('strong', {}, o.nom), el('small', {}, `${direPoids(o.g)}${o.n > 1 ? ` pièce, ${n} pris sur ${o.n}` : ''}. ${qui ? `Porté par ${qui}` : 'Personne pour l’instant'}`), chez.length && !(n >= o.n && porteurs.every(x => x.a[o.id] >= x.prises[o.id])) ? el('small', {}, `Qui l’a : ${liste(chez.map(x => combien(x, x.a[o.id])))}`) : null, o.par ? el('small', {}, `Ajouté par ${o.par === moi ? 'toi' : de(o.par)}`) : null), el('span', { class: 'gestes' }, o.par === moi && !n ? el('button', { type: 'button', class: 'second', ...bouge, 'aria-label': `Retirer de la liste : ${o.nom}`, onclick: () => oter(o) }, 'Retirer') : null, k ? el('button', { type: 'button', class: 'second', ...bouge, 'aria-label': `Laisser : ${o.nom}`, onclick: () => porter(l, { [o.id]: -1 }) }, 'Laisser') : null, n < o.n ? el('button', { type: 'button', class: idee.reste || !aRepondu(je || {}) ? 'second' : 'principal', ...bouge, 'aria-label': `Je le prends : ${o.nom}`, onclick: () => porter(l, { [o.id]: 1 }) }, k ? 'Un de plus' : 'Je prends') : null)); }).filter(Boolean)), filtre && !Object.keys(P.find(x => x.uid === filtre)?.prises || {}).length ? el('p', { class: 'note' }, 'Rien de commun dans ce sac pour l’instant.') : null);
  }
  // Le même résumé en tête du séjour et dans la feuille du groupe : ce qui reste à prendre, et ce que je porte.
  function resume(G) {
    if (!dedans() || G.length < 2) return null; const l = listeCommune(objets, G), moi = quiSuisJe()?.uid || s.groupe.sac?.moi, je = G.find(x => x.uid === moi), mien = lirePrises(je?.sac), pris = o => Math.min(o.n, G.reduce((a, x) => a + (lirePrises(x.sac)[o.id] || 0), 0)), reste = l.filter(o => pris(o) < o.n), total = l.reduce((a, o) => a + o.n, 0), porte = l.filter(o => mien[o.id]), noms = q => (q.length > 4 ? `${q.slice(0, 3).map(o => o.nom).join(', ')} et ${q.length - 3} autres` : q.map(o => o.nom).join(', ')); if (!l.length) return null;
    return [el('p', { class: 'etat-sac' }, reste.length ? `Il reste ${reste.length} objet${reste.length > 1 ? 's' : ''} à prendre` : 'Tout est pris'), el('div', { class: 'jauge', 'aria-hidden': 'true' }, el('i', { style: `width:${Math.round(l.reduce((a, o) => a + pris(o), 0) / total * 100)}%` })), reste.length ? el('p', {}, `${noms(reste)}.`) : null, el('p', {}, porte.length ? `Tu portes : ${noms(porte)}, ${direPoids(poidsDe(mien, l))}.` : je && !aRepondu(je) ? 'Tu n’as pas encore dit ce que tu as.' : 'Tu ne portes rien de commun pour l’instant.')].filter(Boolean);
  }
  let objets = []; const carte = el('section', { class: 'carte-sac du-groupe', id: 'carte-sac', 'aria-labelledby': 't-carte-sac', hidden: true });
  function majCarte() { const x = resume(gens()); carte.hidden = !x; if (x) carte.replaceChildren(el('h2', { id: 't-carte-sac' }, picto('sac', 24), 'Le sac du groupe'), ...x, el('button', { type: 'button', class: 'principal', id: 'ouvrir-sac-groupe', onclick: allerAuSac }, 'Voir qui porte quoi')); }
  const direPoids0 = g => (g ? direPoids(g) : 'rien');
  function dessiner() {
    const k = choisie(), G = gens(), x = { ...contexteSac(t, c), personnes: Math.max(c.personnes || 1, G.length) }, r = preparer(k, x), l = listeCommune(objets = r.objets, G), moi = quiSuisJe()?.uid || s.groupe?.sac?.moi, porte = poidsDe(lirePrises(G.find(p => p.uid === moi)?.sac), l), choisi = G.some(p => Object.keys(lirePrises(p.sac)).length); m = comparer(r.objets, lireMateriel(), k, Object.fromEntries(r.objets.map(o => [o.id, coches[cleChoix(o.id)]]))); const total = r.propre + m.ecart + (choisi ? porte : r.part), trop = total - r.cible, cats = [...new Set(r.objets.filter(o => !o.commun).map(o => o.cat))];
    const foyer = boite.contains(document.activeElement) ? document.activeElement.getAttribute('aria-label') || document.activeElement.dataset.activite : null;
    boite.replaceChildren(...[el('h2', { class: 'cache' }, 'Le sac'), el('div', { class: 'puces tris', role: 'group', 'aria-label': 'Type de séjour' }, activitesDe(laSaison).map(q => [q, ACTIVITES[q]]).map(([q, a]) => el('button', { type: 'button', 'data-activite': q, 'aria-pressed': String(q === k), onclick: () => { f.sac = q; sauver(); dessiner(); } }, a.nom))), limiteSaison(k, laSaison) ? el('p', { class: 'note' }, limiteSaison(k, laSaison)) : null, dedans() && G.length ? partage(r, l) : null,
      el('section', { class: `poids-sac${trop > 50 ? ' trop' : ''}`, id: 'poids-sac' }, el('h2', {}, 'Ton sac'), el('p', { class: 'grand' }, el('strong', {}, kilos(total)), el('span', {}, `pour ${kilos(r.cible)} au plus`)), el('div', { class: 'jauge', 'aria-hidden': 'true' }, el('i', { style: `width:${Math.min(100, total / r.cible * 100).toFixed(0)}%` })), el('p', {}, r.regle), trop > 50 ? el('p', { class: 'alerte' }, `Encore ${direPoids(trop)} de trop. ${r.part && r.personnes > 1 ? 'Répartis mieux ce qui se partage, ou prévois' : 'Prévois'} un ravitaillement en route. Ne retire rien de ce qui te protège.`) : null,
        el('details', {}, el('summary', {}, 'Comment ce poids est calculé'), el('ul', { class: 'caractere' }, raisons(k, x).map(y => el('li', {}, y))), r.gain > 300 ? el('p', {}, `${kilos(r.gain)} de moins qu’avec du matériel classique.`) : null,  el('p', {}, 'Les poids sont estimés, avec l’eau et la nourriture, sans ce que tu portes sur toi. Pèse ton sac avant de partir.'), el('p', {}, 'L’app part du matériel qui convient au type de séjour. Si le sac dépasse la limite, elle allège d’abord ce qui fait gagner le plus. Elle n’allège jamais dans ce but ce qui te protège : veste, habits chauds, lampe, pharmacie, matériel technique.'), x.nuits && x.nuitAlt ? el('p', {}, 'La température de nuit est une moyenne d’après le mois et l’altitude. Regarde la météo avant de choisir ton couchage.') : null)),
      monMateriel(r, k, !(dedans() && G.length)), dedans() && G.length ? null : partage(r, l), pourMoi.length ? bloc('Pour toi', el('ul', {}, pourMoi.map(y => el('li', {}, y)))) : null,
      el('div', { class: 'listes' }, cats.map(q => el('div', {}, el('h3', {}, q), el('ul', { class: 'coches' }, r.objets.filter(o => o.cat === q && !o.commun).map(ligne))))),
      r.laisse.length ? bloc('Laisse à la maison', el('ul', {}, r.laisse.map(y => el('li', {}, y)))) : null,
      f.parIA && f.materiel?.length ? el('details', { class: 'plus' }, el('summary', {}, 'Les conseils de l’IA pour ce séjour'), f.materiel.map(m => el('div', {}, el('h3', {}, m.nom), el('ul', {}, m.objets.map(o => el('li', {}, o)))))) : null].filter(Boolean));
    majCarte(); if (foyer) [...boite.querySelectorAll('button,.lequel')].find(b => !b.disabled && (b.getAttribute('aria-label') === foyer || b.dataset.activite === foyer))?.focus({ preventScroll: true });
  }
  dessiner();
  // En direct : on ne redessine que si la répartition a changé, pour ne pas bouger la page sous le doigt.
  surSac((id, e) => {
    if (!dedans() || id !== s.groupe.id) { if (direct || boite.querySelector('#sac-commun') || dedans()) { direct = false; dessiner(); } return; }
    if (!e.groupe || !e.membres.length) { if (direct) { direct = false; dessiner(); } return; }
    const l = e.membres.map(m => ({ uid: m.uid, prenom: m.prenom, sac: m.sac || '', ai: m.ai ?? null, plus: m.plus || '' })).sort((a, b) => (a.uid < b.uid ? -1 : 1)), avant = s.groupe.sac, change = JSON.stringify(avant?.gens) !== JSON.stringify(l), relie = e.enLigne !== false; if (relie) s.groupe.sac = { quand: Date.now(), moi: quiSuisJe()?.uid, gens: l };
    if (change && relie) sauver(); if ((change && relie) || relie !== direct) { direct = relie; dessiner(); } completer();
  }, resume);
  return Object.assign(boite, { carte, objets: () => objets });
}
