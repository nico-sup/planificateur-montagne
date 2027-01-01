// Le bouton rouge. Rien ne passe avant l'appel : il est à l'écran dès l'ouverture, les questions ne servent qu'à savoir quoi dire.
import { aujourdhui } from './sejour.js';
import { dernierePosition, ecouterPosition, noterPosition } from './derniere.js';
import { etapeDuJour } from './calendrier.js';
import { gpsPossible, natif, partagerTexte, partageTexte, PLATEFORME, suivreGps } from './natif.js';
import { anglais } from './langue.js';
import { numeros, PAYS_CONNUS } from './pays.js';
import { altitudeDe } from './relief.js';
import { situerSurTrace } from './terrain.js';
import { ecrire, lireStock } from './stockage.js';
import { casDe, CIELS, degres, FRAIS, lienSms, lienTel, messageUrgence, ordonner, refugesAppelables, reperes, texteAppel } from './urgence.js';
import { position } from './terrain.js';
import { $, dire, el, nb, picto } from './ui.js';
const CLE = 'pm-urgence', REPRISE = 30 * 6e4, ios = PLATEFORME === 'ios' || /iPhone|iPad|iPod/.test(globalThis.navigator?.userAgent || '');
let v = null;
const garder = () => ecrire(localStorage, CLE, v ? JSON.stringify({ cas: v.cas, combien: v.combien, repond: v.repond, ciel: v.ciel, pays: v.choisi, repere: v.repere, quand: Date.now() }) : null);
// Un appel fait souvent sortir de l'app, et le téléphone peut la fermer : l'écran revient tel quel.
export const urgenceEnCours = () => { try { const x = JSON.parse(lireStock(localStorage, CLE)); return x && Date.now() - x.quand < REPRISE ? x : null; } catch { return null; } };
export function fermerUrgence() { if (!v) return; v.arret?.(); v.sourd?.(); clearInterval(v.tic); clearTimeout(v.attente); v = null; garder(); }
export function ouvrirUrgence({ t = null, c = {} } = {}, avant = null) {
  const d = $('urgence'); fermerUrgence(); const j0 = t && c.date ? Math.round((Date.parse(aujourdhui()) - Date.parse(c.date)) / 864e5) : -1, j = j0 >= 0 ? etapeDuJour(t, j0) : -1;
  v = { t, c, cas: null, combien: null, repond: null, ciel: null, ...avant, choisi: avant?.pays || null, repere: avant?.repere || null, ou: dernierePosition(), etat: 'cherche', jour: j >= 0 ? j : 0, anglais: anglais() }; v.choisi ||= null; const moi = v;
  v.sourd = ecouterPosition(f => { if (v !== moi) return; const premier = !v.ou || Date.now() - v.ou.quand > FRAIS; v.ou = f; v.etat = 'trouve'; altitude(moi); majTexte(); if (premier) majPosition(); });
  suivre(moi);
  v.attente = setTimeout(() => { if (v === moi && v.etat === 'cherche') { v.etat = 'perdu'; majPosition(); majTexte(); } }, 12000); v.tic = setInterval(() => { if (!v.ou || Date.now() - v.ou.quand > 6e4) suivre(moi); if (v.ou && v.etat === 'trouve' && Date.now() - v.ou.quand > FRAIS && !$('urgence').querySelector('.lieu-urgence')?.childElementCount) majPosition(); majTexte(); }, 15000);
  dessiner(); garder(); if (!d.open) d.showModal(); d.querySelector('.corps-urgence').scrollTop = 0;
}
// Une personne bloquée ne bouge pas, et le téléphone peut alors se taire : on redemande la position tant qu'elle n'est pas fraîche, même si le guidage tourne.
function suivre(moi) {
  moi.arret?.(); if (!gpsPossible()) { moi.etat = 'refuse'; return; }
  moi.arret = suivreGps(p => { const q = p.coords; noterPosition({ p: [q.longitude, q.latitude], alt: q.altitude, precision: q.accuracy, quand: Date.now() }); }, e => { if (v === moi && !(moi.ou && Date.now() - moi.ou.quand <= FRAIS)) { moi.etat = e.code === 1 ? 'refuse' : 'perdu'; majPosition(); majTexte(); } });
}
async function altitude(moi) { if (moi.ou.alt != null || moi.lit) return; moi.lit = true; const f = moi.ou, z = await altitudeDe(f.p).catch(() => null); moi.lit = false; if (v === moi && z != null && moi.ou === f) { f.alt = Math.round(z); majTexte(); } }
const pays = () => v.choisi || v.t?.pays || null;
const contexte = () => { const frais = v.ou && (Date.now() - v.ou.quand <= FRAIS || !v.repere), ou = frais ? v.ou : v.repere ? { repere: v.repere } : v.ou, x = ou?.p && v.t?.etapes?.length ? situerSurTrace(v.t, ou.p) : null; return { ...v, ou, ici: x && x.ecart < 300 ? x : null }; };
const fermer = () => { fermerUrgence(); $('urgence').close(); };
// --- Morceaux
const puces = (titre, l, val, prendre) => el('fieldset', { class: 'question' }, el('legend', {}, titre), el('div', { class: 'reponses' }, l.map(([x, texte]) => el('button', { type: 'button', 'aria-pressed': String(val === x), onclick: () => { prendre(val === x ? null : x); garder(); dessiner(); } }, texte))));
function appels() {
  const n = numeros(pays()), l = n.secours;
  return el('div', { class: 'barre-appel' }, el('div', { class: 'boutons-appel' }, l.map(x => el('a', { class: 'appel', href: lienTel(x.num), 'aria-label': `Appeler le ${x.num}, ${x.nom}` }, picto('telephone', 26), el('span', {}, l.length > 1 ? x.num : `Appeler le ${x.num}`, l.length > 1 ? el('small', {}, x.court) : null)))),
    el('p', {}, !n.sur ? 'Le 112 marche dans toute l’Europe et dans beaucoup d’autres pays. Ailleurs, vérifie le numéro local plus bas.' : l.length === 1 && l[0].note ? `${l[0].note}.` : `Demande « ${n.mot} ». C’est l’opérateur qui envoie l’hélicoptère.`));
}
function majPosition() { const b = $('urgence').querySelector('.lieu-urgence'); if (b && v) b.replaceChildren(...lieu()); }
function lieu() {
  const mesure = v.ou && Date.now() - v.ou.quand <= FRAIS, l = v.t?.etapes || [];
  const etat = mesure ? null : { cherche: 'Recherche de ta position… Mets-toi à découvert si tu peux.', refuse: `Position bloquée par le téléphone. Autorise-la dans les réglages, pour ${natif ? 'l’app' : 'ce site'}.`, perdu: 'Le téléphone ne capte pas les satellites ici.', trouve: 'La position n’est plus à jour.' }[v.etat];
  if (mesure) return [];
  const choix = l.length ? [el('p', {}, 'Touche le dernier endroit que tu as reconnu :'), l.length > 1 ? el('div', { class: 'reponses jours-urgence', role: 'group', 'aria-label': 'Journée' }, l.map((_, j) => el('button', { type: 'button', 'aria-pressed': String(j === v.jour), onclick: () => { v.jour = j; majPosition(); } }, `J${j + 1}`))) : null, el('div', { class: 'reponses reperes', role: 'group', 'aria-label': 'Dernier endroit reconnu' }, reperes(v.t, v.jour).map(r => el('button', { type: 'button', 'aria-pressed': String(v.repere?.nom === r.nom && v.repere?.j === v.jour), onclick: () => { v.repere = v.repere?.nom === r.nom && v.repere?.j === v.jour ? null : { ...r, j: v.jour }; garder(); majPosition(); majTexte(); } }, r.nom)))] : [];
  return [el('p', { class: 'alerte' }, etat), ...choix.filter(Boolean)];
}
function majTexte() {
  const b = $('urgence').querySelector('.a-lire'); if (!b || !v) return; const x = contexte(), p = x.ou?.repere?.coord || x.ou?.p, lignes = texteAppel(x, v.anglais), cle = lignes.join('|'); if (b.dataset.cle === cle) return; b.dataset.cle = cle;
  b.replaceChildren(...lignes.map(l => el('p', { class: p && l.includes(position(p)) ? 'coord' : null, lang: v.anglais ? 'en' : 'fr', translate: 'no' }, l)), ...(p ? [el('p', { class: 'note' }, `En degrés et minutes : ${degres(p)}.`)] : []));
}
const deplie = (nom, ouvert, ...x) => el('details', { class: 'plus', open: ouvert }, el('summary', {}, nom), ...x);
const ligneNumero = (num, nom, note, href) => el('li', {}, el('a', { href: href || lienTel(num) }, picto('telephone', 20), el('span', {}, el('strong', {}, nom), note ? el('small', {}, note) : null), el('b', {}, num)));
function tousNumeros() {
  const n = numeros(pays()), refuges = refugesAppelables(v.t, v.ou?.p), noms = new Intl.DisplayNames(['fr'], { type: 'region' }), l = PAYS_CONNUS.map(p => [p, noms.of(p.toUpperCase())]).sort((a, b) => a[1].localeCompare(b[1], 'fr'));
  return deplie('Tous les numéros utiles', !!v.numeros, el('label', { class: 'pays-urgence' }, 'Pays où tu te trouves', el('select', { onchange: ev => { v.choisi = ev.target.value || null; v.numeros = true; garder(); dessiner(); } }, el('option', { value: '' }, v.t?.pays && !PAYS_CONNUS.includes(v.t.pays) ? 'Autre pays' : 'Celui du séjour'), l.map(([p, x]) => el('option', { value: p, selected: p === pays() }, x)))),
    el('ul', { class: 'numeros' }, [...n.secours, ...n.autres].map(x => ligneNumero(x.num, x.nom, x.note)), n.sms ? ligneNumero(n.sms.num, 'Urgence par SMS', n.sms.note, lienSms(n.sms.num, messageUrgence(contexte()), ios)) : null), n.app ? el('p', { class: 'note' }, n.app) : null,
    refuges.length ? el('h3', {}, 'Les refuges du séjour') : null, refuges.length ? el('ul', { class: 'numeros' }, refuges.map(x => ligneNumero(x.num, x.nom, x.loin != null ? `à ${x.loin < 950 ? `${Math.round(x.loin / 50) * 50} m` : `${nb(x.loin / 1000)} km`} à vol d’oiseau` : ''))) : null);
}
function dessiner() {
  const d = $('urgence'), haut = d.querySelector('.corps-urgence')?.scrollTop || 0, c = casDe(v.cas), n = numeros(pays()), hiver = v.c.saison === 'hiver', dejaOuvert = [...d.querySelectorAll('details')].map(x => x.open); if (dejaOuvert.length) v.numeros ||= dejaOuvert.at(-1);
  const partager = async copie => { const texte = messageUrgence(contexte(), v.anglais); try { if (copie) { await navigator.clipboard.writeText(texte); dire('Message copié'); } else if (await partagerTexte(texte, true) === 'copie') dire('Message copié'); } catch { dire('L’envoi n’a pas marché : lis le message au téléphone'); } };
  d.replaceChildren(el('div', { class: 'tete-feuille' }, el('h2', { id: 't-urgence' }, 'Urgence'), el('button', { type: 'button', class: 'rond', 'aria-label': 'Fermer', onclick: fermer }, picto('fermer'))),
    el('div', { class: 'corps-urgence' },
      c ? el('div', { class: 'cas-choisi' }, el('i', {}, picto(c.picto, 26)), el('strong', {}, c.nom), el('button', { type: 'button', class: 'lien', onclick: () => { v.cas = null; garder(); dessiner(); } }, 'Changer'))
        : el('section', {}, el('h3', {}, 'Que se passe-t-il ?'), el('div', { class: 'cas-urgence' }, ordonner({ hiver, activite: v.c.activite }).map(x => el('button', { type: 'button', 'data-cas': x.cle, onclick: () => { v.cas = x.cle; if (!x.vie) v.repond = null; garder(); dessiner(); d.querySelector('.corps-urgence').scrollTop = 0; } }, el('i', {}, picto(x.picto, 26)), el('span', {}, el('strong', {}, x.nom), el('small', {}, x.detail)))))),
      c ? el('ol', { class: 'faire' }, c.faire.map(x => el('li', {}, x))) : null,
      c ? puces('Combien de personnes à secourir ?', [[1, '1'], [2, '2'], [3, '3 ou plus']], v.combien, x => { v.combien = x; }) : null,
      c?.vie ? puces('Elle répond quand tu lui parles ?', [[true, 'Oui'], [false, 'Non']], v.repond, x => { v.repond = x; }) : null,
      c?.vie && v.repond === false ? el('p', { class: 'alerte forte' }, 'Elle ne respire pas normalement ? Appelle, mets le haut-parleur et commence le massage cardiaque : l’opérateur te guide.') : null,
      c ? puces('Le ciel, là où tu es ?', Object.entries(CIELS).map(([k, x]) => [k, x[0]]), v.ciel, x => { v.ciel = x; }) : null,
      el('section', { class: 'lecture' }, el('div', { class: 'tete-lecture' }, el('h3', {}, 'À lire au téléphone'), el('button', { type: 'button', class: 'lien', 'aria-pressed': String(v.anglais), onclick: () => { v.anglais = !v.anglais; dessiner(); } }, v.anglais ? 'En français' : 'En anglais')), el('div', { class: 'lieu-urgence' }, lieu()), el('div', { class: 'a-lire', role: 'status' }), el('p', { class: 'note' }, 'Ajoute ton numéro de téléphone. Ne raccroche pas avant que l’opérateur te le dise, puis garde la ligne libre.'),
        el('div', { class: 'rang' }, el('button', { type: 'button', class: 'second', onclick: () => partager(false) }, partageTexte() ? 'Envoyer ce message' : 'Copier ce message'), n.sms ? el('a', { class: 'second', href: lienSms(n.sms.num, messageUrgence(contexte()), ios), onclick: ev => { ev.currentTarget.href = lienSms(n.sms.num, messageUrgence(contexte()), ios); } }, 'Je ne peux pas parler : SMS au 114') : null)),
      deplie('Quand l’hélicoptère arrive', false, el('div', { class: 'signaux' }, el('div', {}, el('i', { class: 'signe' }, signe(true)), el('strong', {}, 'Oui, j’ai besoin d’aide'), el('small', {}, 'Debout, les deux bras levés : un Y.')), el('div', {}, el('i', { class: 'signe' }, signe(false)), el('strong', {}, 'Non, pas besoin'), el('small', {}, 'Un bras levé, l’autre baissé : un N.'))), el('ul', {}, ['Reste sur place, dos au vent, avec un vêtement voyant.', 'Range tout ce qui peut s’envoler : sacs, vestes, couverture de survie.', 'N’approche jamais sans signe de l’équipage.'].map(x => el('li', {}, x)))),
      deplie('Pas de réseau ?', false, el('ul', {}, ['Compose le 112 quand même : il passe par n’importe quel opérateur qui capte.', 'iPhone 14 ou plus récent : compose le 112. Si l’appel échoue, l’iPhone propose d’écrire aux secours par satellite, en plein ciel.', 'Gagne un endroit dégagé seulement si c’est sans danger.', 'Au sifflet ou à la lampe : 6 signaux en une minute, une minute de pause, et recommence.', 'À plusieurs, une personne reste avec le blessé. Deux partent chercher du secours, avec le message écrit.'].map(x => el('li', {}, x)))),
      tousNumeros()), appels());
  majTexte(); const b = d.querySelector('.corps-urgence'); b.scrollTop = haut;
}
// Le Y et le N que l'équipage lit d'en haut.
const NS = 'http://www.w3.org/2000/svg', signe = oui => { const s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path'), t = document.createElementNS(NS, 'circle'); for (const [k, x] of [['viewBox', '0 0 48 56'], ['width', '48'], ['height', '56'], ['aria-hidden', 'true']]) s.setAttribute(k, x); t.setAttribute('cx', 24); t.setAttribute('cy', 13); t.setAttribute('r', 5); p.setAttribute('d', oui ? 'M24 20v18M24 24L10 8M24 24L38 8M24 38l-6 14M24 38l6 14' : 'M24 20v18M24 24L10 8M24 24l14 14M24 38l-6 14M24 38l6 14'); s.append(t, p); return s; };
$('urgence').addEventListener('close', fermerUrgence);
