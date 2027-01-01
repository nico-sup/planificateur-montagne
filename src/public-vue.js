// Le profil visible : le mien, que je règle dans « Mon compte », et celui d'une personne de mon groupe, en lecture seule.
import { cadre, formulaire, quiSuisJe } from './compte-vue.js';
import { noterPublic, profilPublic } from './amis.js';
import { portraitGarde, noterPortrait, pseudoGarde } from './mien.js';
import { enClair, serveur } from './nuage.js';
import { contactPret } from './pret-reglage.js';
import { bilan } from './defi.js';
import { defiDe } from './defi-vue.js';
import { carre, COTE, denuder, en64, jpegNu, MOTIFS, nomPratique, POIDS, PRATIQUES } from './public.js';
import { lireStock, ecrire } from './stockage.js';
import { $, dire, el, picto } from './ui.js';
const clair = t => Object.assign(new Error(t), { clair: true });
// Redessinée sur ce téléphone avant tout envoi : ce qui part est une petite image neuve, sans rien de caché.
export async function preparerPhoto(f) {
  const u = URL.createObjectURL(f), i = new Image(); i.src = u;
  try {
    try { await i.decode(); } catch { throw clair('Cette image ne s’ouvre pas. Choisis une autre photo.'); }
    const { x, y, c } = carre(i.naturalWidth, i.naturalHeight), t = document.createElement('canvas'), g = t.getContext('2d'); if (c < 40) throw clair('Cette image est trop petite. Choisis une autre photo.'); t.width = t.height = COTE; g.fillStyle = '#fff'; g.fillRect(0, 0, COTE, COTE); g.imageSmoothingQuality = 'high'; g.drawImage(i, x, y, c, c, 0, 0, COTE, COTE);
    for (const q of [.82, .7, .55, .4, .25]) { const b = await new Promise(ok => t.toBlob(ok, 'image/jpeg', q)), o = b && denuder(new Uint8Array(await b.arrayBuffer())); if (o && o.length <= POIDS && jpegNu(o)) return o; }
    throw clair('Cette photo n’a pas pu être préparée. Choisis-en une autre.');
  } finally { URL.revokeObjectURL(u); }
}
export const portrait = (src, taille = 96) => el('span', { class: 'portrait', style: `--t:${taille}px` }, src ? el('img', { src, alt: '', width: taille, height: taille, decoding: 'sync' }) : picto('personne', Math.round(taille * .5)));
// Une photo s'ouvre en plus grand d'un appui ; un autre appui, n'importe où, la referme.
function agrandir(src) {
  const d = el('dialog', { id: 'photo-grande', 'aria-label': 'Photo de profil', onclick: () => d.close() }, el('img', { src, alt: '', width: COTE, height: COTE }), el('button', { type: 'button', class: 'second' }, 'Fermer'));
  d.addEventListener('close', () => d.remove()); document.body.append(d); d.showModal();
}
export const portraitTouchable = (src, taille) => (src ? el('button', { type: 'button', class: 'voir-portrait', 'aria-label': 'Voir la photo en grand', onclick: () => agrandir(src) }, portrait(src, taille)) : portrait(src, taille));
const fiche = x => el('div', { class: 'fiche-publique' }, portraitTouchable(x.photo, 120), el('strong', { class: 'arobase', translate: 'no' }, `@${x.pseudo}`), x.prive ? el('p', {}, 'Ce profil est privé. Tu verras sa photo et ses activités quand la personne aura accepté ta demande.') : null, x.activites.length ? el('ul', { class: 'pratiques', 'aria-label': 'Activités' }, x.activites.map(k => el('li', {}, nomPratique(k)))) : null);
// ---- Le mien ----
// La bulle du haut et la page « Profil » suivent tout de suite.
const garderPortrait = x => { noterPortrait(x); document.dispatchEvent(new Event('portrait')); };
let mien = null;
export function monPublic() {
  const boite = el('div', { class: 'bloc', id: 'mon-public' }), uid = quiSuisJe()?.uid; if (mien?.uid !== uid) mien = null;
  const envoyer = async (x, mot) => { const neuf = await (await serveur()).compte.montrer(x); mien = { uid, public: mien?.public ?? false, ...neuf, photo: neuf.photo ? en64(neuf.photo) : null }; garderPortrait(mien.photo); dessiner(); dire(mot); };
  function dessiner() {
    const p = pseudoGarde(), a = mien?.activites || [], photo = mien ? mien.photo : portraitGarde(), souci = el('p', { class: 'alerte', role: 'alert', hidden: true }), essayer = async (b, f) => { b.disabled = true; souci.hidden = true; try { await f(); } catch (e) { const x = e?.code === 'permission-denied' && await (await serveur()).moderation.photoExclue().catch(() => null); souci.textContent = x ? `Ton profil visible a été retiré le ${new Date(x.le).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}. Raison : ${MOTIFS.find(([k]) => k === x.motif)?.[1] || 'non-respect des règles'}. Pour contester, écris à ${contactPret}.` : enClair(e); souci.hidden = false; } finally { b.disabled = false; } };
    const f = el('input', { type: 'file', accept: 'image/*', id: 'photo-profil', hidden: true }), choisir = el('button', { type: 'button', class: 'second', id: 'choisir-photo', disabled: !mien, onclick: () => f.click() }, photo ? 'Changer la photo' : 'Ajouter une photo');
    f.addEventListener('change', () => { const x = f.files[0]; f.value = ''; if (x) essayer(choisir, async () => envoyer({ activites: a, photo: await preparerPhoto(x) }, 'Photo enregistrée')); });
    const oter = photo && mien ? el('button', { type: 'button', class: 'lien', id: 'oter-photo', onclick: ev => essayer(ev.currentTarget, () => envoyer({ activites: a, photo: null }, 'Photo supprimée')) }, 'Supprimer la photo') : null;
    const cases = el('fieldset', { disabled: !mien }, el('legend', {}, 'Tes activités (facultatif)'), el('div', { class: 'puces choix', id: 'mes-pratiques' }, PRATIQUES.map(([k, t]) => { const c = el('input', { type: 'checkbox', value: k, checked: a.includes(k) }); c.addEventListener('change', () => essayer(cases, () => envoyer({ activites: c.checked ? [...a, k] : a.filter(z => z !== k) }, 'Profil visible mis à jour')).then(() => { if (!souci.hidden) c.checked = !c.checked; })); return el('label', {}, c, el('span', {}, t)); })));
    // Deux choix, dits en clair. Rien ne change pour les itinéraires de la carte, partagés un par un.
    const ouvert = mien ? mien.public : profilPublic(), qui = el('fieldset', { disabled: !mien, id: 'qui-voit' }, el('legend', {}, 'Mon profil est'), el('div', { class: 'segments' }, [[false, 'Privé'], [true, 'Public']].map(([v, t]) => { const c = el('input', { type: 'radio', name: 'profil-public', value: v ? 'public' : 'prive', checked: v === ouvert }); c.addEventListener('change', () => essayer(qui, async () => { await (await serveur()).amis.rendrePublic(v); mien.public = v; noterPublic(v); dessiner(); dire(v ? 'Ton profil est public' : 'Ton profil est privé'); }).then(() => { if (!souci.hidden) for (const i of qui.querySelectorAll('input')) i.checked = (i.value === 'public') === mien.public; })); return el('label', {}, c, el('span', {}, t)); })),
      el('p', { class: 'note' }, ouvert ? 'Toute personne qui a un compte peut voir ton profil et s’abonner à toi.' : 'Les autres voient seulement ton pseudo. Tu acceptes chaque demande : la personne peut alors voir ton profil.'));
    boite.replaceChildren(el('h3', {}, 'Ce que les autres voient'), qui, el('details', { class: 'plus', id: 'qui-voit-quoi' }, el('summary', {}, 'Qui voit quoi ?'), el('p', {}, 'Quand tu demandes à une personne d’être ami, ou que tu t’abonnes à elle, elle voit aussi ton profil. Tes abonnés actuels le gardent si tu passes en privé : tu peux les retirer dans « Amis ». Ton défi s’y ajoute seulement si tu l’as choisi. Jamais ton e-mail, ta position, tes séjours ni tes tracés sur ce profil. Un itinéraire que tu partages sur la carte reste visible par tous, avec ton pseudo.')), el('div', { class: 'rang mon-portrait' }, portraitTouchable(photo, 72), el('div', {}, f, choisir, oter)), el('p', { class: 'note' }, 'La photo est facultative, et peut être un paysage ou un dessin. Le lieu et la date cachés dedans sont retirés avant l’envoi.'), cases, souci, mien ? el('button', { type: 'button', class: 'lien', id: 'voir-comme', onclick: () => { $('moi').close(); ouvrirProfil(uid); } }, 'Voir mon profil comme les autres') : '');
  }
  dessiner(); if (!mien) serveur().then(s => Promise.all([s.compte.publicDe(uid), s.amis.estPublic()])).then(([x, ouvert]) => { if (x?.prive) throw new Error(); noterPublic(ouvert); mien = { uid, public: ouvert, activites: x?.activites || [], photo: x?.photo ? en64(x.photo) : null }; garderPortrait(mien.photo); dessiner(); }).catch(() => { boite.append(el('p', { class: 'note' }, 'Pas de réponse du serveur : tu pourras modifier ton profil visible plus tard.')); });
  return boite;
}
// ---- Celui d'une autre personne ----
const CLE = 'pm-masques', masques = () => { try { return JSON.parse(lireStock(localStorage, CLE)) || []; } catch { return []; } };
function montrerFiche(x, moi = false, dit = null) {
  const d = $('personne'), cachee = !moi && masques().includes(x.uid), basculer = () => { ecrire(localStorage, CLE, JSON.stringify(cachee ? masques().filter(u => u !== x.uid) : [...masques(), x.uid].slice(-200))); montrerFiche(x); };
  cadre(d, 'Profil', dit ? el('p', { class: 'note', role: 'status' }, dit) : null, fiche(cachee ? { ...x, photo: null } : x), cachee ? el('p', { class: 'note' }, 'Tu as masqué la photo de cette personne.') : null, moi ? el('p', { class: 'note' }, 'Voilà tout ce que les autres voient sur ton profil.') : null,
    moi || dit ? null : actions(x.pseudo), x.defi ? defiDe(bilan(x.defi)) : null, !moi && x.photo ? el('button', { type: 'button', class: 'second', id: 'masquer-photo', onclick: basculer }, cachee ? 'Montrer la photo' : 'Masquer la photo') : null,
    moi ? null : el('details', { class: 'plus', id: 'signaler-profil' }, el('summary', {}, 'Signaler ce profil'), el('p', {}, 'La personne n’en saura rien. Sa photo sera masquée sur ton téléphone.'), formulaire([el('fieldset', {}, el('legend', {}, 'Que se passe-t-il ?'), el('div', { class: 'puces choix' }, MOTIFS.map(([k, t], i) => el('label', {}, el('input', { type: 'radio', name: 'motif', value: k, checked: !i }), el('span', {}, t)))))], 'Envoyer le signalement', async f => { await (await serveur()).compte.signalerProfil(x.uid, f.elements.motif.value); if (!masques().includes(x.uid)) ecrire(localStorage, CLE, JSON.stringify([...masques(), x.uid].slice(-200))); montrerFiche(x, false, 'Signalement envoyé'); }, 'danger')));
  if (!d.open) d.showModal();
}
export async function ouvrirProfil(uid) {
  const d = $('personne'); cadre(d, 'Profil', el('p', { role: 'status' }, 'Un instant…')); if (!d.open) d.showModal(); let ferme = false; d.addEventListener('close', () => { ferme = true; }, { once: true });
  try { const S = await serveur(), c = S.compte, [pseudo, x, defi] = await Promise.all([c.pseudoDe(uid), c.publicDe(uid), S.defi.de(uid).catch(() => null)]); if (ferme) return; if (!pseudo) return cadre(d, 'Profil', el('p', {}, 'Cette personne n’a plus de profil visible.')); montrerFiche({ uid, pseudo, activites: x?.activites || [], photo: x?.photo ? en64(x.photo) : null, prive: !!x?.prive, defi }, uid === quiSuisJe()?.uid); }
  catch (e) { if (!ferme) cadre(d, 'Profil', el('p', { class: 'alerte' }, enClair(e))); }
}
// Depuis un pseudo seul : un auteur de la carte, un abonnement. Sans accès, on ne montre que ce pseudo.
export async function ouvrirProfilDe(pseudo) {
  const d = $('personne'); cadre(d, 'Profil', el('p', { role: 'status' }, 'Un instant…')); if (!d.open) d.showModal(); let ferme = false; d.addEventListener('close', () => { ferme = true; }, { once: true });
  try { const uid = quiSuisJe() ? await (await serveur()).amis.compteDe(pseudo) : null; if (ferme) return; if (uid) return ouvrirProfil(uid); cadre(d, 'Profil', fiche({ pseudo, activites: [], photo: null, prive: true }), actions(pseudo)); }
  catch (e) { if (!ferme) cadre(d, 'Profil', el('p', { class: 'alerte' }, enClair(e))); }
}
let boutonsAmi = () => []; const actions = p => { const l = boutonsAmi(p).filter(Boolean); return l.length ? el('div', { class: 'gestes-profil' }, l) : null; };
export const brancherPublic = (f = boutonsAmi) => { boutonsAmi = f; $('personne').addEventListener('click', ev => { if (ev.target === $('personne')) $('personne').close(); }); };
