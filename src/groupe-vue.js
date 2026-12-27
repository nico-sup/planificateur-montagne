// Marcher en groupe : la feuille du groupe, et la page que les proches ouvrent avec leur lien, sans compte.
import { cadre, collerLien, monProfil, ouvrirCompte, quiSuisJe, relireProfil, session } from './compte-vue.js';
import { allerA, cadrerTout, couleurDe, effacerGroupe, montrerGens, montrerTrace } from './groupe-carte.js';
import { age, allureGroupe, fraicheur, initiales, lienMembre, lienProches, lireTrace, SITE } from './groupe.js';
import { natif, partagerTexte } from './natif.js';
import { dispo, enClair, serveur } from './nuage.js';
import { cacher, commencer, oublierPartage, partage } from './partage.js';
import { $, dire, ecrire, el, jourFr, km, nb, picto, web } from './ui.js';
let liens = {}, vie = null, versSac = null; const site = () => (natif ? SITE : location.href.split('#')[0].split('?')[0]);
const clair = t => Object.assign(new Error(t), { clair: true });
// Ce qu'on peut dire d'une position, sans jamais laisser croire qu'elle est plus fraîche qu'elle ne l'est.
export function lignes(x, jours) {
  const f = fraicheur(x.quand), j = jours?.[x.jour], l = [x.etat === 'arrive' ? `Arrivée confirmée ${f.texte}` : f.etat === 'direct' ? `Position ${f.texte}` : `Dernière position connue ${f.texte}`];
  if (x.etat !== 'arrive' && f.etat !== 'direct' && x.recu - x.quand > 5 * 6e4 && Date.now() - x.recu < 15 * 6e4) l.push(`Son téléphone répond encore (${age(Date.now() - x.recu)}) : pause, ou GPS caché.`);
  if (j && !x.hors) l.push(`Jour ${x.jour + 1}, km ${km(x.km)} sur ${km(j.km)}, vers ${j.a}`); if (x.hors) l.push('À l’écart de la trace'); if (x.alt != null) l.push(`${nb(x.alt)} m d’altitude`); return l;
}
// Le sac du séjour affiché suit le groupe : qui porte le matériel commun.
export function surSac(f) { versSac = f; if (vie?.e && !vie.o) f(vie.id, vie.e); }
export async function porterAuGroupe(id, sac) { try { await (await serveur()).groupe.porter(id, sac); } catch (e) { throw Object.assign(new Error('refus'), { dit: enClair(e) }); } }
const plan = x => web(`https://maps.google.com/?q=${x.p[1].toFixed(5)},${x.p[0].toFixed(5)}`, 'Ouvrir dans Plans', 'lien');
const personne = (nom, uid, x, jours, plus) => el('li', { class: 'membre' }, el('span', { class: `rond-nom${x && fraicheur(x.quand).etat !== 'ancien' ? '' : ' ancien'}`, style: x && fraicheur(x.quand).etat !== 'ancien' ? `background:${couleurDe(uid)}` : null, 'aria-hidden': 'true' }, initiales(nom)), el('div', {}, el('strong', {}, nom), ...(x ? lignes(x, jours) : ['Ne montre pas sa position']).map(t => el('small', {}, t)), el('div', { class: 'rang' }, x ? el('button', { type: 'button', class: 'lien', onclick: () => { $('groupe').close(); allerA(x); } }, 'Voir sur la carte') : null, x ? plan(x) : null, plus)));
// Un seul abonnement à la fois, coupé quand la page n'est plus regardée : ni batterie ni quota gaspillés.
function ecouter(id, vu, o) { quitterDirect(); const v = vie = { id, vu, o, e: null, arret: null }; const lancer = () => { if (vie !== v || v.arret || document.hidden) return; v.arret = () => {}; serveur().then(s => { if (vie !== v || document.hidden) { v.arret = null; return; } v.arret = s.groupe.suivre(id, e => { if (vie === v) { v.e = e; vu(e); } }, o); }, e => vu({ erreur: enClair(e), positions: [], membres: [] })); }; v.voir = () => { if (document.hidden) { v.arret?.(); v.arret = null; } else lancer(); }; document.addEventListener('visibilitychange', v.voir); v.tic = setInterval(() => v.e && !document.hidden && vu(v.e), 3e4); lancer(); }
export function quitterDirect() { if (!vie) return; const v = vie; vie = null; v.arret?.(); clearInterval(v.tic); document.removeEventListener('visibilitychange', v.voir); effacerGroupe(); }

async function envoyerLien(texte) { try { const r = await partagerTexte(texte); if (r === 'copie') dire('Lien copié'); } catch { prompt('Copie ce lien :', texte); } }
const action = (b, faire) => async () => { b.disabled = true; try { await faire(); } catch (e) { dire(enClair(e)); } finally { b.disabled = false; } };
const bouton = (texte, classe, faire, id) => { const b = el('button', { type: 'button', class: classe, id }, texte); b.addEventListener('click', action(b, faire)); return b; };

// ---- La feuille du groupe ----
export async function ouvrirGroupe(s, i) {
  if (!quiSuisJe() || !monProfil()) return ouvrirCompte(() => ouvrirGroupe(s, i), 'Pour marcher en groupe, chacun entre avec son compte ou en invité. Tes proches, eux, te suivent avec un simple lien.');
  const d = $('groupe'); if (!s.groupe || s.groupe.i !== i) return creer(d, s, i); cadre(d, s.groupe.nom, el('p', { role: 'status' }, 'Lecture du groupe…')); if (!d.open) d.showModal(); suivreGroupe(s);
}
// Ce que chacun a déjà mis dans son sac ne concerne que lui.
const sansSac = o => Object.fromEntries(Object.entries(o || {}).filter(([k]) => !k.includes('|sac|')));
function creer(d, s, i) {
  const b = bouton('Créer le groupe', 'principal', async () => { const t = s.props[i], { fait, favori, groupe, compte, ...x } = s, criteres = { ...s.criteres }; delete criteres.notes; const r = await (await serveur()).groupe.creer({ ...x, criteres, props: [t], coches: sansSac(s.coches), fiches: s.fiches?.[i] ? { 0: s.fiches[i] } : {} }); s.groupe = { id: r.id, i, nom: t.nom, chef: true }; liens.sauver(s); await relireProfil(); ouvrirGroupe(s, i); }, 'creer-groupe');
  cadre(d, 'Partir en groupe', el('ul', {}, el('li', {}, 'Chacun reçoit ce séjour complet sur son téléphone : trace, plans B, refuges.'), el('li', {}, 'Vous vous répartissez la tente, la pharmacie et le reste, dans la rubrique « Sac ».'), el('li', {}, 'Vous vous voyez sur la carte pendant la marche.'), el('li', {}, 'Tes proches peuvent suivre avec un simple lien, si tu l’ouvres.')), el('p', { class: 'note' }, 'Personne ne voit ta position tant que tu ne l’as pas partagée toi-même.'), b); if (!d.open) d.showModal();
}
// Dessine la feuille si elle est ouverte, et le groupe sur la carte dans tous les cas.
export function suivreGroupe(s) { const id = s.groupe?.id; if (!id || !quiSuisJe()) return; const vu = e => { if (!e.groupe && e.erreur) effacerGroupe(); if (e.groupe) montrerGens(e.positions.filter(x => x.uid !== quiSuisJe()?.uid), x => lignes(x, e.groupe.jours)); if ($('groupe').open) dessinerGroupe(s, e); versSac?.(id, e); }; if (vie?.id === id && vie.e && !vie.o) { vie.vu = vu; vu(vie.e); } else ecouter(id, vu); }
let ouverts = new Set();
function dessinerGroupe(s, e) {
  const d = $('groupe'), id = s.groupe.id, moi = quiSuisJe()?.uid, g = e.groupe; if (e.erreur && !g) { cadre(d, s.groupe.nom, el('p', { class: 'alerte' }, e.erreur), bouton('Retirer ce groupe de mon téléphone', 'second', async () => { if (partage()?.id === id) oublierPartage(); delete s.groupe; liens.sauver(s); quitterDirect(); versSac?.(null, {}); d.close(); })); return; } if (!g) return;
  const chef = g.chef === moi, P = new Map(e.positions.map(x => [x.uid, x])), mien = partage(), actif = mien?.id === id, a = allureGroupe(e.membres), r = +s.criteres.rythme, seul = e.membres.length < 2, haut = d.scrollTop, deplie = !!d.querySelector('details')?.open;
  const S = async () => (await serveur()).groupe, voirProches = el('input', { type: 'checkbox', id: 'aux-proches', checked: actif ? mien.proches : ouverts.has('proches') }); voirProches.addEventListener('change', action(voirProches, async () => { const oui = voirProches.checked; oui ? ouverts.add('proches') : ouverts.delete('proches'); if (actif) commencer({ ...mien, proches: oui }); try { if (P.has(moi)) await (await S()).montrerAuxProches(id, oui); } catch (x) { voirProches.checked = !oui; if (actif) commencer({ ...mien, proches: !oui }); throw x; } }));
  const partir = bouton(actif ? 'Reprendre le suivi' : 'Partager ma position', seul && !actif ? 'second' : 'principal', async () => { commencer({ id, uid: moi, prenom: monProfil().prenom, fin: g.fin, proches: voirProches.checked }); d.close(); liens.marcher(); }, 'partager-position');
  // Seul, on invite d'abord. À plusieurs, on partage d'abord sa position.
  const maPosition = el('div', { class: 'bloc' }, el('h3', {}, 'Ma position'), el('p', {}, actif ? 'Elle est partagée tant que le suivi tourne.' : 'Elle n’est envoyée que pendant ta marche, et tu l’arrêtes quand tu veux.'), el('label', { class: 'case' }, voirProches, 'Mes proches la voient aussi'), voirProches.checked && !g.proches ? el('p', { class: 'note' }, chef ? 'Ouvre aussi le lien des proches, plus bas.' : 'Le lien des proches est fermé pour l’instant : la personne qui a créé le groupe peut l’ouvrir.') : null, el('div', { class: 'rang' }, partir, actif || P.has(moi) ? bouton('Cacher ma position', 'second', async () => { if (actif) await cacher(); else await (await S()).effacer(id); liens.arreter(); dire('Ta position n’est plus visible'); vie?.vu(vie.e); }) : null));
  const lesGens = el('div', { class: 'bloc' }, el('h3', {}, `Le groupe, ${e.membres.length} personne${e.membres.length > 1 ? 's' : ''}`), el('ul', { class: 'membres' }, e.membres.map(m => personne(m.uid === moi ? `${m.prenom} (toi)` : m.prenom, m.uid, P.get(m.uid), g.jours, chef && m.uid !== moi ? bouton('Retirer', 'lien', async () => { await (await S()).retirer(id, m.uid); dire(g.proches ? `${m.prenom} n’est plus dans le groupe, mais connaît encore le lien des proches : coupe-le si besoin` : `${m.prenom} n’est plus dans le groupe`); }) : null))),
      a && r && a < r ? el('p', { class: 'note' }, `Allure du groupe : ${km(a)} km/h, celle de la personne la plus lente d’après les profils. Ce séjour est calculé à ${km(r)} km/h : compte environ ${Math.round((r / a - 1) * 100)} % de temps en plus.`) : null,
      bouton('Inviter quelqu’un', seul ? 'principal' : 'second', async () => envoyerLien(`On part ensemble : ${g.nom}. Ouvre ce lien pour rejoindre le groupe : ${lienMembre(id, ...await S().then(G => Promise.all([G.code(id), G.cle(id)])), site())}`), 'inviter'), el('p', { class: 'note' }, 'Ce lien fait entrer dans le groupe : ne l’envoie qu’à ceux qui marchent.'));
  const leSac = el('div', { class: 'bloc' }, el('h3', {}, 'Le sac du groupe'), el('p', {}, 'Qui prend la tente, la pharmacie, la carte ? Chacun choisit, tout le monde le voit.'), el('div', { class: 'rang' }, el('button', { type: 'button', class: 'second', id: 'voir-sac', onclick: () => { d.close(); liens.sac(); } }, 'Voir le sac')));
  cadre(d, g.nom, e.enLigne === false ? el('p', { class: 'alerte' }, 'Pas de réseau : voici ce que ton téléphone savait.') : null,
    ...(seul ? [lesGens, maPosition] : [maPosition, lesGens]), leSac,
    el('div', { class: 'bloc' }, el('h3', {}, 'Les proches'), el('p', {}, g.proches ? `Ceux qui ont le lien voient le parcours et les positions que chacun accepte de montrer, jusqu’au ${jourFr(new Date(g.fin).toISOString().slice(0, 10))}.` : 'Un lien pour suivre de la maison, sans compte. Il est fermé.'), el('div', { class: 'rang' }, g.proches ? bouton('Envoyer le lien aux proches', 'second', async () => envoyerLien(`Suis notre marche en direct, ${g.nom} : ${lienProches(id, await (await S()).cle(id), site())}`), 'lien-proches') : null, chef ? bouton(g.proches ? 'Couper le lien' : 'Ouvrir aux proches', g.proches ? 'second' : 'principal', async () => { await (await S()).ouvrirAuxProches(id, !g.proches); dire(g.proches ? 'Lien coupé : plus personne ne voit rien' : 'Lien ouvert'); }, 'ouvrir-proches') : null)),
    el('details', { class: 'plus', open: deplie }, el('summary', {}, chef ? 'Terminer le groupe' : 'Quitter le groupe'), el('p', {}, chef ? 'Toutes les positions et les liens s’effacent, pour tout le monde. Chacun garde le séjour sur son téléphone.' : 'Ta position s’efface. Tu gardes le séjour sur ton téléphone.'), bouton(chef ? 'Terminer pour tout le monde' : 'Quitter', 'danger', async () => { const G = await S(); await (chef ? G.terminer(id) : G.quitter(id)); if (partage()?.id === id) { oublierPartage(); liens.arreter(); } quitterDirect(); delete s.groupe; liens.sauver(s); versSac?.(null, {}); d.close(); dire(chef ? 'Groupe terminé, tout est effacé' : 'Tu as quitté le groupe'); }))); d.scrollTop = haut;
}

// ---- Rejoindre ----
// Le séjour vient d'une autre personne : on vérifie sa forme avant de l'enregistrer.
const nombre = Number.isFinite, sain = s => { const t = s?.props?.[0]; return t && typeof t.nom === 'string' && Array.isArray(t.etapes) && t.etapes.length > 0 && t.etapes.length <= 21 && t.etapes.every(e => Array.isArray(e.coords) && e.coords.length > 1 && e.coords.every(c => Array.isArray(c) && nombre(c[0]) && nombre(c[1])) && Array.isArray(e.points) && e.points.length > 1 && nombre(e.km)) && t.bilan && s.criteres; };
export async function rejoindre(l) {
  if (!quiSuisJe() || !monProfil()) return ouvrirCompte(() => rejoindre(l), 'On t’invite à rejoindre un groupe. Entre en invité ou avec ton compte, et le séjour s’ouvre.');
  const d = $('groupe'); cadre(d, 'Rejoindre le groupe', el('p', { role: 'status', id: 'attente-groupe' }, 'Un instant…')); const lent = setTimeout(() => { const a = $('attente-groupe'); if (a) a.textContent = 'Le séjour arrive. Ton réseau est lent, garde cette page ouverte…'; }, 7000); if (!d.open) d.showModal();
  try { const S = (await serveur()).groupe, deja = await liens.trouver(l.id); if (deja) return ouvert(deja); const g = await S.rejoindre(l.id, l.code, l.cle), s = await S.sejour(l.id); if (!sain(s)) throw clair('Ce séjour est illisible. Demande un nouveau lien.'); relireProfil().catch(() => {}); const { fait, favori, compte, ...x } = s, neuf = { ...x, coches: sansSac(x.coches), id: Date.now(), props: [s.props[0]], fiches: s.fiches?.[0] ? { 0: s.fiches[0] } : {}, groupe: { id: l.id, i: 0, nom: g.nom, chef: false } }; await liens.sauver(neuf); await ouvert(neuf); }
  catch (e) {
    if (e.code === 'permission-denied') ecrire(sessionStorage, 'pm-invitation', null);
    // Réseau : le lien est bon, on recommence d'ici. Sinon, c'est le lien qu'il faut changer.
    if (e.code === 'unavailable') cadre(d, 'Rejoindre le groupe', el('p', { class: 'alerte' }, 'Le séjour n’est pas arrivé jusqu’ici. Ton lien est toujours bon.'), el('p', {}, 'Vérifie que tu captes, puis réessaie.'), bouton('Réessayer', 'principal', () => rejoindre(l), 'reessayer'));
    else cadre(d, 'Rejoindre le groupe', el('p', { class: 'alerte' }, enClair(e)), el('p', {}, 'Le lien a peut-être changé. Demande-en un nouveau à la personne qui a créé le groupe.'));
  } finally { clearTimeout(lent); }
}
// ---- La page « Groupes » et sa pastille ----
export function reperer(l) { const n = l.filter(s => s.groupe).length; if (!dispo) return; $('ouvrir-groupes').hidden = false; $('nombre-groupes').hidden = !n; $('nombre-groupes').textContent = n; $('ouvrir-groupes').setAttribute('aria-label', n ? `Mes groupes : ${n}` : 'Mes groupes'); if (!$('vue-groupes').hidden) listerGroupes(); }
export async function listerGroupes() {
  const l = (await liens.lister()).filter(s => s.groupe), coller = collerLien();
  $('vue-groupes').replaceChildren(el('header', { class: 'titre' }, el('h1', {}, 'Mes groupes'), el('p', { class: 'note' }, 'Le même itinéraire pour tous, et chacun visible sur la carte s’il le veut.')),
    l.length ? el('ul', { class: 'groupes', id: 'liste-groupes' }, l.map(s => el('li', {}, el('button', { type: 'button', onclick: () => ouvert(s) }, el('span', { class: 'rond-groupe', 'aria-hidden': 'true' }, picto('groupe', 24)), el('span', {}, el('strong', {}, s.groupe.nom), el('small', {}, `${s.criteres.jours} jour${s.criteres.jours > 1 ? 's' : ''}${s.criteres.date ? `, départ le ${jourFr(s.criteres.date)}` : ''}. ${s.groupe.chef ? 'Créé par toi' : 'Tu l’as rejoint'}`)), picto('retour', 20)))))
      : el('div', { class: 'vide' }, el('h2', {}, 'Partir à plusieurs'), el('ol', {}, el('li', {}, 'Ouvre un de tes séjours.'), el('li', {}, 'Touche « Partir en groupe ».'), el('li', {}, 'Envoie le lien : un prénom suffit pour entrer.')), el('button', { type: 'button', class: 'principal', onclick: () => liens.sejours() }, 'Choisir un séjour')),
    coller);
}
async function ouvert(s) { ecrire(sessionStorage, 'pm-invitation', null); await liens.ouvrir(s.id, s.groupe.i); ouvrirGroupe(s, s.groupe.i); }

// ---- La page des proches ----
export function suivreProches({ id, cle }) {
  const v = $('vue-suivi'); let cadree = false; v.replaceChildren(el('header', { class: 'titre' }, el('h1', {}, 'En direct'), el('p', { role: 'status' }, 'Recherche des positions…')));
  ecouter(id, e => {
    const g = e.groupe; if (!g) { if (e.erreur) { effacerGroupe(); v.replaceChildren(el('header', { class: 'titre' }, el('h1', {}, 'Suivi indisponible'), el('p', {}, e.erreur)), el('p', {}, 'Demande un nouveau lien à la personne que tu suis.')); } return; }
    const jours = lireTrace(g.trace), auj = new Date().toLocaleDateString('sv-SE'), l = [...e.positions].sort((a, b) => b.quand - a.quand); montrerGens(l, x => lignes(x, g.jours)); if (!cadree) { cadree = true; montrerTrace(jours); cadrerTout(jours, l); }
    v.replaceChildren(...[el('header', { class: 'titre' }, el('h1', {}, g.nom), g.jours[0].date ? el('p', { class: 'note' }, `Du ${jourFr(g.jours[0].date, false)} au ${jourFr(g.jours.at(-1).date)}`) : null), e.erreur || !e.enLigne ? el('p', { class: 'alerte' }, e.erreur || 'Ton appareil n’a plus de réseau : ces positions peuvent dater.') : null,
      el('div', { class: 'bloc' }, l.length ? el('ul', { class: 'membres' }, l.map(x => personne(x.prenom, x.uid, x, g.jours))) : el('p', {}, 'Personne ne partage sa position pour l’instant. Cette page se met à jour toute seule.')),
      el('div', { class: 'avis' }, el('strong', {}, 'Une position ancienne n’est pas un accident'), el('p', {}, 'En montagne, le téléphone ne capte souvent rien pendant des heures. La position revient quand le réseau revient.')),
      el('div', { class: 'bloc' }, el('h2', {}, 'Le parcours'), el('ol', { class: 'jours-suivi' }, g.jours.map((j, i) => el('li', { 'aria-current': j.date === auj ? 'date' : null }, el('strong', {}, `Jour ${i + 1}${j.date ? `, ${jourFr(j.date, false)}` : ''}${j.date === auj ? ' : aujourd’hui' : ''}`), el('small', {}, `${j.de} vers ${j.a}, ${km(j.km)} km, ${nb(j.dplus)} m de montée`))))),
      el('div', { class: 'bloc' }, el('h2', {}, 'Si tu t’inquiètes'), el('p', {}, 'L’heure convenue est passée et tu n’as pas de nouvelles : appelle la personne, puis le refuge du soir. Sans réponse, appelle les secours, le 112 en Europe, et donne la dernière position avec son heure.')),
      el('p', { class: 'note' }, `Ce lien s’arrête le ${jourFr(new Date(g.fin).toISOString().slice(0, 10))}, ou avant si le groupe le coupe.`)].filter(Boolean));
  }, { invite: true, cle });
}
export function brancherGroupe(x) { liens = x; if (!dispo) return; $('ouvrir-groupes').prepend(picto('groupe')); $('ouvrir-groupes').hidden = false; $('ouvrir-groupes').addEventListener('click', () => { liens.page(); listerGroupes(); }); $('groupe').addEventListener('click', ev => { if (ev.target === $('groupe')) $('groupe').close(); }); }
// Au démarrage, on ne réveille le serveur que si un groupe est attaché au séjour affiché.
export async function reprendreGroupe(s) { if (!dispo || !s?.groupe || !monProfil()) return; try { await session(); suivreGroupe(s); } catch { /* sans réseau : la carte reste celle du séjour */ } }
