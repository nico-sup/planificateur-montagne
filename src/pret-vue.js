// Prêt de matériel à l'écran : l'activer, choisir ce qu'on prête, trouver quelqu'un depuis un séjour, écrire, bloquer et signaler.
// Une seule feuille (#pret), un écran à la fois. Les calculs sont dans pret.js, le chiffrement dans pret-coffre.js, le serveur dans pret-serveur.js.
import { cadre, champ, formulaire, monProfil, ouvrirCompte, quiSuisJe, session } from './compte-vue.js';
import { blocAccord, copies, mesAccords } from './accord-vue.js';
import { lireMateriel, nomObjet, poserObjet } from './materiel.js';
import { dessin } from './dessins.js';
import { dispo, enClair, serveur } from './nuage.js';
import { aChercher, aPreter, carreau, direEloignement, MOTIFS, nomDePret, nouveauNom, objetsPropres, PRETABLES, prudence, TEXTE_MAX } from './pret.js';
import { contactPret, pretOuvert } from './pret-reglage.js';
import { chercherLieu } from './services.js';
import { $, dire, ecrire, el, lireStock, periode, picto } from './ui.js';
export const pretVisible = dispo && pretOuvert;
// Ce que ce téléphone retient : { actif, nom, zone, commune, publie, fils: { fil: { nom, objets, vu } } }. Rangé par compte, comme le reste (mien.js).
const CLE = 'pm-pret', lire = () => { try { return JSON.parse(lireStock(localStorage, CLE)) || {}; } catch { return {}; } }, noter = x => { const o = { ...lire(), ...x }; ecrire(localStorage, CLE, JSON.stringify(o)); return o; };
const noterFil = (k, x) => { const o = lire(); noter({ fils: { ...o.fils, [k]: { ...o.fils?.[k], ...x } } }); };
const clair = t => Object.assign(new Error(t), { clair: true }), nomDe = id => PRETABLES.find(o => o.id === id)?.nom || '', enListe = l => l.map(nomDe).join(', ');
const api = async () => { await session(); return (await serveur()).pret; };
const lienContact = () => el('a', { href: `mailto:${contactPret}`, translate: 'no' }, contactPret);
let arret = null, tour = 0; const couper = () => { tour++; arret?.(); arret = null; };
const b = (classe, texte, onclick, attrs = {}) => el('button', { type: 'button', class: classe, onclick, ...attrs }, texte);
// Un écran de la feuille. `retour` : l'écran d'avant. Le message bref entre dans la feuille ouverte, sinon elle le cacherait.
function ecran(titre, retour, ...x) { couper(); const d = $('pret'), bref = $('toast'); cadre(d, titre, ...x.flat()); d.append(bref); if (retour) d.querySelector('.tete-feuille').prepend(b('rond', picto('retour'), retour, { 'aria-label': 'Retour', id: 'pret-retour' })); d.classList.toggle('avec-retour', !!retour); if (!d.open) d.showModal(); d.scrollTop = 0; return d; }
// Un appui qui part au serveur : le bouton attend, l'erreur s'affiche à côté.
// Refusé par le serveur : peut-être une exclusion. La personne a le droit d'en connaître la raison.
async function expliquer(e) {
  if (e?.code !== 'permission-denied') return enClair(e); const x = await (await api()).exclu().catch(() => null); if (!x) return enClair(e);
  return `Ton accès au prêt est arrêté depuis le ${new Date(x.le).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}. Raison : ${MOTIFS.find(([k]) => k === x.motif)?.[1] || 'non-respect des règles'}. Pour contester, écris à ${contactPret}.`;
}
const agir = f => async ev => { const x = ev.currentTarget; if (x.disabled) return; x.disabled = true; try { await f(x); } catch (e) { dire(await expliquer(e)); } finally { x.disabled = false; } };

// ---- L'activer ----
const POINTS = [['personne', 'Tu restes anonyme', 'On voit un nom tiré au hasard. Toi seul peux décider de montrer ton profil.'], ['lieu', 'Ton adresse n’est pas demandée', 'Les autres voient seulement une distance arrondie, comme « Environ 10 km ».'], ['cadenas', 'Messages chiffrés', 'Seuls vos deux téléphones peuvent les lire.']];
function activer(ensuite) {
  const u = quiSuisJe(), points = el('ul', { class: 'points-pret' }, POINTS.map(([i, t, x]) => el('li', {}, el('i', {}, picto(i, 24)), el('span', {}, el('strong', {}, t), el('small', {}, x)))));
  if (!monProfil() || !u || u.invite || !u.sur) return ecran('Prêt de matériel', null, points, el('div', { class: 'avis', id: 'pret-compte' }, el('strong', {}, !u || u.invite ? 'Il te faut un compte' : 'Confirme d’abord ton e-mail'), el('p', {}, !u || u.invite ? 'En invité, on ne peut ni prêter ni emprunter. C’est ce qui permet d’écarter une personne qui se conduit mal.' : 'Touche le lien reçu par e-mail, puis reviens ici.')),
    u && !u.invite ? b('principal', 'C’est fait', agir(async () => { if (!await (await serveur()).compte.confirmee()) throw clair('Ton adresse n’est pas encore confirmée.'); quiSuisJe().sur = true; activer(ensuite); }), { id: 'pret-confirme' }) : null, b(u && !u.invite ? 'second' : 'principal', 'Ouvrir mon compte', () => { $('pret').close(); ouvrirCompte(); }));
  const coche = (nom, titre, aide) => el('label', { class: 'case' }, el('input', { type: 'checkbox', name: nom }), el('span', {}, el('strong', {}, titre), aide ? el('small', {}, aide) : null));
  ecran('Prêt de matériel', null, el('p', {}, 'Emprunte ou prête du matériel à des gens près de chez toi, gratuitement.'), points, formulaire([coche('majeur', 'J’ai 18 ans ou plus'), coche('regles', 'J’accepte les règles du prêt', 'Respect, pas d’argent, matériel rendu en état.'), b('lien', 'Lire les règles et ce que l’appli garde', () => regles(() => activer(ensuite)), { id: 'lire-regles' })], 'Activer le prêt', async f => {
    await (await api()).activer({ majeur: f.elements.majeur.checked, regles: f.elements.regles.checked }); const o = lire(); noter({ actif: true, nom: o.nom ?? nouveauNom() }); liens.refaire(); ensuite();
  }));
}
function regles(retour) {
  const l = (t, ...x) => [el('h3', {}, t), el('ul', {}, x.filter(Boolean).map(y => el('li', {}, y)))];
  ecran('Règles du prêt', retour, l('Entre nous', 'Le prêt est gratuit : ni argent, ni caution, ni vente.', 'Reste poli. Insultes, propos sexuels et menaces mènent à l’exclusion.', 'Rends le matériel à la date prévue, propre et en état. Dis tout de suite ce qui est abîmé.', 'Rencontrez-vous dans un lieu public, et vérifiez le matériel ensemble. L’appli n’a pas vu ce matériel et ne garantit pas son état.', 'Casque, baudrier, longe, corde, crampons, piolet et matériel d’avalanche ne se prêtent pas ici : leur usure ne se voit pas toujours.'),
    l('Ce que les autres voient', 'Ton nom de prêt, une distance arrondie et le type d’objets que tu prêtes.', 'Jamais ton prénom, ton e-mail, ta commune, ni les noms que tu as donnés à ton matériel.', 'Ton profil seulement si tu choisis de le montrer dans une conversation, et à cette personne seule.'),
    l('Ce que l’appli garde', 'Un carré d’environ 11 km autour de ta commune, tes objets à prêter et ton nom de prêt, reliés à ton compte.', 'Qui écrit à qui et quand, et à qui tu as montré ton profil. Le contenu des messages est illisible pour nous.', 'Tes conversations s’effacent 30 jours après le dernier message, ou après le retour prévu d’un prêt, à l’ouverture suivante de l’appli par l’un de vous deux.', 'Un accord de prêt signé reste en copie sur vos deux téléphones, jusqu’à ce que tu l’effaces. Il est illisible pour nous.', 'Un signalement est gardé le temps de le traiter, et sa réponse six mois. Les messages joints le sont seulement si tu le choisis, et s’effacent avec la réponse.'),
    l('Tes droits', 'Tu peux tout arrêter et tout effacer dans « Mon matériel à prêter ». Effacer ton compte efface aussi le prêt.', 'Si ton compte est exclu, tu peux demander pourquoi et contester.', contactPret ? el('span', { id: 'contact-pret' }, 'Une question ou un problème : ', lienContact()) : null));
}

// ---- Ce que je prête ----
async function publier() { const o = lire(), l = aPreter(lireMateriel()); if (!o.actif || !o.zone) return; await (await api()).annonce.publier({ zone: o.zone, objets: l, nom: o.nom }); noter({ publie: l.join() }); }
// Un objet retiré de « Mes affaires » ne doit pas rester proposé aux autres.
export function accorder() { const o = lire(); if (pretVisible && o.actif && o.zone && (o.publie ?? '') !== aPreter(lireMateriel()).join()) publier().catch(() => {}); }
const commune = apres => { const o = lire(); return formulaire([champ('commune', { autocomplete: 'address-level2', maxlength: 60, value: o.commune || null, placeholder: 'Grenoble' }, 'Ta commune', 'Sans la rue. Les autres ne la voient jamais, ils lisent seulement une distance.')], o.zone ? 'Changer' : 'Enregistrer', async f => {
  const t = f.elements.commune.value.trim(); if (!t) throw clair('Écris d’abord ta commune.'); if (/\d/.test(t)) throw clair('Écris seulement la commune, sans numéro ni code postal.'); let lieu; try { lieu = await chercherLieu(t); } catch (e) { throw clair(/introuvable/.test(e.message) ? 'Commune introuvable. Vérifie l’orthographe.' : 'Pas de réseau. Réessaie plus tard.'); } noter({ zone: carreau(lieu.coord), commune: lieu.nom.split(',')[0] }); await publier(); apres(); dire(`Secteur enregistré : ${lieu.nom.split(',').slice(0, 2).join(',')}`);
}, o.zone ? 'second' : 'principal'); };
// Un appui sur un objet le propose, un autre le retire. Le matériel de sécurité est nommé à part : il ne se prête pas.
export function offrir() {
  const o = lire(); if (!o.actif) return activer(offrir); const m = lireMateriel().map(x => ({ x, p: PRETABLES.find(q => q.sac.includes(x.type)) })).filter(({ p }) => p);
  const libres = m.filter(({ p }) => !p.secu), gardes = m.filter(({ p }) => p.secu), affaires = classe => b(classe, 'Ajouter des affaires', () => { $('pret').close(); liens.affaires(); }, { id: 'pret-ajouter' });
  const ligne = ({ x, p }) => el('li', {}, el('label', { class: 'case' }, el('span', { class: 'vignette' }, dessin(x.type)), el('span', {}, el('strong', {}, nomObjet(x)), nomObjet(x) === p.nom ? null : el('small', {}, `Vu par les autres : ${p.nom}`)), el('input', { type: 'checkbox', role: 'switch', class: 'bascule', checked: x.pret, 'data-pret': x.type, onchange: async ev => { const i = ev.target; i.disabled = true; try { poserObjet({ ...x, pret: i.checked }); x.pret = i.checked; await publier(); dire(i.checked ? `Proposé : ${p.nom}` : `Plus proposé : ${p.nom}`); } catch (e) { x.pret = i.checked = !i.checked; poserObjet({ ...x }); dire(await expliquer(e)); } i.disabled = false; } })));
  ecran('Mon matériel à prêter', null, o.zone ? null : el('p', {}, 'Ta commune d’abord : tu choisis ensuite ce que tu prêtes.'), o.zone ? null : commune(offrir),
    o.zone ? el('section', { class: 'je-prete' }, libres.length ? el('p', { class: 'note' }, 'Active ce que tu veux bien prêter. Tu peux changer d’avis à tout moment.') : null, libres.length ? el('ul', { class: 'a-preter' }, libres.map(ligne)) : el('div', { class: 'vide' }, el('h3', {}, 'Rien à prêter pour l’instant'), el('p', {}, 'Note d’abord ce que tu as dans « Mes affaires ». Tu choisiras ensuite quoi prêter.'), affaires('principal')),
      gardes.length ? el('p', { class: 'note', id: 'pret-gardes' }, picto('fiable', 20), el('span', {}, 'Ne se prête pas entre inconnus, par sécurité : ', el('span', {}, gardes.map(({ x }) => nomObjet(x)).join(', ')))) : null, libres.length ? affaires('second') : null) : null,
    el('div', { class: 'nom-pret' }, el('small', {}, 'Ton nom pour le prêt'), el('strong', {}, nomDePret(o.nom)), b('lien', 'En tirer un autre', agir(async () => { noter({ nom: nouveauNom() }); await publier(); offrir(); }), { id: 'autre-nom' })),
    o.zone ? el('details', { class: 'plus', id: 'ma-commune' }, el('summary', {}, el('span', {}, 'Autour de : ', el('span', { translate: 'no' }, o.commune))), commune(offrir)) : null,
    el('button', { type: 'button', class: 'second', id: 'mes-fils', onclick: () => conversations(offrir) }, picto('bulle', 20), 'Mes conversations'), Object.keys(copies()).length ? b('second', 'Mes accords', () => mesAccords(ecran, offrir), { id: 'mes-accords' }) : null, b('lien', 'Règles du prêt et vie privée', () => regles(offrir)),
    el('details', { class: 'plus', id: 'fin-pret' }, el('summary', {}, 'Arrêter le prêt'), el('p', {}, 'Ton annonce et toutes tes conversations s’effacent, pour toi et pour les autres.'), b('danger', 'Tout arrêter et tout effacer', agir(async () => { await (await api()).effacer(); for (const x of lireMateriel()) if (x.pret) poserObjet({ ...x, pret: false }); ecrire(localStorage, CLE, null); $('pret').close(); liens.refaire(); dire('Le prêt est arrêté, tout est effacé'); }), { id: 'arreter-pret' })));
}

// ---- Chercher ----
// Depuis « Mes affaires », sans séjour : tout ce qui se prête autour de chez soi, à filtrer par objet.
export function emprunter() { if (!monProfil() || !lire().actif) return activer(emprunter); const o = ongletPret({ libre: true }); ecran('Emprunter près de chez moi', null, o.boite); o.ouvrir(); }
// `besoins()` : les objets du sac de ce séjour et l'activité. `dates` : ses dates, si elles sont choisies.
export function ongletPret({ sac = () => [], dates = () => null, libre = false }) {
  const boite = el('div', { class: libre ? 'autour-pret' : 'dedans-pan', id: libre ? 'pret-autour' : 'pret-sejour' }), revenir = libre ? emprunter : null; let cherche = null, n = 0;
  const seul = (t, x, ...y) => boite.replaceChildren(el('div', { class: 'vide' }, el('h2', {}, t), el('p', {}, x), ...y));
  async function ouvrir() {
    const moi = ++n, o = lire(); if (!monProfil() || !o.actif) return seul('Emprunte près de chez toi', 'D’autres utilisateurs prêtent leur matériel. Tu leur écris sans donner ton nom ni ton adresse.', b('principal', 'Activer le prêt', async ev => { ev.currentTarget.disabled = true; try { await session(); } catch { /* dit ensuite */ } activer(() => { $('pret').close(); ouvrir(); }); ouvrir(); }, { id: 'activer-pret' }));
    if (!o.zone) return boite.replaceChildren(el('div', { class: 'bloc' }, el('h2', {}, 'Où cherches-tu ?'), commune(libre ? emprunter : ouvrir)));
    const mien = objetsPropres(lireMateriel().map(x => PRETABLES.find(p => p.sac.includes(x.type))?.id)), manque = libre ? PRETABLES.filter(p => !p.secu).map(p => p.id) : aChercher(sac(), mien); cherche = libre ? cherche || [] : cherche?.filter(x => manque.includes(x)) ?? manque; const res = el('div', { class: 'preteurs', role: 'status' }, el('p', {}, 'On regarde autour de chez toi…'));
    const glisse = boite.querySelector('.filtre-pret')?.scrollLeft || 0, puce = (texte, oui, faire, plus = {}) => b(null, texte, faire, { 'aria-pressed': String(oui), ...plus });
    boite.replaceChildren(...[libre ? el('div', { class: 'puces filtre-pret', role: 'group', 'aria-label': 'Que cherches-tu ?' }, puce('Tout', !cherche.length, () => { cherche = []; ouvrir(); }), manque.map(x => puce(nomDe(x), cherche.includes(x), () => { cherche = cherche.includes(x) ? [] : [x]; ouvrir(); }, { 'data-cherche': x }))) : manque.length ? el('div', { class: 'bloc' }, el('h2', {}, 'Il te manque pour ce séjour'), el('div', { class: 'puces' }, manque.map(x => b(null, nomDe(x), () => { cherche = cherche.includes(x) ? cherche.filter(y => y !== x) : [...cherche, x]; ouvrir(); }, { 'aria-pressed': String(cherche.includes(x)), 'data-cherche': x })))) : el('p', {}, 'D’après « Mes affaires », il ne te manque rien qui se prête. Voici quand même ce qui est proposé.'), libre ? null : el('h2', {}, 'Près de chez toi'), res,
      el('div', { class: 'rang pleins' }, el('button', { type: 'button', class: 'second', id: 'fils-sejour', onclick: () => conversations(revenir) }, picto('bulle', 20), 'Messages'), b('second', 'Prêter le mien', offrir)), el('p', { class: 'note' }, `Autour de ${o.commune}. Pour chercher ailleurs, change ta commune dans « Prêter le mien ».`)].filter(Boolean));
    if (libre) boite.firstChild.scrollLeft = glisse; if (!libre && manque.length && !cherche.length) return res.replaceChildren(el('p', {}, 'Choisis au moins un objet.'));
    try { const l = await (await api()).annonce.chercher(o.zone, cherche); if (moi !== n) return; res.replaceChildren(...(l.length ? l.map(a => el('article', { class: 'bloc preteur' }, el('div', { class: 'preteur-qui' }, el('strong', {}, nomDePret(a.nom)), el('small', {}, picto('lieu', 17), direEloignement(a.km))), el('ul', { class: 'objets-pret' }, a.objets.map(x => el('li', { class: !cherche.length || a.utiles.includes(x) ? null : 'neutre' }, dessin(PRETABLES.find(p => p.id === x).sac[0]), el('span', {}, nomDe(x))))), b('principal', 'Écrire', () => ecrireA(a, dates(), revenir), { 'aria-label': `Écrire : ${nomDePret(a.nom)}` }))) : [el('p', {}, 'Personne ne prête cela près de chez toi pour l’instant. Regarde aussi les clubs alpins et les magasins qui louent.')])); }
    catch (e) { const t = await expliquer(e); if (moi === n) res.replaceChildren(el('p', { class: 'alerte' }, t), b('second', 'Réessayer', ouvrir)); }
  }
  return { boite, ouvrir };
}

// ---- Écrire ----
// Un numéro, une adresse, de l'argent : on demande une fois avant d'envoyer, jamais deux pour le même texte.
function zoneTexte(texte, bouton, envoyer, vide = '') {
  const t = el('textarea', { name: 'texte', rows: vide ? 4 : 2, maxlength: TEXTE_MAX, 'aria-label': 'Ton message' }), avis = el('div', { class: 'avis', hidden: true, role: 'alert' }), souci = el('p', { class: 'alerte', role: 'alert', hidden: true }), go = el('button', { type: 'submit', class: 'principal' }, bouton); t.value = vide; let sur = null;
  t.addEventListener('input', () => { avis.hidden = true; });
  const f = el('form', { class: 'pile saisie-pret', onsubmit: async ev => { ev.preventDefault(); if (go.disabled) return; souci.hidden = true; const l = prudence(t.value); if (l.length && sur !== t.value) { avis.replaceChildren(el('strong', {}, 'Avant d’envoyer'), el('p', {}, `Ton message contient ${l.join(' et ')}. L’autre personne pourra le garder. Touche encore pour envoyer quand même.`)); avis.hidden = false; sur = t.value; return; } go.disabled = true; try { await envoyer(t.value); t.value = ''; avis.hidden = true; } catch (e) { souci.textContent = e?.code === 'permission-denied' ? texte : enClair(e); souci.hidden = false; } finally { go.disabled = false; } } }, avis, souci, t, go); return f;
}
function ecrireA(a, d, retour = null) {
  const o = lire(), k = Object.keys(o.fils || {}).find(x => x.split('_').includes(a.carnet)); if (k) return montrerFil(k, retour); let choix = a.utiles.length ? [...a.utiles] : a.objets.length === 1 ? [...a.objets] : [];
  const puces = el('div', { class: 'puces choix' }, a.objets.map(x => el('label', {}, el('input', { type: 'checkbox', checked: choix.includes(x), onchange: ev => { choix = ev.target.checked ? [...choix, x] : choix.filter(y => y !== x); } }), el('span', {}, nomDe(x)))));
  ecran(nomDePret(a.nom), retour, el('p', { class: 'note' }, direEloignement(a.km)), el('fieldset', {}, el('legend', {}, 'Ce que tu veux emprunter'), puces), d ? el('p', {}, `Pour ton séjour, ${periode(d[0], d[1])}. Ces dates partent avec ton message.`) : null, zoneTexte('Impossible d’écrire à cette personne pour l’instant. Attends une minute entre deux nouvelles demandes.', 'Envoyer', async t => {
    if (!choix.length) throw clair('Choisis au moins un objet.'); const s = await api(), k = await s.fil.ouvrir(a, t, { nom: lire().nom, objets: choix, du: d?.[0] || '', au: d?.[1] || '' }); noterFil(k, { nom: a.nom, objets: choix, vu: Date.now() }); montrerFil(k, retour); }, 'Bonjour, est-ce que je pourrais te l’emprunter\u00a0?'),
  el('p', { class: 'note' }, 'Un seul message tant que la personne n’a pas répondu. Tu verras sa réponse en rouvrant l’appli.'));
}
export async function conversations(retour) {
  const o = lire(); if (!o.actif) return activer(() => conversations(retour)); const corps = el('div', { class: 'pile', role: 'status' }, el('p', {}, 'Un instant…')); ecran('Mes conversations', retour, corps); const n = tour;
  try {
    const s = await api(); await s.menage().catch(() => {}); const [l, bl] = await Promise.all([s.fil.liste(), s.bloques()]), rep = await Promise.all(bl.map(c => s.reponse(c).catch(() => null))); if (n !== tour) return; badge(l); const f = lire().fils || {};
    corps.replaceChildren(...[l.length ? el('ul', { class: 'fils' }, l.map(x => el('li', {}, el('button', { type: 'button', 'data-fil': x.id, onclick: () => montrerFil(x.id, () => conversations(retour)) }, el('span', {}, el('strong', {}, f[x.id]?.nom != null ? nomDePret(f[x.id].nom) : 'Nouvelle demande'), el('small', {}, [f[x.id]?.objets?.length && enListe(f[x.id].objets), bl.includes(x.autre) && 'Bloqué'].filter(Boolean).join(', '))), nouveau(x) ? el('b', {}, 'Nouveau') : null, picto('retour', 18))))) : el('p', {}, 'Aucune conversation pour l’instant.'),
      bl.length ? el('details', { class: 'plus' }, el('summary', {}, `Personnes bloquées : ${bl.length}`), el('ul', { class: 'fils' }, bl.map((c, i) => { const k = Object.keys(f).find(x => x.split('_').includes(c)); return el('li', {}, el('span', {}, el('strong', {}, f[k]?.nom != null ? nomDePret(f[k].nom) : 'Quelqu’un'), rep[i] == null ? null : el('small', {}, { '': 'Ton signalement est en attente', exclu: 'Ton signalement : personne exclue du prêt', sans: 'Ton signalement a été lu : pas de raison d’exclure' }[rep[i]])), b('second', 'Débloquer', agir(async () => { await s.debloquer(c); conversations(retour); }))); }))) : null].filter(Boolean));
  } catch (e) { if (n === tour) corps.replaceChildren(el('p', { class: 'alerte' }, enClair(e))); }
}
const heure = q => new Date(q).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
async function montrerFil(k, retour) {
  const f = lire().fils?.[k], liste = el('ol', { class: 'messages', 'aria-live': 'polite' }, el('li', { class: 'note' }, 'Un instant…')), bas = el('div'), profil = el('div', { class: 'profil-pret', role: 'status' }), accord = el('div', { class: 'profil-pret', id: 'accord-pret' }); let montres = null, dernier = null, pose = false;
  const plus = b('second', 'Bloquer, signaler, effacer', () => proteger(k, dernier, () => montrerFil(k, retour)), { id: 'proteger', disabled: true });
  const d = ecran(f?.nom != null ? nomDePret(f.nom) : 'Conversation', retour, el('p', { class: 'chiffre-pret' }, picto('cadenas', 18), el('span', {}, 'Chiffrée d’un téléphone à l’autre. Effacée 30 jours après le dernier message, ou après le retour prévu d’un prêt.')), profil, accord, liste, bas, plus), n = tour;
  // Montrer son profil n'a de sens que des deux côtés d'une vraie discussion : après la première réponse.
  const quiSeMontre = () => {
    if (!liens.profil || !montres || !dernier) return; const parle = dernier.messages.some(m => m.moi) && dernier.messages.some(m => !m.moi);
    profil.replaceChildren(...[montres.sien ? b('second', 'Voir son profil', agir(() => liens.profil(montres.sien)), { id: 'voir-profil' }) : null, montres.mien ? el('p', { class: 'note' }, 'Cette personne peut voir ton profil.') : parle ? b('second', 'Montrer mon profil', agir(() => confirmerProfil(k, () => montrerFil(k, retour))), { id: 'montrer-profil' }) : null].filter(Boolean));
  };
  let signes = 0; const quiSigne = async x => {
    const moi = ++signes, revenir = () => montrerFil(k, retour), r = await blocAccord({ k, fil: x, ecran, retour: revenir, nomPret: nomDePret(lire().nom), moi: k.split('_').find(c => c !== x.autre), autre: x.autre, objets: aPreter(lireMateriel()), envoyer: async (piece, mot) => { await (await api()).fil.repondre(k, piece.type === 'accord' ? 'Accord envoyé, à lire et signer' : 'Accord signé', piece); revenir(); dire(mot); } });
    if (n !== tour || moi !== signes) return; accord.replaceChildren(...r.blocs); if (r.enPret !== !!lire().fils?.[k]?.pret) noterFil(k, { pret: r.enPret }); if (r.enPret) api().then(s => s.fil.prolonger(k)).catch(() => {});
  };
  const montrer = x => {
    if (n !== tour) return; dernier = x; plus.disabled = false; quiSeMontre(); quiSigne(x); const p = x.messages.find(m => !m.moi && m.nom != null), demande = x.messages.find(m => m.objets?.length); noterFil(k, { ...(p ? { nom: p.nom } : {}), ...(demande ? { objets: demande.objets } : {}), vu: Date.now() }); if (p) $('t-pret').textContent = nomDePret(p.nom); badge();
    liste.replaceChildren(...x.messages.map(m => { const corps = m.illisible ? el('em', {}, 'Message illisible sur ce téléphone.') : m.cache ? el('span', {}, 'Message caché : il contient des mots blessants. ', b('lien', 'Le voir', ev => ev.currentTarget.parentNode.replaceChildren(m.texte))) : m.texte, brut = m.illisible || m.cache || m.piece ? {} : { translate: 'no' }; return el('li', { class: m.moi ? 'moi' : null }, el('span', { class: 'cache' }, m.moi ? 'Toi : ' : 'L’autre personne : '), m.objets?.length ? el('strong', {}, `${enListe(m.objets)}${/^\d{4}-\d\d-\d\d$/.test(m.du) && /^\d{4}-\d\d-\d\d$/.test(m.au) ? `, ${periode(m.du, m.au)}` : ''}`) : null, el('span', brut, corps), el('small', {}, heure(m.le))); }));
    const attend = x.messages.length && x.messages.every(m => m.moi); if (attend) bas.replaceChildren(el('p', { class: 'note', id: 'attente-pret' }, 'Message envoyé. Tu pourras écrire à nouveau quand la personne aura répondu.')); else if (!pose) { pose = true; bas.replaceChildren(zoneTexte('Ce message ne peut pas partir : la conversation est fermée.', 'Envoyer', async t => (await api()).fil.repondre(k, t))); }
    d.scrollTop = d.scrollHeight;
  }, rate = e => { if (n !== tour) return; liste.replaceChildren(el('li', { class: 'alerte' }, e?.code === 'permission-denied' ? 'Cette conversation est terminée.' : enClair(e))); bas.replaceChildren(); };
  try { const s = await api(), fin = await s.fil.suivre(k, montrer, rate); if (n !== tour) return fin(); arret = fin; if (liens.profil) { const fin2 = await s.fil.profils(k, y => { if (n === tour) { montres = y; quiSeMontre(); } }); if (n !== tour) return fin2(); arret = () => { fin(); fin2(); }; } } catch (e) { rate(e); if (n === tour) bas.replaceChildren(b('second', 'Effacer cette conversation', agir(async () => { await oublier(k); }))); }
}
async function confirmerProfil(k, retour) {
  const n = tour, S = await serveur(), [p, ouvert] = await Promise.all([S.compte.monPseudo(), S.amis.estPublic()]); if (n !== tour) return;
  if (!p) return ecran('Montrer ton profil', retour, el('p', { id: 'sans-pseudo' }, 'Choisis d’abord ton pseudo dans « Mon compte » : c’est lui que cette personne verra.'), b('principal', 'Ouvrir mon compte', () => { $('pret').close(); ouvrirCompte(); }));
  ecran('Montrer ton profil', retour, el('p', {}, 'Cette personne verra ton pseudo, ', el('strong', { translate: 'no' }, `@${p}`), ouvert ? ', et ce que tu as ajouté à ton profil : ta photo et tes activités. Ton adresse et ta commune restent cachées.' : '. Ton profil est privé : elle devra te faire une demande pour voir ta photo et tes activités. Ton adresse et ta commune restent cachées.'), b('lien', 'Voir ce qu’elle verra', agir(() => liens.profil(quiSuisJe().uid)), { id: 'apercu-profil' }), el('div', { class: 'avis' }, el('strong', {}, 'Tu ne seras plus anonyme pour elle'), el('p', {}, 'Une fois vu, ton profil ne peut plus être oublié, même si tu bloques cette personne ensuite.')),
    b('principal', 'Montrer mon profil', agir(async () => { try { await (await api()).fil.montrer(k); } catch (e) { throw e?.code === 'permission-denied' ? clair('Ton profil ne peut pas être montré : la conversation est fermée.') : e; } retour(); dire('Ton profil est visible pour cette personne'); }), { id: 'confirmer-profil' }), b('second', 'Rester anonyme', retour));
}
async function oublier(k) { await (await api()).fil.effacer(k); const { [k]: _, ...fils } = lire().fils || {}; noter({ fils }); dire('Conversation effacée'); conversations(null); }
function proteger(k, x, retour) {
  const motif = el('fieldset', {}, el('legend', {}, 'Signaler pour'), el('div', { class: 'puces choix' }, MOTIFS.map(([v, t]) => el('label', {}, el('input', { type: 'radio', name: 'motif', value: v }), el('span', {}, t))))), joindre = el('input', { type: 'checkbox', name: 'joindre' }), lisibles = x.messages.filter(m => !m.illisible);
  ecran('Se protéger', retour, el('div', { class: 'bloc nom-pret' }, el('small', {}, 'Code de vérification'), el('strong', { id: 'code-pret' }, x.code), el('small', {}, 'Il doit être le même sur vos deux téléphones. Comparez-le à la remise.')),
    b('second', 'Bloquer cette personne', agir(async () => { await (await api()).bloquer(x.autre); dire('Bloqué : cette personne ne peut plus t’écrire'); conversations(null); }), { id: 'bloquer' }),
    formulaire([motif, el('label', { class: 'case' }, joindre, el('span', {}, el('strong', {}, 'Joindre les derniers messages'), el('small', {}, 'Sinon personne ne peut les lire, même pas nous.')))], 'Signaler et bloquer', async f => { const m = f.elements.motif.value; if (!m) throw clair('Choisis d’abord une raison.'); const joints = await (await api()).signaler(x.autre, m, joindre.checked ? lisibles : []); dire(joints ? 'Signalement envoyé, personne bloquée' : 'Signalement envoyé sans les messages : ils n’ont pas pu être joints'); conversations(null); }, 'danger'),
    contactPret ? el('p', { class: 'note' }, 'Pour nous écrire : ', lienContact(), '. En danger immédiat, appelle le 112.') : null, b('second', 'Effacer la conversation', agir(() => oublier(k)), { id: 'effacer-fil' }));
}

// ---- Prévenir ----
// Pas de notification quand l'app est fermée : on regarde une fois à l'ouverture, seulement si le prêt est activé.
const nouveau = x => x.le > (lire().fils?.[x.id]?.vu || 0);
let connus = []; function badge(l) { if (l) connus = l; const n = connus.filter(nouveau).length, p = $('compte-pret'); if (p) { p.textContent = n; p.hidden = !n; } for (const x of document.querySelectorAll('.nombre-pret')) { x.textContent = n; x.hidden = !n; } return n; }
export async function verifierPret() { if (!pretVisible || !lire().actif || !monProfil() || !navigator.onLine) return; try { const s = await api(); for (const [k, f] of Object.entries(lire().fils || {})) if (f.pret) await s.fil.prolonger(k).catch(() => {}); s.menage().catch(() => {}); const n = badge(await s.fil.liste()); if (n && !$('pret').open) dire(n > 1 ? `${n} conversations de prêt ont du nouveau` : 'Nouveau message pour un prêt', 'Lire', () => conversations(null)); } catch { /* on regardera la prochaine fois */ } }
// Le bloc de « Mes affaires » : emprunter et prêter, côte à côte, puis les messages.
export const pastillePret = () => { const n = connus.filter(nouveau).length; return el('b', { class: 'nombre-neuf nombre-pret', hidden: !n }, String(n)); };
export function blocPret() {
  if (!pretVisible) return null; const actif = lire().actif, n = actif ? aPreter(lireMateriel()).length : 0;
  const aller = f => async ev => { const x = ev.currentTarget; x.disabled = true; try { await session(); } catch { /* dit ensuite */ } x.disabled = false; f(); }, tuile = (id, i, t, dit, f) => el('button', { type: 'button', id, onclick: aller(f) }, el('i', {}, picto(i, 24)), el('strong', {}, t), el('small', {}, dit));
  return el('section', { class: 'prets', id: 'bloc-pret', 'aria-label': 'Prêt de matériel' }, tuile('ouvrir-emprunt', 'lieu', 'Emprunter', 'Près de chez moi', emprunter), tuile('ouvrir-pret', 'aller-retour', 'Prêter', n ? `${n} objet${n > 1 ? 's' : ''} proposé${n > 1 ? 's' : ''}` : 'Mes affaires', offrir),
    actif ? el('button', { type: 'button', class: 'second', id: 'messages-pret', onclick: () => conversations(null) }, picto('bulle', 20), el('span', {}, 'Messages de prêt'), pastillePret()) : null);
}
// `profil(uid)` ouvre le profil visible d'un autre compte. Sans lui, la discussion ne propose pas de se montrer.
let liens = { refaire: () => {} }; export function brancherPret(x) { liens = x; $('pret').addEventListener('close', () => { couper(); document.body.append($('toast')); }); $('pret').addEventListener('click', ev => { if (ev.target === ev.currentTarget) ev.currentTarget.close(); }); }
