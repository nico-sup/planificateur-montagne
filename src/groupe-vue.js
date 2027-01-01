// Marcher en groupe : la feuille du groupe, et la page que les proches ouvrent avec leur lien, sans compte.
import { ordonner, jourDuCalendrier } from './depart.js';
import { dureeSejour } from './calendrier.js';
import { aujourdhui, ajouterJours } from './sejour.js';
import { cadre, collerLien, monProfil, ouvrirCompte, quiSuisJe, relireProfil, session, uidGarde } from './compte-vue.js';
import { allerA, cadrerTout, couleurDe, effacerGroupe, montrerGens, montrerTrace, repartir } from './groupe-carte.js';
import { age, allureGroupe, fraicheur, initiales, lienMembre, lienProches, lireTrace, sejourSain, SITE } from './groupe.js';
import { aPartager, carnetVote, depouiller, enOption, MAX_CHOIX, optionsSaines, resumeOption } from './vote.js';
import { natif, partagerTexte } from './natif.js';
import { dispo, enClair, serveur } from './nuage.js';
import { clore, commencer, jeRegarde, noterYeux, oublierPartage, partage, SANS_RESEAU } from './partage.js';
import { memoire, noterGens, partagerAvec } from './ensemble.js';
import { ouvrirProfil } from './public-vue.js';
import { estInvite, pseudoGarde } from './mien.js';
import { $, dire, ecrire, el, jourFr, km, nb, picto, web } from './ui.js';
let liens = {}, vie = null, versSac = null, direSac = null, versChemins = null, versGens = null, aRevoir = null; const site = () => (natif ? SITE : location.href.split('#')[0].split('?')[0]);
const clair = t => Object.assign(new Error(t), { clair: true });
// Ce qu'on peut dire d'une position, sans jamais laisser croire qu'elle est plus fraîche qu'elle ne l'est.
export function lignes(x, jours) {
  const f = fraicheur(x.quand), j = jours?.[x.jour], l = [x.etat === 'arrive' ? `Arrivée confirmée ${f.texte}` : f.etat === 'direct' ? `Position ${f.texte}` : `Dernière position connue ${f.texte}`];
  if (x.etat !== 'arrive' && f.etat !== 'direct' && x.recu - x.quand > 5 * 6e4 && Date.now() - x.recu < 15 * 6e4) l.push(`Son téléphone répond encore (${age(Date.now() - x.recu)}) : pause, ou GPS caché.`);
  if (!j && x.jour == null && x.km > 0) l.push(`${km(x.km)} km parcourus`); if (j && !x.hors) l.push(`Jour ${x.jour + 1}, km ${km(x.km)}${x.km > j.km + .3 ? '' : ` sur ${km(j.km)}`}, vers ${j.a}`); if (x.hors) l.push('À l’écart de la trace'); if (x.alt != null) l.push(`${nb(x.alt)} m d’altitude`); return l;
}
// Le sac du séjour affiché suit le groupe : qui porte le matériel commun.
export function surSac(f, resume = null) { versSac = f; direSac = resume; if (vie?.e && !vie.o) f(vie.id, vie.e); }
// Qui prend le chemin tranquille ou le sportif, jour par jour (src/duo-vue.js).
export function surChemins(f) { versChemins = f; if (vie?.e && !vie.o) f(vie.id, vie.e); }
// Où en est chacun, pour le panneau du guidage (src/ensemble-vue.js).
export function surGens(f) { versGens = f; }
export async function direMonChemin(id, choix) { try { await (await serveur()).groupe.choisirChemins(id, choix); } catch (e) { throw Object.assign(new Error('refus'), { dit: enClair(e) }); } }
// `x` : ce que je porte, ce que j'ai, les objets que j'ajoute. Seul ce qui est donné change.
export async function porterAuGroupe(id, x) { try { await (await serveur()).groupe.equiper(id, x); } catch (e) { throw Object.assign(new Error('refus'), { dit: enClair(e) }); } }
const plan = x => web(`https://maps.google.com/?q=${x.p[1].toFixed(5)},${x.p[0].toFixed(5)}`, 'Ouvrir dans Plans', 'lien');
// Le pseudo ouvre le profil visible de la personne. Un invité n'en a pas.
const voirPseudo = m => (m.pseudo ? el('button', { type: 'button', class: 'lien arobase voir-profil', translate: 'no', 'aria-label': `Profil de @${m.pseudo}`, onclick: () => ouvrirProfil(m.uid) }, `@${m.pseudo}`) : null);
// Dans la liste, le pseudo a déjà sa ligne : inutile de l'écrire deux fois.
const seulPrenom = m => (m.pseudo ? m.prenom.replace(` @${m.pseudo}`, '') : m.prenom);
// Qui invite : utile quand on connaît plusieurs Nicolas.
const deQui = () => (!estInvite() && pseudoGarde() ? `@${pseudoGarde()} t’invite. ` : '');
const personne = (nom, uid, x, jours, plus, p) => el('li', { class: 'membre' }, el('span', { class: `rond-nom${x && fraicheur(x.quand).etat !== 'ancien' ? '' : ' ancien'}`, style: x && fraicheur(x.quand).etat !== 'ancien' ? `background:${couleurDe(uid)}` : null, 'aria-hidden': 'true' }, initiales(nom)), el('div', {}, el('strong', {}, nom), p, ...(x ? lignes(x, jours) : ['Ne montre pas sa position']).map(t => el('small', {}, t)), el('div', { class: 'rang' }, x ? el('button', { type: 'button', class: 'lien', onclick: () => { $('groupe').close(); allerA(x); } }, 'Voir sur la carte') : null, x ? plan(x) : null, plus)));
// Un seul abonnement à la fois, coupé quand la page n'est plus regardée : ni batterie ni quota gaspillés.
function ecouter(id, vu, o) { quitterDirect(); const v = vie = { id, vu, o, e: null, arret: null }; const lancer = () => { if (vie !== v || v.arret || document.hidden) return; if (!o) jeRegarde(id); v.arret = () => {}; serveur().then(s => { if (vie !== v || document.hidden) { v.arret = null; return; } v.arret = s.groupe.suivre(id, e => { if (vie === v) { v.e = e; vu(e); } }, o); }, e => vu({ erreur: enClair(e), positions: [], membres: [], recues: false })); }; v.voir = () => { if (document.hidden) { jeRegarde(null); v.arret?.(); v.arret = null; } else lancer(); }; document.addEventListener('visibilitychange', v.voir); v.tic = setInterval(() => !document.hidden && vu(v.e || RIEN), 3e4); lancer(); }
const RIEN = { groupe: null, membres: [], positions: [], recues: false, enLigne: false };
export function quitterDirect() { aRevoir = null; if (!vie) return; const v = vie; vie = null; jeRegarde(null); v.arret?.(); clearInterval(v.tic); document.removeEventListener('visibilitychange', v.voir); effacerGroupe(); }

async function envoyerLien(texte) { try { const r = await partagerTexte(texte); if (r === 'copie') dire('Lien copié'); } catch { prompt('Copie ce lien :', texte); } }
const action = (b, faire) => async () => { b.disabled = true; try { await faire(); } catch (e) { dire(enClair(e)); } finally { b.disabled = false; } };
const bouton = (texte, classe, faire, id) => { const b = el('button', { type: 'button', class: classe, id }, texte); b.addEventListener('click', action(b, faire)); return b; };

// ---- La feuille du groupe ----
export async function ouvrirGroupe(s, i) {
  if (!quiSuisJe() || !monProfil()) return ouvrirCompte(() => ouvrirGroupe(s, i), 'Pour marcher en groupe, chacun entre avec son compte ou en invité. Tes proches, eux, te suivent avec un simple lien.');
  const d = $('groupe'); if (!s.groupe || (!s.groupe.vote && s.groupe.i !== i)) return creer(d, s, i); cadre(d, s.groupe.nom, el('p', { role: 'status' }, 'Lecture du groupe…')); if (!d.open) d.showModal(); suivreGroupe(s);
}
function creer(d, s, i) {
  const b = bouton('Créer le groupe', 'principal', async () => { const t = s.props[i], r = await (await serveur()).groupe.creer(aPartager(s, i)); s.groupe = { id: r.id, i, nom: t.nom, chef: true }; liens.sauver(s); await relireProfil(); ouvrirGroupe(s, i); }, 'creer-groupe');
  cadre(d, 'Partir en groupe', el('ul', {}, el('li', {}, 'Chacun reçoit ce séjour complet sur son téléphone : trace, plans B, refuges.'), el('li', {}, 'Vous vous répartissez la tente, la pharmacie et le reste, dans la rubrique « Sac ».'), el('li', {}, 'Vous vous voyez sur la carte pendant la marche.'), el('li', {}, 'Tes proches peuvent suivre avec un simple lien, si tu l’ouvres.')), el('p', { class: 'note' }, 'Personne ne voit ta position tant que tu ne l’as pas partagée toi-même.'), b, bouton('Vous hésitez ? Faire voter le groupe', 'second', async () => proposerVote(s, i), 'plutot-voter')); if (!d.open) d.showModal();
}
const sortie = (s, chef, deplie) => el('details', { class: 'plus fin-groupe', open: deplie }, el('summary', {}, chef ? 'Terminer le groupe' : 'Quitter le groupe'), el('p', {}, chef ? 'Toutes les positions et les liens s’effacent, pour tout le monde. Chacun garde le séjour sur son téléphone.' : 'Ta position s’efface. Tu gardes le séjour sur ton téléphone.'), bouton(chef ? 'Terminer pour tout le monde' : 'Quitter', 'danger', async () => { const id = s.groupe.id, G = (await serveur()).groupe; await (chef ? G.terminer(id) : G.quitter(id)); noterGens(id, null); if (partage()?.id === id) { oublierPartage(); liens.arreter(); } quitterDirect(); delete s.groupe; liens.sauver(s); versSac?.(null, {}); versChemins?.(null, {}); $('groupe').close(); dire(chef ? 'Groupe terminé, tout est effacé' : 'Tu as quitté le groupe'); }));
// Dessine la feuille si elle est ouverte, et le groupe sur la carte dans tous les cas.
export function suivreGroupe(s) { const id = s.groupe?.id; if (!id || !quiSuisJe()) return; const vu = e => { direGens(s, e); if (s.groupe?.vote && e.groupe) { if (e.groupe.vote) { if ($('groupe').open) dessinerVote(s, e); } else conclure(s, e.groupe); return; } noterEquipe(s, e); if ($('groupe').open) dessinerGroupe(s, e); versSac?.(id, e); versChemins?.(id, e); }; if (vie?.id === id && vie.e && !vie.o) { vie.vu = vu; vu(vie.e); } else { ecouter(id, vu); direGens(s, RIEN); } }
// Les points du groupe sur la carte. Tant que le serveur n'a rien dit, ce sont les derniers que ce téléphone a vus, avec leur âge.
function direGens(s, e) {
  const id = s.groupe.id, moi = uidGarde(); if (e.recues && e.erreur && !e.groupe) { noterGens(id, null); effacerGroupe(); return versGens?.(s, { gens: [], membres: [] }); } if (e.recues && partage()?.id === id) noterYeux(e.positions, moi); if (e.recues && e.groupe) noterGens(id, e);
  const m = e.recues ? null : memoire(id), l = (m || e).positions.filter(x => x.uid !== moi), membres = e.membres.length ? e.membres : memoire(id)?.membres || []; repartir([...membres, ...l].map(x => x.uid)); if (m || e.groupe) montrerGens(l, x => lignes(x, e.groupe?.jours || m?.jours)); versGens?.(s, { gens: l, membres: membres.filter(x => x.uid !== moi), enLigne: e.enLigne });
}
// Qui était là, pour les cartes de groupe. Quelqu'un qui part après la marche reste compté.
function noterEquipe(s, e) { const l = e.membres.map(m => m.uid).sort(); if (l.length < 2 || l.join() === s.equipe?.join() || (l.length <= (s.equipe?.length || 0) && (s.marche || s.fait))) return; s.equipe = l; liens.sauver(s); }
// Une activité sans itinéraire, à plusieurs : chacun sur la carte, sans séjour à ouvrir.
export async function suivreCourse(g, gens) { try { await session(); } catch { /* sans réseau : les derniers points reçus */ } if (liens.enMarche()?.groupe?.id !== g.id || document.body.dataset.vue !== 'libre') return; const s = { groupe: g, libre: true }; ecouter(g.id, e => { direGens(s, e); gens([uidGarde(), ...e.positions.map(x => x.uid)]); }); direGens(s, RIEN); }
let ouverts = new Set();
function dessinerGroupe(s, e) {
  const d = $('groupe'), id = s.groupe.id, moi = quiSuisJe()?.uid, g = e.groupe; if (e.erreur && !g) { cadre(d, s.groupe.nom, el('p', { class: 'alerte' }, e.erreur), bouton('Retirer ce groupe de mon téléphone', 'second', async () => { if (partage()?.id === id) oublierPartage(); delete s.groupe; liens.sauver(s); quitterDirect(); versSac?.(null, {}); versChemins?.(null, {}); d.close(); })); return; } if (!g) return;
  const chef = g.chef === moi, P = new Map(e.positions.map(x => [x.uid, x])), mien = partage(), actif = mien?.id === id, a = allureGroupe(e.membres), r = +s.criteres.rythme, seul = e.membres.length < 2, haut = d.scrollTop, deplie = !!d.querySelector('details.fin-groupe')?.open;
  const S = async () => (await serveur()).groupe, voirProches = el('input', { type: 'checkbox', id: 'aux-proches', checked: actif ? mien.proches : ouverts.has('proches') }); voirProches.addEventListener('change', action(voirProches, async () => { const oui = voirProches.checked; oui ? ouverts.add('proches') : ouverts.delete('proches'); if (actif) commencer({ ...mien, proches: oui }); try { if (P.has(moi)) await (await S()).montrerAuxProches(id, oui); } catch (x) { voirProches.checked = !oui; if (actif) commencer({ ...mien, proches: !oui }); throw x; } }));
  const partir = bouton(actif ? 'Reprendre le suivi' : 'Partager ma position', actif ? 'principal' : 'second', async () => { partagerAvec(s, { fin: g.fin, proches: voirProches.checked }); d.close(); liens.marcher(); }, 'partager-position'), lancer = seul || actif || liens.enMarche() ? null : bouton('Démarrer la journée ensemble', 'principal', async () => { d.close(); liens.demarrer(s); }, 'lancer-ensemble');
  // Seul, on invite d'abord. À plusieurs, on partage d'abord sa position.
  const maPosition = el('div', { class: 'bloc' }, el('h3', {}, 'Ma position'), el('p', {}, actif ? 'Elle est partagée tant que le suivi tourne.' : seul ? 'Elle n’est envoyée que pendant ta marche, et tu l’arrêtes quand tu veux.' : 'Démarrez ensemble : chacun voit le point des autres pendant la marche. Tu l’arrêtes quand tu veux.'), el('label', { class: 'case' }, voirProches, 'Mes proches la voient aussi'), voirProches.checked && !g.proches ? el('p', { class: 'note' }, chef ? 'Ouvre aussi le lien des proches, plus bas.' : 'Le lien des proches est fermé pour l’instant : la personne qui a créé le groupe peut l’ouvrir.') : null, el('div', { class: 'rang' }, lancer, partir, actif || P.has(moi) ? bouton('Cacher ma position', 'second', async () => { const su = actif ? await clore() : (await (await S()).effacer(id), true); liens.arreter(); dire(su ? 'Ta position n’est plus visible' : SANS_RESEAU); vie?.vu(vie.e); }) : null));
  const lesGens = el('div', { class: 'bloc' }, el('h3', {}, `Le groupe, ${e.membres.length} personne${e.membres.length > 1 ? 's' : ''}`), el('ul', { class: 'membres' }, e.membres.map(m => personne(m.uid === moi ? `${seulPrenom(m)} (toi)` : seulPrenom(m), m.uid, P.get(m.uid), g.jours, chef && m.uid !== moi ? bouton('Retirer', 'lien', async () => { await (await S()).retirer(id, m.uid); dire(g.proches ? `${m.prenom} n’est plus dans le groupe, mais connaît encore le lien des proches : coupe-le si besoin` : `${m.prenom} n’est plus dans le groupe`); }) : null, voirPseudo(m)))),
      a && r && a < r ? el('p', { class: 'note' }, `Allure du groupe : ${km(a)} km/h, celle de la personne la plus lente d’après les profils. Ce séjour est calculé à ${km(r)} km/h : compte environ ${Math.round((r / a - 1) * 100)} % de temps en plus.`, liens.chemins ? el('button', { type: 'button', class: 'lien', id: 'vers-chemins', onclick: () => { d.close(); liens.chemins(); } }, ' Prévoir deux chemins par jour') : null) : null,
      quiSuisJe()?.invite || pseudoGarde() ? null : el('p', { class: 'note' }, 'Tu n’as pas encore de pseudo. ', el('button', { type: 'button', class: 'lien', id: 'vers-pseudo', onclick: () => { d.close(); ouvrirCompte(); } }, 'Choisir mon pseudo')),
      bouton('Inviter quelqu’un', seul ? 'principal' : 'second', async () => envoyerLien(`${deQui()}On part ensemble : ${g.nom}. Ouvre ce lien pour rejoindre le groupe : ${lienMembre(id, ...await S().then(G => Promise.all([G.code(id), G.cle(id)])), site())}`), 'inviter'), pseudoGarde() && !estInvite() ? bouton('Inviter un ami', 'second', async () => { d.close(); liens.amis(id); }, 'inviter-ami') : null, el('p', { class: 'note' }, 'Ce lien fait entrer dans le groupe : ne l’envoie qu’à ceux qui marchent.'));
  const leSac = el('div', { class: 'bloc' }, el('h3', {}, 'Le sac du groupe'), ...(!seul && direSac?.(e.membres) || [el('p', {}, 'Chacun dit ce qu’il a, l’app propose qui porte quoi, et vous ajustez.')]), el('div', { class: 'rang' }, el('button', { type: 'button', class: 'second', id: 'voir-sac', onclick: () => { d.close(); liens.sac(); } }, 'Voir le sac')));
  cadre(d, g.nom, e.enLigne === false ? el('p', { class: 'alerte' }, 'Pas de réseau : voici ce que ton téléphone savait.') : null,
    ...(seul ? [lesGens, leSac, maPosition] : [leSac, maPosition, lesGens]),
    el('div', { class: 'bloc' }, el('h3', {}, 'Les proches'), el('p', {}, g.proches ? `Ceux qui ont le lien voient le parcours et les positions que chacun accepte de montrer, jusqu’au ${jourFr(new Date(g.fin).toISOString().slice(0, 10))}.` : 'Un lien pour suivre de la maison, sans compte. Il est fermé.'), el('div', { class: 'rang' }, g.proches ? bouton('Envoyer le lien aux proches', 'second', async () => envoyerLien(`Suis notre marche en direct, ${g.nom} : ${lienProches(id, await (await S()).cle(id), site())}`), 'lien-proches') : null, chef ? bouton(g.proches ? 'Couper le lien' : 'Ouvrir aux proches', g.proches ? 'second' : 'principal', async () => { await (await S()).ouvrirAuxProches(id, !g.proches); dire(g.proches ? 'Lien coupé : plus personne ne voit rien' : 'Lien ouvert'); }, 'ouvrir-proches') : null)),
    sortie(s, chef, deplie)); d.scrollTop = haut;
}

// ---- Le vote ----
const ditOption = o => `${o.jours} jour${o.jours > 1 ? 's' : ''}, ${km(o.km)} km, ${nb(o.dplus)} m de montée${o.date ? `, départ le ${jourFr(o.date)}` : ', sans date'}`;
// Le choix des séjours proposés : ceux de la recherche affichée d'abord, puis ceux des autres recherches gardées.
export async function proposerVote(s = null, i = null) {
  if (!quiSuisJe() || !monProfil()) return ouvrirCompte(() => proposerVote(s, i), 'Pour voter ensemble, chacun entre avec son compte ou en invité.');
  const d = $('groupe'), autres = (await liens.lister()).filter(x => x.id !== s?.id && !x.groupe?.vote), pris = [], suite = el('p', { class: 'note', role: 'status' }), cases = [];
  const maj = () => { suite.textContent = pris.length < 2 ? `Choisis ${pris.length ? 'encore un séjour, ou deux' : 'deux ou trois séjours'}.` : `${pris.length} séjours proposés.`; lancer.disabled = pris.length < 2; for (const b of cases) b.disabled = !b.checked && pris.length >= MAX_CHOIX; };
  const ligne = (x, k) => { const o = resumeOption(enOption(x, k)), b = el('input', { type: 'checkbox', checked: x === s && (k === i || s.props.length === 2) }), f = [x, k]; if (b.checked) pris.push(f); b.addEventListener('change', () => { if (b.checked) pris.push(f); else pris.splice(pris.indexOf(f), 1); maj(); }); cases.push(b); return el('li', {}, el('label', { class: 'case' }, b, el('span', {}, el('strong', {}, o.nom), el('small', {}, ditOption(o))))); }, liste = x => el('ul', { class: 'choix-vote' }, x.props.map((_, k) => ligne(x, k)));
  const lancer = bouton('Lancer le vote', 'principal', async () => { const options = pris.map(([x, k]) => enOption(x, k)), lieux = [...new Set(pris.map(([x]) => x.nom))], nom = `Vote : ${lieux.join(', ')}`.slice(0, 80), r = await (await serveur()).groupe.proposer(nom, options.map(({ refuges, ...x }) => x)), v = carnetVote(options, Date.now(), { id: r.id, nom, chef: true }); await liens.sauver(v); relireProfil().catch(() => {}); await ouvert(v); }, 'lancer-vote');
  cadre(d, 'Faire voter le groupe', el('p', {}, 'Propose deux ou trois séjours. Chacun vote depuis son téléphone, puis tu retiens celui du groupe.'), s ? liste(s) : null, autres.length ? el('details', { class: 'plus', open: !s }, el('summary', {}, s ? 'Ajouter un séjour d’une autre recherche' : 'Tes séjours'), ...autres.map(x => el('div', { class: 'bloc' }, el('h3', {}, x.nom), liste(x)))) : null, !s && !autres.length ? el('p', {}, 'Cherche d’abord un séjour : ses propositions apparaîtront ici.') : null, suite, lancer); maj(); if (!d.open) d.showModal(); d.scrollTop = 0;
}
// `enRetenue` : le choix est en route. Ce téléphone le voit avant le serveur, il attend donc la fin de l'envoi avant de relire le séjour.
let aRetenir = null, enRetenue = null;
function dessinerVote(s, e) {
  const d = $('groupe'), id = s.groupe.id, moi = quiSuisJe()?.uid, g = e.groupe, chef = g.chef === moi, seul = e.membres.length < 2, haut = d.scrollTop, deplie = !!d.querySelector('details.fin-groupe')?.open, foyer = document.activeElement?.dataset?.voix, { options } = g.vote, { voix, max, tete, reste } = depouiller(options, e.membres), mien = e.membres.find(m => m.uid === moi)?.vote, S = async () => (await serveur()).groupe, quiChef = e.membres.find(m => m.uid === g.chef)?.prenom || 'la personne qui a créé le vote', noms = l => l.map(m => (m.uid === moi ? 'toi' : m.prenom)).join(', ');
  const carte = (o, i) => { const b = bouton(mien === i ? '✓ Ton choix' : 'Voter', mien === i ? 'principal' : 'second', async () => { await (await S()).voter(id, mien === i ? null : i); dire(mien === i ? 'Vote retiré' : 'Vote enregistré'); }); b.setAttribute('aria-pressed', String(mien === i)); b.setAttribute('aria-label', mien === i ? `Retirer mon vote pour ${o.nom}` : `Voter pour ${o.nom}`); b.dataset.voix = i; const n = voix[i].length;
    return el('li', { class: `option-vote${tete.length === 1 && tete[0] === i ? ' en-tete' : ''}` }, el('strong', {}, o.nom), el('small', {}, ditOption(o)), el('div', { class: 'jauge', 'aria-hidden': 'true' }, el('i', { style: `width:${n / Math.max(1, e.membres.length) * 100}%` })), el('p', {}, n ? `${n} voix : ${noms(voix[i])}` : 'Aucune voix'), el('div', { class: 'rang' }, b, el('button', { type: 'button', class: 'second', 'aria-label': `Voir ${o.nom}`, onclick: () => { d.close(); liens.ouvrir(s.id, i); } }, 'Voir'))); };
  const retenir = i => bouton(`Retenir « ${options[i].nom} »`, tete[0] === i && tete.length === 1 ? 'principal' : 'second', async () => { aRetenir = i; dessinerVote(s, e); }), rang = options.map((_, i) => i).sort((a, b) => voix[b].length - voix[a].length);
  if (aRetenir != null && !options[aRetenir]) aRetenir = null;
  const fin = !chef ? el('p', { class: 'note' }, `${quiChef} retiendra le séjour. Il s’ouvrira ici.`) : aRetenir != null ? el('div', { class: 'avis' }, el('strong', {}, `Retenir « ${options[aRetenir].nom} » ?`), el('p', {}, 'Le vote s’arrête, et chacun reçoit ce séjour.'), el('div', { class: 'rang' }, bouton('Oui, le retenir', 'principal', async () => { const i = aRetenir; enRetenue = (await S()).retenir(id, aPartager({ ...s, ...s.choix[i] }, i)); try { await enRetenue; } finally { enRetenue = null; } aRetenir = null; }, 'confirmer-vote'), bouton('Pas encore', 'second', async () => { aRetenir = null; dessinerVote(s, e); }))) : el('div', { class: 'pile', id: 'retenir' }, rang.map(retenir));
  const lesGens = el('div', { class: 'bloc' }, el('h3', {}, `Le groupe, ${e.membres.length} personne${e.membres.length > 1 ? 's' : ''}`), el('ul', { class: 'membres' }, e.membres.map(m => el('li', { class: 'membre' }, el('span', { class: 'rond-nom', style: `background:${couleurDe(m.uid)}`, 'aria-hidden': 'true' }, initiales(m.prenom)), el('div', {}, el('strong', {}, m.uid === moi ? `${seulPrenom(m)} (toi)` : seulPrenom(m)), voirPseudo(m), el('small', {}, reste.includes(m) ? 'N’a pas encore voté' : 'A voté'), chef && m.uid !== moi ? el('div', { class: 'rang' }, bouton('Retirer', 'lien', async () => { await (await S()).retirer(id, m.uid); dire(`${m.prenom} n’est plus dans le groupe`); })) : null)))),
    bouton('Inviter à voter', seul ? 'principal' : 'second', async () => envoyerLien(`${deQui()}On choisit notre séjour ensemble. Ouvre ce lien pour voter : ${lienMembre(id, ...await S().then(G => Promise.all([G.code(id), G.cle(id)])), site())}`), 'inviter'), el('p', { class: 'note' }, 'Ce lien fait entrer dans le groupe : ne l’envoie qu’à ceux qui partent.'));
  const etatVote = seul ? 'Invite les autres : ils voteront depuis leur téléphone.' : tete.length > 1 && !reste.length ? `Tout le monde a voté, et c’est l’égalité. ${chef ? 'À toi' : `À ${quiChef}`} de trancher.` : !reste.length ? 'Tout le monde a voté.' : `${e.membres.length - reste.length} sur ${e.membres.length} ont voté.`;
  cadre(d, g.nom, e.enLigne === false ? el('p', { class: 'alerte' }, 'Pas de réseau : voici ce que ton téléphone savait.') : null, el('p', {}, 'Une voix par personne. Tu peux changer d’avis tant que le vote est ouvert.'), el('ul', { class: 'options-vote' }, options.map(carte)), el('p', { role: 'status', id: 'etat-vote' }, etatVote), seul ? null : el('div', { class: 'bloc' }, el('h3', {}, 'Le séjour du groupe'), fin), lesGens, sortie(s, chef, deplie)); d.scrollTop = haut; if (foyer) d.querySelector(`[data-voix="${foyer}"]`)?.focus({ preventScroll: true });
}
// Le vote est clos : le séjour retenu remplace les options sur ce téléphone.
let conclus = null;
async function conclure(s, g) {
  if (conclus === s.groupe.id) return; conclus = s.groupe.id; const d = $('groupe'), ouvre = d.open; if (ouvre) cadre(d, g.nom, el('p', { role: 'status' }, 'Le séjour est choisi. Il arrive…'));
  try { await enRetenue; const x = await (await serveur()).groupe.sejour(g.id); if (!sejourSain(x)) throw clair('Ce séjour est illisible. Demande un nouveau lien.'); const neuf = { ...aPartager(x, 0), id: s.id, ...(s.favori ? { favori: true } : {}), groupe: { id: g.id, i: 0, nom: g.nom, chef: g.chef === quiSuisJe()?.uid } }; await liens.remplacer(neuf); dire(`Séjour retenu : ${g.nom}`); if (d.open) { cadre(d, g.nom, el('p', { role: 'status' }, 'Lecture du groupe…')); suivreGroupe(neuf); } }
  catch (e) { if (d.open) cadre(d, g.nom, el('p', { class: 'alerte' }, enClair(e)), el('p', {}, 'Le vote est terminé, mais le séjour retenu n’est pas arrivé jusqu’ici.'), bouton('Réessayer', 'principal', () => conclure(s, g), 'reessayer')); } finally { conclus = null; }
}

// ---- Rejoindre ----
export async function rejoindre(l) {
  if (!quiSuisJe() || !monProfil()) return ouvrirCompte(() => rejoindre(l), 'On t’invite à rejoindre un groupe. Entre en invité ou avec ton compte, et le séjour s’ouvre.');
  const d = $('groupe'); cadre(d, 'Rejoindre le groupe', el('p', { role: 'status', id: 'attente-groupe' }, 'Un instant…')); const lent = setTimeout(() => { const a = $('attente-groupe'); if (a) a.textContent = 'Le séjour arrive. Ton réseau est lent, garde cette page ouverte…'; }, 7000); if (!d.open) d.showModal();
  try { const S = (await serveur()).groupe, deja = await liens.trouver(l.id); if (deja) return ouvert(deja); const g = await S.rejoindre(l.id, l.code, l.cle); if (g.libre) { ecrire(sessionStorage, 'pm-invitation', null); relireProfil().catch(() => {}); return proposerCourse(d, g); } const s = await S.sejour(l.id); if (optionsSaines(s)) { relireProfil().catch(() => {}); const vote = carnetVote(s.options, Date.now(), { id: l.id, nom: g.nom, chef: false }); await liens.sauver(vote); await ouvert(vote); return; } if (!sejourSain(s)) throw clair('Ce séjour est illisible. Demande un nouveau lien.'); relireProfil().catch(() => {}); const neuf = { ...aPartager(s, 0), id: Date.now(), groupe: { id: l.id, i: 0, nom: g.nom, chef: false } }; await liens.sauver(neuf); await ouvert(neuf); }
  catch (e) {
    if (e.code === 'permission-denied') ecrire(sessionStorage, 'pm-invitation', null);
    // Réseau : le lien est bon, on recommence d'ici. Sinon, c'est le lien qu'il faut changer.
    if (e.code === 'unavailable') cadre(d, 'Rejoindre le groupe', el('p', { class: 'alerte' }, 'Le séjour n’est pas arrivé jusqu’ici. Ton lien est toujours bon.'), el('p', {}, 'Vérifie que tu captes, puis réessaie.'), bouton('Réessayer', 'principal', () => rejoindre(l), 'reessayer'));
    else cadre(d, 'Rejoindre le groupe', el('p', { class: 'alerte' }, enClair(e)), el('p', {}, 'Le lien a peut-être changé. Demande-en un nouveau à la personne qui a créé le groupe.'));
  } finally { clearTimeout(lent); }
}
// Arrivé par un lien : rien ne part avant ce second appui.
function proposerCourse(d, g) { cadre(d, 'Partir ensemble', el('p', {}, el('strong', {}, g.nom)), el('p', {}, 'Ton activité démarre, et vous vous voyez sur la carte jusqu’à « Terminer ».'), bouton('Rejoindre et démarrer', 'principal', async () => { d.close(); liens.course(g.libre, { id: g.id, fin: g.fin }); }, 'rejoindre-course')); }
export const lienCourse = async id => { const G = (await serveur()).groupe, [code, cle] = await Promise.all([G.code(id), G.cle(id)]); return `${deQui()}On part ensemble, maintenant. Ouvre ce lien pour me voir sur la carte : ${lienMembre(id, code, cle, site())}`; };
// ---- La page « Groupes » et sa pastille ----
export function reperer(l, ec = null) {
  if (!dispo) return; const g = l.filter(s => s.groupe), n = g.length, b = $('nombre-groupes'); b.textContent = n; b.hidden = !n; $('ouvrir-groupes').hidden = false; $('ouvrir-groupes').setAttribute('aria-label', n ? `Mes groupes : ${n} en cours` : 'Mes groupes'); if (!$('vue-groupes').hidden) listerGroupes();
  // Sur l'accueil : le groupe du moment, ou le prochain à partir. Un séjour fini n'y reste pas.
  const jour = aujourdhui(), tenu = s => s.groupe.vote || ec?.id === s.id || (!s.fait && (!s.criteres.date || ajouterJours(s.criteres.date, dureeSejour(s.props[Math.max(0, s.groupe.i ?? 0)])) > jour)), s = ordonner(g.filter(tenu), jour, ec)[0], c = $('groupe-accueil'); if (!s) return c.replaceChildren();
  const j = s.groupe.vote ? null : jourDuCalendrier(s, s.props[s.groupe.i], jour, ec), quand = s.groupe.vote ? 'Le groupe vote : donne ta voix' : j != null ? `Jour ${j + 1} sur ${s.props[s.groupe.i].etapes.length}` : s.criteres.date ? `Départ le ${jourFr(s.criteres.date)}` : 'Date à choisir';
  c.replaceChildren(el('button', { type: 'button', id: 'ouvrir-mon-groupe', onclick: () => ouvert(s) }, el('span', { class: 'rond-groupe', 'aria-hidden': 'true' }, picto('groupe', 24)), el('span', {}, el('strong', {}, s.groupe.nom), el('small', {}, quand)), picto('retour', 20)));
}
export async function listerGroupes() {
  const l = (await liens.lister()).filter(s => s.groupe), coller = collerLien();
  $('vue-groupes').replaceChildren(el('header', { class: 'titre' }, el('h1', {}, 'Mes groupes'), el('p', { class: 'note' }, 'Le même itinéraire pour tous, et chacun visible sur la carte s’il le veut.')),
    l.length ? el('ul', { class: 'groupes', id: 'liste-groupes' }, l.map(s => el('li', {}, el('button', { type: 'button', onclick: () => ouvert(s) }, el('span', { class: 'rond-groupe', 'aria-hidden': 'true' }, picto('groupe', 24)), el('span', {}, el('strong', {}, s.groupe.nom), el('small', {}, `${s.groupe.vote ? `Vote ouvert entre ${s.props.length} séjours` : `${s.criteres.jours} jour${s.criteres.jours > 1 ? 's' : ''}${s.criteres.date ? `, départ le ${jourFr(s.criteres.date)}` : ''}`}. ${s.groupe.chef ? 'Créé par toi' : 'Tu l’as rejoint'}`)), picto('retour', 20)), s.groupe.vote ? null : el('button', { type: 'button', class: 'second du-groupe sac-direct', 'aria-label': `Le sac du groupe : ${s.groupe.nom}`, onclick: async () => { await liens.ouvrir(s.id, s.groupe.i); liens.sac(); } }, picto('sac', 20), 'Le sac du groupe'))))
      : el('div', { class: 'vide' }, el('h2', {}, 'Partir à plusieurs'), el('ol', {}, el('li', {}, 'Ouvre un de tes séjours.'), el('li', {}, 'Touche « Partir en groupe ».'), el('li', {}, 'Envoie le lien : un prénom suffit pour entrer.')), el('button', { type: 'button', class: 'principal', onclick: () => liens.sejours() }, 'Choisir un séjour')),
    bouton('Faire voter entre plusieurs séjours', 'second', () => proposerVote(), 'voter-groupe'), coller);
}
async function ouvert(s) { ecrire(sessionStorage, 'pm-invitation', null); await liens.ouvrir(s.id, s.groupe.i); ouvrirGroupe(s, s.groupe.i); }

// ---- La page des proches ----
export function suivreProches({ id, cle }) {
  const v = $('vue-suivi'); let cadree = false; v.replaceChildren(el('header', { class: 'titre' }, el('h1', {}, 'En direct'), el('p', { role: 'status' }, 'Recherche des positions…')));
  ecouter(id, e => {
    const g = e.groupe; if (!g) { if (e.erreur) { effacerGroupe(); v.replaceChildren(el('header', { class: 'titre' }, el('h1', {}, 'Suivi indisponible'), el('p', {}, e.erreur)), el('p', {}, 'Demande un nouveau lien à la personne que tu suis.')); } return; }
    const jours = lireTrace(g.trace), auj = new Date().toLocaleDateString('sv-SE'), l = [...e.positions].sort((a, b) => b.quand - a.quand); montrerGens(l, x => lignes(x, g.jours)); if (!cadree) { cadree = true; montrerTrace(jours); cadrerTout(jours, l); }
    v.replaceChildren(...[el('header', { class: 'titre' }, el('h1', {}, g.nom), g.jours[0]?.date ? el('p', { class: 'note' }, `Du ${jourFr(g.jours[0].date, false)} au ${jourFr(g.jours.at(-1).date)}`) : null), e.erreur || !e.enLigne ? el('p', { class: 'alerte' }, e.erreur || 'Ton appareil n’a plus de réseau : ces positions peuvent dater.') : null,
      el('div', { class: 'bloc' }, l.length ? el('ul', { class: 'membres' }, l.map(x => personne(x.prenom, x.uid, x, g.jours))) : el('p', {}, 'Personne ne partage sa position pour l’instant. Cette page se met à jour toute seule.')),
      el('div', { class: 'avis' }, el('strong', {}, 'Une position ancienne n’est pas un accident'), el('p', {}, 'En montagne, le téléphone ne capte souvent rien pendant des heures. La position revient quand le réseau revient.')),
      el('div', { class: 'bloc' }, el('h2', {}, 'Le parcours'), el('ol', { class: 'jours-suivi' }, g.jours.map((j, i) => el('li', { 'aria-current': j.date === auj ? 'date' : null }, el('strong', {}, `Jour ${i + 1}${j.date ? `, ${jourFr(j.date, false)}` : ''}${j.date === auj ? ' : aujourd’hui' : ''}`), el('small', {}, `${j.de} vers ${j.a}, ${km(j.km)} km, ${nb(j.dplus)} m de montée`))))),
      el('div', { class: 'bloc' }, el('h2', {}, 'Si tu t’inquiètes'), el('p', {}, 'L’heure convenue est passée et tu n’as pas de nouvelles : appelle la personne, puis le refuge du soir. Sans réponse, appelle les secours, le 112 en Europe, et donne la dernière position avec son heure.')),
      el('p', { class: 'note' }, `Ce lien s’arrête le ${jourFr(new Date(g.fin).toISOString().slice(0, 10))}, ou avant si le groupe le coupe.`)].filter(Boolean));
  }, { invite: true, cle });
}
export function brancherGroupe(x) { liens = x; if (!dispo) return; $('groupe').addEventListener('click', ev => { if (ev.target === $('groupe')) $('groupe').close(); }); }
// Au démarrage, on ne réveille le serveur que si un groupe est attaché au séjour affiché.
export async function reprendreGroupe(s) { if (!dispo || !s?.groupe || !monProfil()) return; if (vie?.id === s.groupe.id && !vie.o) return suivreGroupe(s); quitterDirect(); aRevoir = s; if (s.groupe.i != null) direGens(s, RIEN); try { await session(); if (aRevoir === s) suivreGroupe(s); } catch { /* sans réseau : les derniers points connus restent, et on réessaie au retour du réseau */ } }
addEventListener('online', () => { if (aRevoir && !vie) reprendreGroupe(aRevoir); });
