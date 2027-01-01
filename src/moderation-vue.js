// Les signalements, lus dans l'app par la personne qui modère. Pour tous les autres, rien de cela n'apparaît.
import { cadre, monProfil, quiSuisJe, session } from './compte-vue.js';
import { dispo, enClair, serveur } from './nuage.js';
import { en64, MOTIFS as PROFIL } from './public.js';
import { MOTIFS as PRET } from './pret.js';
import { MOTIFS as PARCOURS } from './parcours.js';
import { ouvrirProfil } from './public-vue.js';
import { $, dire, ecrire, el, lireStock } from './ui.js';
// Ce téléphone retient seulement quel compte modère : les autres ne demandent rien au serveur.
const CLE = 'pm-modo', b = (classe, texte, onclick, attrs = {}) => el('button', { type: 'button', class: classe, onclick, ...attrs }, texte);
const modo = async () => (await serveur()).moderation, jour = q => new Date(q).toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
export const direMotif = k => [...PRET, ...PROFIL, ...PARCOURS].find(([x]) => x === k)?.[1] || 'Autre chose';
const agir = f => async ev => { const x = ev.currentTarget; if (x.disabled) return; x.disabled = true; try { await f(x); } catch (e) { const s = $('moderation').querySelector('.alerte') || el('p', { class: 'alerte', role: 'alert' }); s.textContent = enClair(e); x.after(s); } finally { x.disabled = false; } };
// Un geste lourd demande un second appui, à la même place.
const surement = (texte, sur, f, attrs) => { let pret = false; return b('danger', texte, async ev => { const x = ev.currentTarget; if (!pret) { pret = true; x.textContent = sur; return; } await agir(f)({ currentTarget: x }); }, attrs); };
function carte(s, l) {
  const n = l.filter(x => x.genre === s.genre && x.vise === s.vise).length, m = s.messages, fini = mot => async () => { await ouvrirModeration(); dire(mot); };
  return el('article', { class: 'bloc signalement', 'data-genre': s.genre }, el('div', {}, el('small', {}, s.genre === 'pret' ? 'Prêt de matériel' : ({ parcours: 'Itinéraire partagé', post: 'Publication du feed', commentaire: 'Commentaire du feed' })[s.genre] || 'Profil'), el('strong', {}, direMotif(s.motif)), el('small', {}, [jour(s.le), n > 1 && (s.genre === 'parcours' ? `${n} signalements contre cet itinéraire` : ['post', 'commentaire'].includes(s.genre) ? `${n} signalements` : `${n} signalements contre cette personne`)].filter(Boolean).join(', '))),
    Array.isArray(m) ? el('ol', { class: 'messages' }, m.map(x => el('li', { class: x.moi ? 'moi' : null }, el('small', {}, x.moi ? 'La personne qui signale' : 'La personne signalée'), el('span', { translate: 'no' }, x.texte)))) : s.genre === 'pret' ? el('p', { class: 'note' }, m ? 'Des messages sont joints, mais ils ont été fermés pour un autre téléphone.' : 'Aucun message joint.') : null,
    ...(s.genre === 'pret' ? [surement('Exclure du prêt', 'Oui, exclure cette personne', async () => { await (await modo()).exclurePret(s); await fini('Personne exclue, annonce retirée')(); }, { 'data-geste': 'exclure' })]
      : s.genre === 'parcours' ? [s.parcours ? el('div', { translate: 'no' }, el('strong', {}, s.parcours.nom), el('p', {}, s.parcours.texte), el('small', {}, `@${s.parcours.pseudo}`)) : el('p', { class: 'note' }, 'Cet itinéraire n’est plus partagé.'), surement('Retirer l’itinéraire', 'Oui, le retirer de la carte', async () => { await (await modo()).retirerParcours(s); await fini('Itinéraire retiré de la carte')(); }, { 'data-geste': 'parcours' })]
      : ['post', 'commentaire'].includes(s.genre) ? [s.contenu ? el('div', { translate: 'no' }, s.contenu.nom ? el('strong', {}, s.contenu.nom) : null, el('p', {}, s.contenu.texte)) : el('p', { class: 'note' }, 'Ce contenu n’est plus publié.'), s.contenu?.photos.length ? b('second', 'Voir les photos', agir(async x => { const m = await modo(), l = (await Promise.all(s.contenu.photos.map(f => m.photoPost(s, f)))).filter(Boolean); x.replaceWith(el('div', { class: 'photos-modo' }, l.map(o => el('img', { src: en64(o), alt: '' })))); }), { 'data-geste': 'photos' }) : null, s.a ? b('second', 'Voir le profil', agir(() => ouvrirProfil(s.a))) : null, s.contenu ? surement(s.c ? 'Retirer le commentaire' : 'Retirer la publication', 'Oui, retirer du feed', async () => { await (await modo()).retirerPost(s); await fini('Contenu retiré du feed')(); }, { 'data-geste': 'post' }) : null]
      : [b('second', 'Voir le profil', agir(() => ouvrirProfil(s.vise)), { 'data-geste': 'voir' }), surement('Retirer sa photo', 'Oui, retirer et bloquer sa photo', async () => { await (await modo()).retirerPhoto(s); await fini('Photo retirée')(); }, { 'data-geste': 'photo' }), surement('Retirer son pseudo', 'Oui, retirer ce pseudo', async () => { await (await modo()).retirerPseudo(s); await fini('Pseudo retiré')(); }, { 'data-geste': 'pseudo' })]),
    b('second', 'Classer sans suite', agir(async () => { await (await modo()).classer(s); await fini('Signalement classé')(); }), { 'data-geste': 'classer' }));
}
export async function ouvrirModeration() {
  const d = $('moderation'), corps = el('div', { class: 'pile', role: 'status' }, el('p', {}, 'Un instant…')); const bref = $('toast'); cadre(d, 'Signalements', corps); d.append(bref); if (!d.open) d.showModal(); d.scrollTop = 0;
  try {
    await session(); const s = await modo(); if (!await s.suisJe()) { noter(null); return corps.replaceChildren(el('p', {}, 'Cette page est réservée à la modération.')); } noter(quiSuisJe().uid); s.menage().catch(() => {});
    const [l, cle, ex] = await Promise.all([s.liste(), s.etatCle(), s.exclus()]); badge(l.length);
    corps.replaceChildren(...[cle === 'ici' ? null : el('div', { class: 'avis', id: 'cle-modo' }, el('strong', {}, cle === 'aucune' ? 'Active la lecture des messages joints' : 'Les messages joints s’ouvrent sur un autre téléphone'), el('p', {}, cle === 'aucune' ? 'Une clé sera créée sur ce téléphone. Sans elle, les signalements arrivent sans les messages.' : 'Pour les lire ici à partir de maintenant, crée une nouvelle clé. L’ancien téléphone ne lira plus les prochains, et ceux déjà reçus ne s’ouvriront pas ici.'), b('second', 'Créer la clé sur ce téléphone', agir(async () => { await s.creerCle(); dire('Clé créée'); await ouvrirModeration(); }), { id: 'creer-cle' })),
      l.length ? el('p', { class: 'note' }, 'Si quelqu’un est en danger, appelle d’abord le 17 ou le 112. Un contenu illégal se signale aussi à la police, sur internet-signalement.gouv.fr.') : el('p', { id: 'aucun-signalement' }, 'Aucun signalement en attente.'), ...l.map(x => carte(x, l)),
      ex.length ? el('details', { class: 'plus', id: 'exclus' }, el('summary', {}, `Personnes exclues : ${ex.length}`), el('ul', { class: 'fils' }, ex.map(x => el('li', {}, el('span', {}, el('strong', {}, x.nom === 'exclus' ? 'Photo de profil' : 'Prêt de matériel'), el('small', {}, [direMotif(x.motif), x.le && jour(x.le)].filter(Boolean).join(', '))), b('second', 'Rétablir', agir(async () => { await s.retablir(x); dire('Personne rétablie'); await ouvrirModeration(); })))))) : null].filter(Boolean));
  } catch (e) { corps.replaceChildren(el('p', { class: 'alerte' }, enClair(e)), b('second', 'Réessayer', ouvrirModeration)); }
}
const garde = () => lireStock(localStorage, CLE); function noter(uid) { ecrire(localStorage, CLE, uid); $('ouvrir-moderation').hidden = !uid; if (!uid) badge(0); }
function badge(n) { const p = $('compte-moderation'); p.textContent = n; p.hidden = !n; }
// Prévenue à l'ouverture de l'app. `demander` : au premier passage dans « Mon compte », on regarde si ce compte modère.
export async function verifierModeration(demander = false) {
  if (!dispo || !monProfil() || !navigator.onLine || (!demander && !garde())) return;
  try { await session(); const u = quiSuisJe(); if (!u || u.invite) return noter(null); if (!demander && garde() !== u.uid) return noter(null); const s = await modo(); if (!await s.suisJe()) return garde() && noter(null); noter(u.uid); const n = await s.combien(); badge(n); if (n && !demander && !document.querySelector('dialog[open]')) dire(n > 1 ? `${n} signalements à lire` : 'Un signalement à lire', 'Lire', ouvrirModeration); } catch { /* on regardera la prochaine fois */ }
}
export function brancherModeration() { const d = $('moderation'); $('ouvrir-moderation').hidden = !garde(); $('ouvrir-moderation').addEventListener('click', () => { $('reglages').close(); ouvrirModeration(); }); $('ouvrir-moi').addEventListener('click', () => verifierModeration(true)); d.addEventListener('click', ev => { if (ev.target === d) d.close(); }); d.addEventListener('close', () => document.body.append($('toast'))); }
