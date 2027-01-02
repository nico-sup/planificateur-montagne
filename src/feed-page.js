// La page du feed : ce qu'elle va chercher, et ses feuilles (publier, commentaires, plus de choix).
import { profilPublic } from './amis.js';
import { morceaux, temps } from './activite.js';
import { mesLiens } from './amis-vue.js';
import { choixBouts, distanceDe, garderBouts, habitude, ronds } from './avis-vue.js';
import { cadre, formulaire, ouvrirCompte, quiSuisJe, session } from './compte-vue.js';
import { NOMS, pictoDe } from './defi.js';
import { enPost, moment, MOT_MAX, NOM_MAX, PHOTO_MAX, PHOTOS_MAX, souciCommentaire, VULGAIRE } from './feed.js';
import { pageFeed, vignette } from './feed-vue.js';
import { direMotif } from './moderation-vue.js';
import { estInvite, portraitGarde, pseudoGarde } from './mien.js';
import { dispo, enClair, serveur } from './nuage.js';
import { MOTIFS, tagsPropres, TAGS } from './parcours.js';
import { denuder, en64, jpegNu } from './public.js';
import { ouvrirProfil, portrait } from './public-vue.js';
import { $, dire, ecrire, el, km, lireStock, picto } from './ui.js';
const clair = t => Object.assign(new Error(t), { clair: true }), F = async () => (await serveur()).feed, D = () => $('feed'), b = (classe, texte, onclick, plus = {}) => el('button', { type: 'button', class: classe, onclick, ...plus }, texte);
const pret = () => dispo && !estInvite() && !!pseudoGarde(), avecCompte = suite => pret() || (ouvrirCompte(suite, 'Pour voir et publier des activités, il faut un compte et un pseudo.'), false);
const liste = k => ({ lire: () => { try { const l = JSON.parse(lireStock(localStorage, k)); return Array.isArray(l) ? l.filter(x => typeof x === 'string') : []; } catch { return []; } }, mettre(x, oui, max) { const l = this.lire().filter(y => y !== x); ecrire(localStorage, k, JSON.stringify(oui ? [...l, x].slice(-max) : l)); } });
// `AFAIRE` : « compte/publication ». `MASQUES` : des comptes bloqués et des publications signalées, à ne plus montrer.
const AFAIRE = liste('pm-a-faire'), BRAVOS = liste('pm-feed-bravos'), MASQUES = liste('pm-feed-masques'), ref = x => `${x.uid}/${x.id}`;
let liens = {}, E = { ou: 'amis', type: '', l: [], etat: '', suite: null, quand: 0, cle: '' }, tour = 0; const gens = new Map(), comptes = new Map(), photos = new Map();
const montrable = a => !!(a.x.salle || a.x.dit || morceaux(a.x).length);
const page = () => document.body.dataset.vue === 'feed', perime = () => { E.quand = 0; };
// ---- Aller chercher ----
const personne = uid => { if (!gens.has(uid)) gens.set(uid, serveur().then(async s => { const [pseudo, x] = await Promise.all([s.compte.pseudoDe(uid), s.compte.publicDe(uid).catch(() => null)]); return { pseudo, portrait: x?.photo ? en64(x.photo) : null }; }).catch(e => { gens.delete(uid); throw e; })); return gens.get(uid); };
async function habiller(l) {
  const moi = quiSuisJe()?.uid, bravos = new Set(BRAVOS.lire()), faits = new Set(AFAIRE.lire()), caches = new Set(MASQUES.lire());
  return (await Promise.all(l.filter(x => !caches.has(x.uid) && !caches.has(x.id)).map(async x => { const mien = x.uid === moi, q = mien ? { pseudo: pseudoGarde(), portrait: portraitGarde() } : await personne(x.uid); return q.pseudo ? { ...x, ...q, moi: mien, bravo: bravos.has(x.id), garde: faits.has(ref(x)) } : null; }))).filter(Boolean);
}
async function amis() {
  const f = await F(), r = await mesLiens(), uids = new Set([quiSuisJe().uid, ...(r?.amis || []).map(a => a.uid)]);
  for (const u of await Promise.all((r?.suivis || []).map(async s => { if (!comptes.has(s.b)) { const u = await f.compteDe(s.b); if (u) comptes.set(s.b, u); return u; } return comptes.get(s.b); }))) uids.add(u);
  return (await Promise.all([...uids].filter(Boolean).map(f.de))).flat();
}
const aFaire = async () => { const f = await F(), l = AFAIRE.lire(); return (await Promise.all(l.map(async r => { const [u, i] = r.split('/'), x = await f.lire(u, i); if (!x) AFAIRE.mettre(r, false); return x; }))).filter(Boolean); };
async function charger(plus = false) {
  const n = ++tour, cle = `${E.ou}|${E.ou === 'tous' ? E.type : ''}|${pseudoGarde()}`; if (!plus && cle === E.cle && Date.now() - E.quand < 12e4) { if (E.ou === 'amis') annoncer(E.l); return dessiner(); } if (cle !== E.cle) { E.l = []; E.suite = null; } E.cle = cle; E.etat = 'attend'; dessiner();
  try {
    await session(); let l, suite = null; if (E.ou === 'tous') { const r = await (await F()).tous(E.type, plus ? E.suite : null); suite = r.suite; l = r.l; } else l = await (E.ou === 'amis' ? amis() : aFaire());
    l = await habiller(l); if (n !== tour) return; if (plus) { const ids = new Set(E.l.map(x => x.id)); l = [...E.l, ...l.filter(x => !ids.has(x.id))]; } Object.assign(E, { l, suite, etat: '', quand: Date.now() }); if (E.ou === 'amis') annoncer(l);
  } catch (e) { if (n !== tour) return; E.etat = enClair(e); perime(); }
  dessiner();
}
function dessiner() {
  if (!page()) return; const v = $('vue-feed'), glisse = v.querySelector('.types-feed')?.scrollLeft || 0;
  v.replaceChildren(...pageFeed(E.l, { ...E, suite: E.suite && (() => charger(true)), changer: k => { if (k === 'afaire' || E.ou === 'afaire') E.type = ''; E.ou = k; charger(); }, filtrer: k => { E.type = k; if (E.ou === 'tous') charger(); else dessiner(); }, publier: () => avecCompte(choisirActivite) && choisirActivite(), inviter: () => liens.amis(), reprendre: () => { perime(); charger(); }, faire: { ...gestes, ...(E.ou === 'afaire' ? { preparer: x => liens.refaire(x.lignes, x.nom) } : {}) } })); const t = v.querySelector('.types-feed'); if (t) t.scrollLeft = glisse;
}
export function listerFeed(force = false) { if (force) perime(); if (!pret()) { Object.assign(E, { l: [], etat: '', suite: null, cle: '' }); return dessiner(); } return charger(); }
// ---- Du nouveau ? ----
// Lu à l'accueil, au plus toutes les dix minutes, et gardé pour la page : l'ouvrir ensuite ne redemande rien.
const VU = 'pm-feed-vu'; let neufs = [], veille = 0;
function annoncer(l) { neufs = l.filter(x => !x.moi).sort((a, b) => b.le - a.le); if (page() && E.ou === 'amis' && neufs[0]) ecrire(localStorage, VU, String(Math.max(neufs[0].le, +lireStock(localStorage, VU) || 0))); montrerNeufs(); }
function montrerNeufs() {
  const vu = +lireStock(localStorage, VU) || 0, n = pret() ? neufs.filter(x => x.le > vu).length : 0, x = pret() ? neufs[0] : null, p = $('nombre-feed'), c = $('accueil-feed');
  p.hidden = !n; p.textContent = n > 9 ? '9+' : n; $('ouvrir-feed').setAttribute('aria-label', n ? `Feed : les activités de tes amis, ${n} à voir` : 'Feed : les activités de tes amis');
  c.hidden = !dispo; c.replaceChildren(el('i', {}, vignette(x)), el('span', {}, ...(x ? [el('small', n ? { class: 'neuf' } : {}, n ? 'Nouveau dans le feed' : 'Dernière sortie des amis'), el('strong', { translate: 'no' }, x.nom), el('small', {}, el('span', { translate: 'no' }, `@${x.pseudo}`), ' · ', el('span', {}, moment(x.le)))] : [el('strong', {}, 'Le feed'), el('small', {}, 'Les sorties de tes amis')])), picto('retour', 20));
}
export async function veillerFeed(force = false) { if (force) veille = 0;
  if (!dispo) return; montrerNeufs(); if (!pret() || navigator.onLine === false || Date.now() - veille < 6e5) return; veille = Date.now();
  try { await session(); const l = await habiller(await amis()); annoncer(l); if (!page() && E.ou === 'amis') Object.assign(E, { l, suite: null, etat: '', quand: Date.now(), cle: `amis||${pseudoGarde()}` }); } catch { veille = Date.now() - 54e4; }
}
// ---- Les gestes ----
const gestes = {
  personne: x => ouvrirProfil(x.uid),
  photo: async (x, f) => { if (!photos.has(f)) { const o = await (await F()).photo(x.uid, x.id, f); if (!o) return null; if (photos.size > 30) photos.delete(photos.keys().next().value); photos.set(f, en64(o)); } return photos.get(f); },
  // Déjà fait depuis un autre téléphone : le serveur refuse le second, et c'est bien le résultat voulu.
  bravo: async (x, oui) => { try { await (await F()).bravo(x.uid, x.id, oui); BRAVOS.mettre(x.id, oui, 500); return true; } catch (e) { const l = await (await F()).lire(x.uid, x.id).catch(() => null); if (e.code === 'permission-denied' && l) { BRAVOS.mettre(x.id, oui, 500); x.nbB = l.nbB + (oui ? -1 : 1); perime(); return true; } dire(enClair(e)); return false; } },
  garder: (x, oui) => { AFAIRE.mettre(ref(x), oui, 100); dire(oui ? 'Rangée dans « À faire »' : 'Retirée de « À faire »'); if (E.ou === 'afaire' && !oui) { E.l = E.l.filter(y => y.id !== x.id); if (!E.l.some(y => y.type === E.type)) E.type = ''; dessiner(); } return true; },
  commenter: x => commentaires(x), menu: x => menu(x),
};
const ouvrir = (titre, ...x) => { const d = D(); cadre(d, titre, ...x); if (!d.open) d.showModal(); d.scrollTop = 0; };
const essayer = f => async ev => { const x = ev.currentTarget; if (x.disabled) return; x.disabled = true; try { await f(x); } catch (e) { const s = D().querySelector('.souci-feed') || el('p', { class: 'alerte souci-feed', role: 'alert' }); s.textContent = enClair(e); x.after(s); } finally { x.disabled = false; } };
// Un geste sans retour demande un second appui, à la même place.
const surement = (texte, sur, f) => { let oui = false; const g = essayer(f); return b('danger', texte, ev => { if (!oui) { oui = true; ev.currentTarget.textContent = sur; return; } g(ev); }); };
const enlever = garde => { E.l = E.l.filter(garde); dessiner(); };
function signaler(x, c = null) {
  ouvrir(c ? 'Signaler ce commentaire' : 'Signaler cette publication', el('p', {}, c ? 'La personne n’en saura rien. Ce commentaire disparaît de ton téléphone.' : 'La personne n’en saura rien. Cette publication disparaît de ton feed.'), formulaire([el('fieldset', {}, el('legend', {}, 'Que se passe-t-il ?'), el('div', { class: 'puces choix' }, MOTIFS.map(([k, t], i) => el('label', {}, el('input', { type: 'radio', name: 'motif', value: k, checked: !i }), el('span', {}, t)))))], 'Envoyer le signalement', async f => { await (await F()).signaler(x.uid, x.id, c?.id || '', f.elements.motif.value); MASQUES.mettre(c?.id || x.id, true, 300); D().close(); if (!c) enlever(y => y.id !== x.id); dire('Signalement envoyé'); }, 'danger'));
}
async function bloquer(uid, pseudo) { const s = await serveur(), r = await s.feed.bloquer(uid); if (r) await s.amis.bloquer(r.b, r.de); MASQUES.mettre(uid, true, 300); perime(); D().close(); enlever(y => y.uid !== uid); dire(`@${pseudo} est bloqué`); }
const boutonBloquer = (uid, pseudo) => surement('Bloquer cette personne', 'Oui, bloquer : elle ne verra plus rien de toi', () => bloquer(uid, pseudo));
function menu(x) {
  ouvrir(x.nom, ...(x.moi ? [b('second', 'Modifier la publication', () => modifier(x)), surement('Retirer du feed', 'Oui, retirer, avec ses photos et ses commentaires', async () => { await (await F()).supprimer(x.id); await liens.marquer(x.id, null); D().close(); enlever(y => y.id !== x.id); dire('Publication retirée'); })]
    : [b('second', 'Voir le profil', () => { D().close(); ouvrirProfil(x.uid); }), x.lignes.length ? b('second', 'Préparer cette sortie', () => { D().close(); liens.refaire(x.lignes, x.nom); }) : null, b('second', 'Signaler cette publication', () => signaler(x)), boutonBloquer(x.uid, x.pseudo)]));
}
// ---- Commentaires ----
async function commentaires(x) {
  const boite = el('div', { class: 'pile' }, el('p', { role: 'status' }, 'Un instant…')), champ = el('textarea', { id: 'mot-commentaire', name: 'texte', rows: 2, maxlength: 300, placeholder: 'Ton commentaire' }); ouvrir('Commentaires', boite);
  const compter = n => { x.nbC = Math.max(0, n); const c = document.querySelector(`[data-post="${x.id}"] [data-geste=commenter]`); if (c) { c.lastChild.textContent = x.nbC; c.setAttribute('aria-label', `Commentaires : ${x.nbC}`); } };
  const f = x.muet ? el('p', { class: 'note' }, 'Les nouveaux commentaires sont coupés sur cette publication.') : formulaire([el('div', { class: 'champ' }, el('label', { for: 'mot-commentaire' }, 'Ajouter un commentaire'), champ)], 'Envoyer', async () => { const s = souciCommentaire(champ.value); if (s === VULGAIRE) champ.value = ''; if (s) throw clair(s); await (await F()).commenter(x.uid, x.id, champ.value); champ.value = ''; compter(x.nbC + 1); await relire(); });
  async function relire() {
    const moi = quiSuisJe()?.uid, caches = new Set(MASQUES.lire()), l = (await (await F()).commentaires(x.uid, x.id)).filter(c => !caches.has(c.par) && !caches.has(c.id));
    boite.replaceChildren(...[l.length ? el('ul', { class: 'mots-feed' }, l.map(c => el('li', { 'data-mot': c.id }, el('div', {}, el('strong', { translate: c.par === moi ? null : 'no' }, c.par === moi ? 'Toi' : c.pseudo ? `@${c.pseudo}` : 'Compte effacé'), el('time', {}, new Date(c.le).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })), el('p', { translate: 'no' }, c.texte)), b('rond', picto('points', 18), () => plus(c), { 'aria-label': 'Plus de choix' })))) : el('p', { class: 'note' }, 'Pas encore de commentaire.'), f].filter(Boolean));
  }
  const plus = c => { const mien = c.par === quiSuisJe()?.uid; ouvrir('Ce commentaire', el('p', { class: 'mot-choisi', translate: 'no' }, c.texte), mien || x.moi ? surement('Supprimer le commentaire', 'Oui, le supprimer', async () => { await (await F()).decommenter(x.uid, x.id, c.id, mien); compter(x.nbC - 1); await commentaires(x); }) : null, mien ? null : b('second', 'Signaler ce commentaire', () => signaler(x, c)), mien || !c.pseudo ? null : boutonBloquer(c.par, c.pseudo), b('second', 'Retour aux commentaires', () => commentaires(x))); };
  try { await relire(); } catch (e) { boite.replaceChildren(el('p', { class: 'alerte' }, enClair(e)), b('second', 'Réessayer', () => commentaires(x))); }
}
// ---- Publier ----
// Redessinée sur ce téléphone : le lieu, la date et l'appareil écrits dans le fichier ne partent pas.
export async function preparerImage(f) {
  const u = URL.createObjectURL(f), i = new Image(); i.src = u;
  try {
    try { await i.decode(); } catch { throw clair('Cette image ne s’ouvre pas. Choisis une autre photo.'); } const g = Math.max(i.naturalWidth, i.naturalHeight); if (Math.min(i.naturalWidth, i.naturalHeight) < 40) throw clair('Cette image est trop petite. Choisis une autre photo.');
    for (const c of [1280, 1024, 800, 600]) { const r = Math.min(1, c / g), t = document.createElement('canvas'), x = t.getContext('2d'); t.width = Math.max(1, Math.round(i.naturalWidth * r)); t.height = Math.max(1, Math.round(i.naturalHeight * r)); x.fillStyle = '#fff'; x.fillRect(0, 0, t.width, t.height); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, t.width, t.height);
      for (const q of [.8, .68, .55]) { const y = await new Promise(ok => t.toBlob(ok, 'image/jpeg', q)), o = y && denuder(new Uint8Array(await y.arrayBuffer())); if (o && o.length <= PHOTO_MAX && jpegNu(o, PHOTO_MAX)) return o; } }
    throw clair('Cette photo n’a pas pu être préparée. Choisis-en une autre.');
  } finally { URL.revokeObjectURL(u); }
}
// Faite sans l'app : l'ajouter d'abord, la publier ensuite.
const oubliee = classe => b(classe, 'Ajouter une activité oubliée', () => { D().close(); liens.ajouter(); }, { id: 'oubliee-feed' });
async function choisirActivite() {
  const l = (await liens.activites()).filter(a => !a.x.feed && montrable(a)).slice(0, 12), fiche = a => el('li', {}, b('', [picto(pictoDe(a.x.type || 'rando'), 26), el('span', {}, el('strong', { translate: 'no' }, a.nom), el('small', {}, [new Date(a.x.debut).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }), a.x.km ? `${km(a.x.km)} km` : null, temps(a.x.duree)].filter(Boolean).join(', ')))], () => ouvrirPublier(a)));
  ouvrir('Publier une activité', ...(l.length ? [el('p', {}, 'Laquelle veux-tu montrer ?'), el('ul', { class: 'fils' }, l.map(fiche)), oubliee('second')] : [el('p', {}, 'Tes activités terminées apparaissent ici. Enregistre la première, puis reviens la publier.'), b('principal', 'Démarrer une activité', () => { D().close(); liens.demarrer(); }), oubliee('second')]));
}
const modifier = async x => { const a = (await liens.activites()).find(y => y.x.feed === x.id); return ouvrirPublier(a || null, x); };
export async function ouvrirPublier(a, post = null) {
  if (!avecCompte(() => ouvrirPublier(a, post))) return; ouvrir('Publier dans le feed', el('p', { role: 'status' }, 'Un instant…')); let motif = null;
  if (a?.x.feed && !post) try { await session(); const f = await F(); post = await f.lire(quiSuisJe().uid, a.x.feed); if (!post && (motif = await f.retrait(a.x.feed)) == null) await liens.marquer(a.x.feed, null); } catch (e) { return ouvrir('Publier dans le feed', el('p', { class: 'alerte' }, enClair(e)), b('second', 'Réessayer', () => ouvrirPublier(a))); }
  if (!D().open) return;
  const lignes = a ? morceaux(a.x) : [], l = ronds(), m = post ? post.cache : habitude(), bouts = lignes.length ? choixBouts(lignes, l, m) : null, choisies = (post?.photos || []).map(f => ({ f })), grille = el('div', { class: 'grille-feed' }), souci = el('p', { class: 'alerte', role: 'alert', hidden: true });
  const fichier = el('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true, id: 'photos-feed' }), ajouter = b('ajout-feed', [picto('photo', 26), el('span', {}, 'Ajouter des photos')], () => fichier.click());
  const montrer = () => grille.replaceChildren(...choisies.map((p, i) => { const im = el('img', { alt: `Photo ${i + 1}` }); if (p.src) im.src = p.src; else gestes.photo(post, p.f).then(s => { if (s) im.src = p.src = s; }).catch(() => {}); return el('figure', {}, im, b('rond', picto('fermer', 18), () => { choisies.splice(i, 1); montrer(); }, { 'aria-label': `Enlever la photo ${i + 1}` })); }), ...(choisies.length < PHOTOS_MAX ? [ajouter] : []));
  fichier.addEventListener('change', async () => { const fs = [...fichier.files]; fichier.value = ''; souci.hidden = true; ajouter.disabled = true; const place = PHOTOS_MAX - choisies.length; try { for (const f of fs.slice(0, place)) { const o = await preparerImage(f); choisies.push({ o, src: en64(o) }); montrer(); } if (fs.length > place) throw clair(`${PHOTOS_MAX} photos au plus par activité.`); } catch (e) { souci.textContent = enClair(e); souci.hidden = false; } ajouter.disabled = false; }); montrer();
  const f = formulaire([el('div', { class: 'pile' }, grille, fichier, souci),
    el('div', { class: 'champ' }, el('label', { for: 'feed-nom' }, 'Nom affiché'), el('input', { id: 'feed-nom', name: 'nom', maxlength: NOM_MAX, value: post?.nom || a.nom, autocomplete: 'off' })),
    el('div', { class: 'champ' }, el('label', { for: 'feed-texte' }, 'Un mot ', el('small', {}, 'facultatif')), el('textarea', { id: 'feed-texte', name: 'texte', rows: 3, maxlength: MOT_MAX, placeholder: 'La lumière, la neige, le fou rire du jour' }, post?.texte || '')),
    lignes.length || post?.lignes.length ? el('details', { class: 'plus' }, el('summary', {}, 'Ajouter des tags'), el('div', { class: 'puces choix' }, TAGS.map(([k, t]) => el('label', {}, el('input', { type: 'checkbox', name: 'tag', value: k, checked: (post?.tags || a?.x.monAvis?.tags || []).includes(k) }), el('span', {}, t))))) : null,
    bouts?.champs, bouts?.vue, el('label', { class: 'interrupteur-avis' }, el('input', { type: 'checkbox', name: 'parler', checked: !post?.muet }), el('span', {}, el('strong', {}, 'Autoriser les commentaires'), el('small', {}, 'Tu peux supprimer ceux que tu reçois.'))),
    el('p', { class: 'note' }, profilPublic() ? 'Ton profil est public : toute personne qui a un compte verra cette publication.' : 'Ton profil est privé : seuls tes amis et les abonnés que tu as acceptés verront cette publication.'), el('p', { class: 'note' }, 'L’heure de ta sortie, ta vitesse et le lieu caché dans tes photos ne partent pas. Vérifie que les photos ne montrent pas où tu habites, et demande leur accord aux personnes visibles.')].filter(Boolean), post ? 'Enregistrer' : 'Publier', async f => {
    if (ajouter.disabled) throw clair('Les photos se préparent encore. Attends un instant.'); const d = bouts ? distanceDe(f) : post?.cache ?? 0, champs = { nom: f.elements.nom.value, texte: f.elements.texte.value, tags: tagsPropres(new FormData(f).getAll('tag')), muet: !f.elements.parler.checked, distance: d };
    const { post: neuf, souci: s } = enPost({ nom: a?.nom || post.nom, type: a?.x.type || post?.type || await liens.type(a), km: a ? a.x.km : post.km, dplus: a ? a.x.salle ? null : a.x.dplus : post.dplus, duree: a ? a.x.duree : post.duree, debut: a ? a.x.debut : Date.now(), lignes }, champs, l); if (s) throw clair(s);
    if (bouts && !neuf.trace) throw clair('Une fois le départ et l’arrivée cachés, il ne reste rien à montrer. Choisis une distance plus courte.'); if (bouts) garderBouts(l, d); const feed = await F(), images = choisies.map(p => p.o || p.f);
    if (post) await feed.modifier(post.id, neuf, images, !!bouts && d !== post.cache); else { const id = await feed.publier(neuf, images); await liens.noter(a, { feed: id }); } perime(); D().close(); dire(post ? 'Publication modifiée' : 'Publié dans le feed', page() ? null : 'Voir', page() ? null : () => { E.ou = 'amis'; E.type = ''; liens.page(); }); if (page()) { if (!post) { E.ou = 'amis'; E.type = ''; } listerFeed(); }
  });
  ouvrir(post ? 'Modifier la publication' : 'Publier dans le feed', motif ? el('p', { class: 'avis' }, `La modération a retiré la publication précédente. Motif : ${direMotif(motif)}.`) : null, f);
}
// ---- Sur la page d'une activité ----
export const boutonPublier = a => (dispo && montrable(a) ? b('second', a.x.feed ? 'Modifier la publication' : 'Publier dans le feed', () => ouvrirPublier(a), { id: 'publier-activite' }) : null);
// Juste après « Terminer » : le bon moment pour les photos.
export const proposerPublier = a => (dispo && !a.x.feed && montrable(a) ? el('section', { class: 'carton', id: 'proposer-feed' }, el('h2', {}, 'Montre ta sortie'), el('p', { class: 'note' }, 'Ajoute tes photos et un mot. Rien ne part tant que tu n’as pas publié.'), b('principal', 'Publier dans le feed', () => ouvrirPublier(a), { id: 'publier-activite' })) : null);
export function brancherFeed(x) { liens = x; $('ouvrir-feed').hidden = !dispo; for (const k of ['ouvrir-feed', 'accueil-feed']) $(k).addEventListener('click', () => liens.page()); montrerNeufs(); document.addEventListener('visibilitychange', () => { if (!document.hidden && document.body.dataset.vue === 'form') veillerFeed(); }); D().addEventListener('click', ev => { if (ev.target === D()) D().close(); }); }
