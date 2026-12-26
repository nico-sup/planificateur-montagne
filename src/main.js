import { chargerTout, chargerZone, chercherLieu } from './services.js';
import { chercherLocal, chercherSansIA, controler, DEFAUT, nettoyer, rayon } from './planner.js';
import { concevoir, configurer, conso, Conversation, expliquer, MODELES, pret, rediger } from './ai.js';
import { carte, cadrer, choisirFond, cleIgn, curseur, dessiner, fondPays, plein } from './carte.js';
import { afficherFiche, alertes, caractere, chiffres, envoyerGpx, profil } from './fiche-vue.js';
import { ficheBase } from './fiche.js';
import { heures } from './geo.js';
import { NOM } from './nom.js';
import { saisonDe } from './saison.js';
import { colsFranchis, refugesAutour, spotsSurTrace } from './spots.js';
import { garder, lire as lireSejour, lister, oublier } from './stock.js';
import { $, dire, ecrire, el, jourFr, km, lireStock, nb, pc, picto } from './ui.js';
import L from 'leaflet';

// etat.s : le séjour affiché (critères, propositions, fiches), enregistré sur l'appareil à chaque changement.
const etat = { criteres: { ...DEFAUT }, zone: null, s: null, i: -1, conversation: new Conversation(), course: 0, vue: 'form' };
class Annule extends Error {}
const contexte = () => ({ date: etat.criteres.date, personnes: etat.criteres.personnes, pays: etat.s?.pays });

// ---- Écrans : le bouton retour du téléphone fonctionne, et un rechargement ne perd rien ----
const VUES = ['form', 'attente', 'choix', 'fiche', 'sejours'];
function montrer(vue, historique = true) {
  if (historique && vue !== etat.vue) history[vue === 'attente' || etat.vue === 'attente' ? 'replaceState' : 'pushState']({ vue }, '');
  etat.vue = vue; document.body.dataset.vue = vue; for (const v of VUES) $(`vue-${v}`).hidden = v !== vue;
  $('retour').hidden = vue === 'form' || vue === 'attente'; $('erreur').hidden = true; plein(false); curseur.remove(); $('panneau').scrollTop = 0; scrollTo(0, 0); noter();
}
const noter = () => ecrire(localStorage, 'pm-ou', JSON.stringify({ vue: etat.vue, id: etat.s?.id ?? null, i: etat.i }));
addEventListener('popstate', ev => { if (document.body.classList.contains('carte-pleine')) plein(false); etat.course++; const v = ev.state?.vue; aller((v === 'choix' && !etat.s) || (v === 'fiche' && !(etat.i >= 0)) || !v || v === 'attente' ? 'form' : v); });
function aller(v) { montrer(v, false); if (v === 'choix') montrerChoix(false); if (v === 'fiche') montrerFiche(false); if (v === 'sejours') listerSejours(); if (v === 'form') { dessiner(null); marquer(); } }
$('retour').append(picto('retour', 24)); $('ouvrir-reglages').append(picto('reglages')); $('ouvrir-sejours').prepend(picto('historique', 20)); $('sur-carte').append(picto('carte')); $('s-ete').prepend(picto('soleil', 28)); $('s-hiver').prepend(picto('neige', 28));
$('retour').addEventListener('click', () => { const v = etat.vue === 'fiche' && etat.s.props.length > 1 ? 'choix' : 'form'; history.replaceState({ vue: v }, ''); aller(v); });
$('accueil').addEventListener('click', ev => { ev.preventDefault(); etat.course++; montrer('form'); dessiner(null); marquer(); });

// ---- Choix du secteur sur la carte ----
const form = $('criteres'), repere = L.circleMarker([0, 0], { radius: 10, color: '#101a3c', weight: 3, fillColor: '#ffc42e', fillOpacity: 1, interactive: false });
function marquer() { const m = form.elements.zone.value.match(/^(-?\d+\.\d+), (-?\d+\.\d+)$/); if (m && etat.vue === 'form') repere.setLatLng([m[1], m[2]]).addTo(carte); else repere.remove(); $('valider-point').hidden = !(m && etat.vue === 'form'); }
carte.on('click', ev => { $('fonds').hidden = true; if (etat.vue !== 'form') return; form.elements.zone.value = `${ev.latlng.lat.toFixed(4)}, ${ev.latlng.wrap().lng.toFixed(4)}`; marquer(); brouillon(); $('aide-carte').textContent = 'Secteur choisi'; });
$('sur-carte').addEventListener('click', () => plein(true)); $('valider-point').addEventListener('click', () => plein(false));

// ---- Formulaire ----
const NIVEAUX = { ete: [['Tranquille', 11, 700, '3.2'], ['Sportif', 16, 1000, '4'], ['Très sportif', 21, 1500, '5.5']], hiver: [['Tranquille', 7, 400, '3.2'], ['Sportif', 11, 700, '4'], ['Très sportif', 15, 1000, '5.5']] };
const IDEES = { ete: ['Valgrisenche', 'Maljasset', 'Ceillac', 'Bonneval-sur-Arc'], hiver: ['Névache', 'Les Contamines-Montjoie', 'Saint-Véran', 'Autrans'] };
const saison = () => (form.elements.saison.value === 'hiver' ? 'hiver' : 'ete');
function habiller() {
  const s = saison(); document.body.dataset.saison = s; document.querySelector('meta[name=theme-color]').content = s === 'hiver' ? '#14307f' : '#ff7a4d';
  $('niveaux').replaceChildren(...NIVEAUX[s].map(([n, k, d], i) => el('label', {}, el('input', { type: 'radio', name: 'niveau', value: i }), el('span', {}, n, el('small', {}, `${k} km, ${nb(d)} m`)))));
  $('idees').replaceChildren(...IDEES[s].map(z => el('button', { type: 'button', onclick: () => { form.elements.zone.value = z; marquer(); brouillon(); } }, z)));
}
function appliquerNiveau(i) { const [, k, d, r] = NIVEAUX[saison()][i]; form.elements.kmJour.value = k; form.elements.dplusJour.value = d; form.elements.rythme.value = r; }
function majNiveau() { NIVEAUX[saison()].forEach(([, k, d, r], i) => { form.elements.niveau[i].checked = +form.elements.kmJour.value === k && +form.elements.dplusJour.value === d && form.elements.rythme.value === r; }); $('budget-lu').textContent = `${nb(form.elements.budget.value)} €`; }
const brouillon = () => ecrire(localStorage, 'pm-criteres', JSON.stringify(lire()));
form.addEventListener('input', ev => {
  const n = ev.target.name;
  if (n === 'saison') { const avant = [...form.elements.niveau].findIndex(x => x.checked), h = saison() === 'hiver'; habiller(); appliquerNiveau(avant < 0 ? 1 : avant); form.elements.sac.value = h ? 2 : 3; if (h && form.elements.mode.value === 'tente') form.elements.mode.value = 'refuge'; }
  if (n === 'niveau') appliquerNiveau(ev.target.value); if (n === 'zone') marquer(); majNiveau(); brouillon();
});
for (const b of form.querySelectorAll('[data-pas]')) b.addEventListener('click', () => { const i = b.parentElement.querySelector('input'); i.value = Math.min(+i.max, Math.max(+i.min, (+i.value || 0) + +b.dataset.pas)); brouillon(); });
function remplir(c) { form.elements.saison.value = c.saison; habiller(); for (const [k, v] of Object.entries(c)) { const ch = form.elements[k]; if (!ch) continue; if (k === 'rythme') ch.value = [...ch.options].map(o => o.value).sort((a, b) => Math.abs(a - v) - Math.abs(b - v))[0]; else ch.value = String(v); } majNiveau(); marquer(); }
function lire() { const c = {}; for (const k of Object.keys(DEFAUT)) c[k] = form.elements[k].value.trim(); return nettoyer(c); }
function erreur(e) { console.error(e); $('erreur').textContent = expliquer(e); $('erreur').hidden = false; $('erreur').scrollIntoView({ block: 'center' }); }
form.addEventListener('submit', ev => { ev.preventDefault(); chercher(); });

// ---- Recherche ----
function progres(phase, texte, part) { [...$('etapes-attente').children].forEach((li, i) => { li.className = i < phase ? 'fait' : i === phase ? 'encours' : ''; }); $('etat').textContent = texte; $('jauge').style.width = `${part}%`; }
function enrichir(p, zone, pays) { p.pays = pays; p.lu = zone.lu; p.spots = spotsSurTrace(p.etapes, zone.spots || []); p.autour = refugesAutour(p, zone.lieux); p.cols = colsFranchis(p.etapes, zone.lieux); return p; }
// Un nom parlant : le plus haut col franchi, s'il n'est pas déjà pris par une autre proposition.
function nommer(props) { const pris = new Set(); for (const p of props) { const c = [...p.cols].sort((a, b) => b.alt - a.alt).find(x => !pris.has(x.nom)); if (c) { pris.add(c.nom); p.nom = `${p.bilan.estBoucle ? 'Boucle' : 'Traversée'} ${/^(col|colle|passo|pas|pass)\b/i.test(c.nom) ? 'du' : 'par'} ${c.nom}`; } const n = [...new Set(p.etapes.slice(0, -1).map(e => e.points.at(-1).nom))]; if (n.length) p.accroche = `Nuit${n.length > 1 ? 's' : ''} : ${n.slice(0, 5).join(', ')}${n.length > 5 ? ` et ${n.length - 5} autres` : ''}.`; } }
// Le réseau complet est chargé une fois, puis tout se calcule sur l'appareil. Sans lui, on repasse par le serveur BRouter, plus lent.
async function chargerSecteur(lieu, c, suivre) { try { return await chargerTout(lieu.coord, rayon(c), suivre); } catch (e) { console.warn('Réseau local indisponible', e); return chargerZone(lieu.coord, rayon(c)); } }
async function chercher() {
  const c = etat.criteres = lire(); remplir(c); brouillon();
  if (!c.zone) { form.elements.zone.focus(); return erreur(new Error('Choisis d’abord un secteur : un nom, ou un point sur la carte.')); }
  const moi = ++etat.course, garde = () => { if (moi !== etat.course) throw new Annule(); }, t0 = performance.now();
  try {
    dessiner(null); repere.remove(); montrer('attente'); $('duree').textContent = c.jours > 10 ? 'Séjour long : 1 à 2 minutes la première fois, quelques secondes ensuite.' : 'En général 10 à 40 secondes la première fois, quelques secondes ensuite sur le même secteur.';
    progres(0, 'Recherche du lieu', 4); const lieu = await chercherLieu(c.zone); garde();
    const reel = c.date ? saisonDe(c.date, lieu.coord[1]) : c.saison; fondPays(lieu.pays); carte.setView([lieu.coord[1], lieu.coord[0]], 11, { animate: false });
    let part = 12; const zone = await chargerSecteur(lieu, c, t => { garde(); progres(0, t, part = Math.min(52, part + 9)); }); garde(); etat.zone = zone;
    const avis = [...(zone.avertissements || [])]; if (reel !== c.saison) avis.push(`Ta date tombe ${reel === 'hiver' ? 'en hiver' : 'hors de l’hiver'} dans cette région, mais la recherche est en mode ${c.saison === 'hiver' ? 'hiver' : 'été'}.`);
    let props;
    if (zone.reseau) {
      props = await chercherLocal(zone, c, t => { garde(); const m = t.match(/(\d+) sur (\d+)/); progres(1, t, m ? 62 + m[1] / m[2] * 26 : 58); }); garde();
      const bilan = [props.mesurees, props.compares]; progres(2, 'Second contrôle des passages équipés, glaciers et altitudes', 92); await new Promise(r => setTimeout(r));
      const l = []; for (const p of props) { l.push(await controler(p, zone, c, lieu.pays === 'fr')); garde(); } props = l; [props.mesurees, props.compares] = bilan;
    } else { avis.push('Le réseau de sentiers complet n’a pas pu être chargé : calcul plus lent, par un serveur public, et fiabilité du chemin non mesurée.'); $('duree').textContent = 'Calcul par un serveur public : compte 2 à 5 minutes. Garde la page ouverte.'; props = await chercherSansIA(zone, c, t => { garde(); const n = +(t.match(/(\d+) étape/)?.[1] || 0); progres(1, t, 55 + n * 40 / Math.max(24, c.jours * 4)); }); garde(); }
    for (const p of props) enrichir(p, zone, lieu.pays); nommer(props);
    if (c.saison === 'hiver' && props.every(p => !(p.bilan.partHaute > .3))) avis.push('Ici, en hiver, les accès aux refuges traversent souvent des pentes de 30° et plus, que l’app écarte. Il ne reste que des lignes basses. Essaie un massif plus doux, comme le Queyras, la Clarée ou le Vercors.');
    etat.s = { id: Date.now(), nom: /^-?\d+\./.test(c.zone) ? lieu.nom?.split(',')[0] || c.zone : c.zone, criteres: c, pays: lieu.pays, coord: lieu.coord, avis, mesurees: props.mesurees, compares: props.compares, secondes: Math.round((performance.now() - t0) / 1000), props: [...props], fiches: {} }; etat.i = -1;
    await sauver(); montrerChoix();
  } catch (e) { if (!(e instanceof Annule) && moi === etat.course) { montrer('form'); erreur(e); } }
}
$('annuler').addEventListener('click', () => { etat.course++; montrer('form'); });
async function sauver() { if (!etat.s) return; const ok = await garder(etat.s); noter(); compter(); if (!ok && !sauver.dit) { sauver.dit = true; dire('Ton navigateur empêche la sauvegarde : télécharge le GPX avant de partir'); } }

// ---- Propositions ----
function montrerChoix(historique = true) {
  const { props, avis, mesurees, compares, secondes } = etat.s; montrer('choix', historique); const n = props.length; $('t-choix').textContent = n > 1 ? `${n} séjours là-haut` : 'Un séjour là-haut';
  $('s-choix').textContent = mesurees ? `${nb(mesurees)} étapes mesurées et ${nb(compares)} itinéraires comparés en ${secondes} s. Enregistré dans « Mes séjours ».` : 'Enregistré dans « Mes séjours ».';
  $('liste').replaceChildren(...avis.map(a => el('p', { class: 'note' }, a)), ...props.map((p, i) => el('div', { class: 'proposition', id: `p${i}`, onclick: ev => ev.target.closest('button') || voir(i) }, el('h2', {}, p.nom), p.accroche && el('p', {}, p.accroche), caractere(p), profil(p, false), chiffres(p.bilan),
    p.atouts.length ? el('ul', {}, p.atouts.map(a => el('li', {}, a))) : null, p.limites.length ? el('p', { class: 'note' }, 'Limites : ' + p.limites.join(' ')) : null, alertes(p.bilan.graves),
    el('div', { class: 'rang pleins' }, el('button', { type: 'button', class: 'principal', onclick: () => choisir(i) }, 'Voir la fiche'), el('button', { type: 'button', class: 'second', onclick: () => { voir(i); if (!matchMedia('(min-width:960px)').matches) plein(true); cadrer(p); } }, 'Sur la carte'), el('button', { type: 'button', class: 'second', onclick: () => { voir(i); envoyerGpx(p); } }, 'Trace GPX')))),
    pret() ? el('div', { class: 'carton' }, el('h2', {}, 'Chercher encore plus original'), el('p', { class: 'note' }, 'L’IA repart de ces lignes, tient compte de tes envies et en trace d’autres. Compte quelques minutes et un peu de crédit.'), el('button', { type: 'button', class: 'second', id: 'affiner', onclick: ev => affiner(ev.currentTarget) }, 'Demander à l’IA')) : '');
  voir(Math.max(0, etat.i));
}
function voir(i) { etat.s.props.forEach((_, j) => $(`p${j}`)?.setAttribute('aria-current', String(i === j))); dessiner(etat.s.props[i], contexte()); }
async function affiner(b) {
  const s = etat.s, moi = etat.course, nom = b.textContent, suivre = t => { if (moi !== etat.course) throw new Annule(); b.textContent = `${t}…`; }; b.disabled = true;
  try {
    if (!etat.zone || etat.zone.pour !== s.id) { suivre('Chargement du secteur'); etat.zone = await chargerSecteur(s, s.criteres, suivre); etat.zone.pour = s.id; }
    const zone = etat.zone, l = await concevoir(zone, s.criteres, suivre, s.props.filter(p => !p.parIA)); if (moi !== etat.course) return;
    const neufs = []; for (const p of l) neufs.push({ ...enrichir(zone.reseau ? await controler(p, zone, s.criteres, s.pays === 'fr') : p, zone, s.pays), parIA: true });
    s.fiches = {}; s.props = [...neufs, ...s.props].slice(0, 6); etat.i = -1; await sauver(); if (etat.vue === 'choix') montrerChoix();
  } catch (e) { if (!(e instanceof Annule) && moi === etat.course) erreur(e); } finally { b.disabled = false; b.textContent = nom; majCout(); }
}

// ---- Fiche : la version de base s'affiche tout de suite, l'IA la complète ensuite ----
let enCours = null;
async function choisir(i) {
  const s = etat.s, t = s.props[i]; etat.i = i; etat.course++; s.fiches[i] ??= ficheBase(t, s.criteres); sauver();
  const lancer = pret() && !s.fiches[i].parIA && enCours !== t; if (lancer) enCours = t; montrerFiche();
  if (!lancer) return;
  try { const f = await rediger(t, { parcs: etat.zone?.parcs || [] }, s.criteres, () => {}); s.fiches[i] = f; if (enCours === t) enCours = null; await garder(s); if (etat.s === s && etat.i === i && etat.vue === 'fiche') { afficherFiche.garde = true; montrerFiche(false, true); dire('Fiche complétée par l’IA'); } }
  catch (e) { if (etat.s === s && etat.i === i && etat.vue === 'fiche') { $('ia-etat')?.remove(); erreur(new Error(`${expliquer(e)} La fiche de base reste valable.`)); } } finally { if (enCours === t) enCours = null; majCout(); }
}
function montrerFiche(historique = true, surPlace = false) {
  const s = etat.s, t = s.props[etat.i], f = s.fiches[etat.i] ??= ficheBase(t, s.criteres);
  afficherFiche({ t, f, c: s.criteres, s, sauver, iaEnCours: enCours === t, changerDate: d => { s.criteres = { ...s.criteres, date: d }; etat.criteres = s.criteres; remplir(s.criteres); brouillon(); sauver(); afficherFiche.garde = true; montrerFiche(false, true); dire(`Départ le ${jourFr(d)}`); } });
  if (!surPlace) montrer('fiche', historique); dessiner(t, contexte(), !surPlace);
}

// ---- Mes séjours ----
async function compter() { const n = (await lister()).length; $('compte').textContent = n; $('compte').hidden = !n; }
async function ouvrir(id, i, historique = true) {
  const s = await lireSejour(id); if (!s?.props?.length) return false; etat.s = s; etat.zone = null; etat.criteres = nettoyer(s.criteres); remplir(etat.criteres); fondPays(s.pays); etat.i = s.props[i] ? i : i == null && s.props.length === 1 ? 0 : -1;
  if (etat.i >= 0) montrerFiche(historique); else montrerChoix(historique); return true;
}
async function listerSejours() {
  const l = await lister(), quand = s => new Date(s.id).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
  const ligne = s => { const p = s.props[0], c = s.criteres; return el('li', {}, el('button', { type: 'button', class: 'ouvrir', onclick: () => ouvrir(s.id) }, el('strong', {}, `${s.nom}, ${c.jours} jour${c.jours > 1 ? 's' : ''}`), el('span', { class: 'note' }, `${c.saison === 'hiver' ? 'Hiver' : 'Été'}, ${s.props.length} proposition${s.props.length > 1 ? 's' : ''}, à partir de ${km(Math.min(...s.props.map(x => x.bilan.km)))} km`), el('span', { class: 'note' }, `${c.date ? `Départ le ${jourFr(c.date)}. ` : ''}Cherché le ${quand(s)}${s.fait ? '. Réalisé' : ''}`)),
    el('button', { type: 'button', class: 'rond etoile', 'aria-pressed': String(!!s.favori), 'aria-label': `Garder ${s.nom} en favori`, onclick: async () => { s.favori = !s.favori; await garder(s); if (etat.s?.id === s.id) etat.s.favori = s.favori; listerSejours(); } }, picto('etoile')),
    el('div', { class: 'rang' }, el('button', { type: 'button', class: 'second', onclick: () => ouvrir(s.id) }, 'Ouvrir'), el('button', { type: 'button', class: 'second', onclick: () => { etat.criteres = nettoyer(c); remplir(etat.criteres); montrer('form'); } }, 'Modifier la recherche'), el('button', { type: 'button', class: 'second', onclick: async () => { await oublier(s.id); compter(); listerSejours(); dire(`${s.nom} supprimé`, 'Annuler', async () => { await garder(s); compter(); listerSejours(); }); } }, 'Supprimer'))); };
  const groupe = (t, x) => (x.length ? [el('h2', {}, t), el('ul', { class: 'sejours' }, x.map(ligne))] : []);
  $('vue-sejours').replaceChildren(el('header', { class: 'titre' }, el('h1', {}, 'Mes séjours'), el('p', { class: 'note' }, 'Chaque recherche est enregistrée sur cet appareil, et reste lisible sans réseau.')),
    ...(l.length ? [...groupe('Favoris', l.filter(s => s.favori)), ...groupe('Recherches', l.filter(s => !s.favori))] : [el('div', { class: 'vide' }, el('h2', {}, 'Rien pour l’instant'), el('p', {}, 'Lance une recherche : elle s’enregistrera ici toute seule.'), el('button', { type: 'button', class: 'principal', onclick: () => montrer('form') }, 'Chercher un séjour'))]),
    ...(l.length && !navigator.standalone && /iPhone|iPad/.test(navigator.userAgent) ? [el('div', { class: 'avis', style: 'max-width:none' }, el('strong', {}, 'Pour ne rien perdre sur iPhone'), el('p', {}, 'Safari peut effacer ces données après 7 jours sans visite. Ajoute l’app à ton écran d’accueil : Partager, puis « Sur l’écran d’accueil ». Fais-le avant ta prochaine recherche, car l’app installée a sa propre mémoire.'))] : []));
}
$('ouvrir-sejours').addEventListener('click', () => { etat.course++; montrer('sejours'); dessiner(null); listerSejours(); });

// ---- Discussion ----
const bulle = (texte, moi) => { $('fil').append(el('div', { class: `bulle${moi ? ' moi' : ''}` }, texte)); $('fil').scrollTop = 1e6; };
$('form-chat').addEventListener('submit', async ev => {
  ev.preventDefault(); const m = $('message').value.trim(), envoi = ev.target.querySelector('button'); if (!m || envoi.disabled) return;
  bulle(m, true); $('message').value = ''; envoi.disabled = true; envoi.textContent = 'Lecture…'; $('erreur').hidden = true;
  try { const r = await etat.conversation.envoyer(m, lire()), neuf = Object.fromEntries(Object.entries(r.criteres).filter(([, v]) => v != null)); etat.criteres = nettoyer({ ...lire(), ...neuf }); remplir(etat.criteres); brouillon(); bulle(r.message); }
  catch (e) { $('message').value = m; erreur(e); } finally { envoi.disabled = false; envoi.textContent = 'Envoyer'; majCout(); }
});
$('message').addEventListener('keydown', ev => { if (ev.key === 'Enter' && !ev.shiftKey && matchMedia('(pointer:fine)').matches) { ev.preventDefault(); $('form-chat').requestSubmit(); } });
function majCout() { if (!conso.dollars) return; $('cout').hidden = false; $('cout').textContent = `IA utilisée depuis l'ouverture : environ ${conso.dollars.toLocaleString('fr-FR', { maximumFractionDigits: 2, minimumFractionDigits: 2 })} $${conso.recherches ? `, plus ${conso.recherches} recherches web facturées à part` : ''}.`; }

// ---- Réglages ----
for (const [id, m] of Object.entries(MODELES)) $('modele').append(el('option', { value: id }, m.nom));
function appliquer() {
  const cle = lireStock(sessionStorage, 'pm-cle') || lireStock(localStorage, 'pm-cle'), m = lireStock(localStorage, 'pm-modele') || 'claude-opus-5-6', k = lireStock(localStorage, 'pm-ign');
  configurer(cle, m); $('cle').value = cle || ''; $('garder').checked = !!lireStock(localStorage, 'pm-cle'); $('modele').value = m; $('cle-ign').value = k || ''; $('chat').hidden = !cle; $('sans-cle').hidden = !!cle; cleIgn(k);
  if (cle && !$('fil').childElementCount) bulle('Raconte-moi ton projet : où, combien de jours, refuge ou tente, et ton budget.');
}
for (const id of ['ouvrir-reglages', 'ajouter-cle']) $(id).addEventListener('click', () => $('reglages').showModal());
$('form-reglages').addEventListener('submit', () => { const cle = $('cle').value.trim() || null, g = $('garder').checked; ecrire(sessionStorage, 'pm-cle', cle); ecrire(localStorage, 'pm-cle', g ? cle : null); ecrire(localStorage, 'pm-modele', $('modele').value); ecrire(localStorage, 'pm-ign', $('cle-ign').value.trim() || null); appliquer(); if (etat.vue === 'choix') montrerChoix(false); });
$('effacer').addEventListener('click', () => { for (const s of [sessionStorage, localStorage]) for (const k of ['pm-cle', 'pm-ign']) ecrire(s, k, null); appliquer(); $('reglages').close(); });

// ---- Démarrage : on reprend exactement où on en était ----
async function demarrer() {
  history.replaceState({ vue: 'form' }, ''); let c = null, ou = null; try { c = JSON.parse(lireStock(localStorage, 'pm-criteres')); ou = JSON.parse(lireStock(localStorage, 'pm-ou')); } catch { /* premier passage */ }
  etat.criteres = nettoyer(c || {}); remplir(etat.criteres); appliquer();
  // Dernière fiche de l'ancienne version : elle rejoint l'historique.
  try { const v = JSON.parse(lireStock(localStorage, 'pm-fiche')); if (v?.t) { await garder({ id: Date.now(), nom: v.c?.zone || v.t.nom, criteres: nettoyer(v.c || {}), pays: v.t.pays, avis: ['Séjour créé avec une ancienne version : relance la recherche pour profiter des nouveaux contrôles.'], props: [v.t], fiches: { 0: v.f } }); ecrire(localStorage, 'pm-fiche', null); } } catch { ecrire(localStorage, 'pm-fiche', null); }
  compter(); if (ou?.id && ['choix', 'fiche'].includes(ou.vue)) { if (await ouvrir(ou.id, ou.vue === 'fiche' ? ou.i : -1)) return; }
  if (ou?.vue === 'attente' && etat.criteres.zone) dire('Recherche interrompue', 'Relancer', chercher); if (ou?.vue === 'sejours') { montrer('sejours'); listerSejours(); }
}
demarrer(); navigator.storage?.persist?.().catch(() => {});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
