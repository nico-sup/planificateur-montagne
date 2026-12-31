// Partir ensemble, à l'écran : la proposition de rejoindre ceux qui marchent, et où en est chacun pendant la marche.
import { dureeSejour } from './calendrier.js';
import { ordonner } from './depart.js';
import { allerA, cadrerTout, couleurDe } from './groupe-carte.js';
import { ecartAvec, enListe, fraicheur, initiales, lancements } from './groupe.js';
import { surGens } from './groupe-vue.js';
import { session, uidGarde } from './compte-vue.js';
import { memoire } from './ensemble.js';
import { partagerTexte } from './natif.js';
import { NOM } from './nom.js';
import { dispo, serveur } from './nuage.js';
import { ajouterJours, aujourdhui, enCours } from './sejour.js';
import { $, dire, ecrire, el, km, lireStock, picto } from './ui.js';

// ---- Pendant la marche : où en est chacun ----
let bloc = null; const loin = m => (m < 30 ? 'à côté de toi' : m < 950 ? `à ${Math.round(m / 10) * 10} m` : `à ${km(m / 1000)} km`);
function ditPersonne(x, moi) {
  const f = fraicheur(x.quand), e = ecartAvec(x, moi), fait = x.jour == null && x.km > 0 ? `, ${km(x.km)} km parcourus` : '', ou = e ? (e.sens ? `${loin(e.m)} ${e.sens} toi` : loin(e.m)) : ''; if (x.etat === 'arrive') return `Arrivée signalée ${f.texte}`;
  return (f.etat === 'direct' ? `${ou ? `${ou[0].toUpperCase()}${ou.slice(1)}, position ${f.texte}` : `Position ${f.texte}`}` : `Vu ${f.texte}${ou ? `, ${ou}` : ''}`) + fait;
}
const rond = x => el('span', { class: `rond-nom${x.quand && fraicheur(x.quand).etat !== 'ancien' ? '' : ' ancien'}`, style: x.quand && fraicheur(x.quand).etat !== 'ancien' ? `background:${couleurDe(x.uid)}` : null, 'aria-hidden': 'true' }, initiales(x.prenom));
// Le bloc posé dans le guidage. Il reste caché tant qu'on est seul dans le groupe.
export function blocGens(s) {
  const boite = el('section', { class: 'gens-liste', 'aria-label': 'Le groupe', hidden: true }), g = bloc = { s, boite, gens: [], membres: [], moi: null, enLigne: true, signe: '' };
  g.dessiner = () => {
    const absents = g.membres.filter(m => !g.gens.some(x => x.uid === m.uid)), l = [...g.gens].sort((a, b) => (ecartAvec(a, g.moi)?.m ?? 0) - (ecartAvec(b, g.moi)?.m ?? 0)), textes = l.map(x => ditPersonne(x, g.moi)), signe = JSON.stringify([l.map((x, i) => [x.uid, x.prenom, textes[i]]), absents.map(m => m.uid), g.enLigne]);
    if (signe === g.signe) return; g.signe = signe; boite.hidden = !l.length && !absents.length; const foyer = boite.contains(document.activeElement) ? document.activeElement.dataset.uid : null;
    boite.replaceChildren(...[el('div', { class: 'gens-tete' }, el('strong', {}, 'Le groupe'), l.length ? el('button', { type: 'button', class: 'lien', id: 'voir-tous', onclick: () => cadrerTout([], [...g.gens, ...(g.moi ? [g.moi] : [])]) }, 'Tout le monde sur la carte') : null),
      g.enLigne === false && l.length ? el('p', { class: 'note' }, 'Pas de réseau : ce sont les dernières positions reçues.') : null,
      l.length ? el('ul', {}, l.map((x, i) => el('li', {}, el('button', { type: 'button', 'data-uid': x.uid, onclick: () => allerA(x) }, rond(x), el('span', {}, el('strong', {}, x.prenom), el('small', {}, textes[i])))))) : null,
      absents.length ? el('p', { class: 'note' }, s.libre ? `Pas encore de position : ${enListe(absents.map(m => m.prenom))}.` : `Pas encore de position : ${enListe(absents.map(m => m.prenom))}. ${NOM} ne sonne pas chez eux : la proposition s’affiche quand ils ouvrent l’app.`) : null,
      absents.length && !s.libre ? el('button', { type: 'button', class: 'second', id: 'prevenir-groupe', onclick: async () => { try { if (await partagerTexte(`C’est parti ! Ouvre ${NOM} et touche « Rejoindre » pour qu’on se voie sur la carte.`) === 'copie') dire('Message copié : colle-le dans votre conversation'); } catch { dire('Le message n’a pas pu partir'); } } }, 'Leur envoyer un message') : null].filter(Boolean)); if (foyer) boite.querySelector(`[data-uid="${foyer}"]`)?.focus({ preventScroll: true });
  };
  const m = memoire(s.groupe.id); if (m) { const moi = uidGarde(); g.gens = m.positions.filter(x => x.uid !== moi); g.membres = m.membres.filter(x => x.uid !== moi); } g.dessiner();
  return { boite, situer(x) { g.moi = x; g.dessiner(); }, fermer() { if (bloc === g) bloc = null; } };
}

// ---- Quelqu'un est parti : rejoindre ----
// Écouté seulement quand l'app est à l'écran, sans activité en cours, et pour un groupe dont c'est le moment. Aucun message ne part vers un téléphone fermé.
let liens = null, arrets = [], tour = 0, vus = new Map(), signe = null; const clos = new Set(), CLE = 'pm-plus-tard';
const refuses = () => { try { return JSON.parse(lireStock(sessionStorage, CLE)) || []; } catch { return []; } }, cleDe = (s, l) => `${s.groupe.id}:${aujourdhui()}:${l.map(x => x.uid).sort().join()}`;
// Qui marche en ce moment dans le groupe de ce séjour.
export const partis = s => (s?.groupe && vus.get(s.groupe.id)?.l) || [];
export const jourLance = l => l.find(x => x.jourLance != null)?.jourLance ?? l.find(x => x.jour != null)?.jour ?? null;
export const ditPartis = l => { const noms = enListe(l.map(x => x.prenom)), j = jourLance(l), t = l[0].lance; return l.length > 1 ? `${noms} marchent en ce moment` : t && j != null ? `${noms} a lancé le jour ${j + 1} à ${new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}` : `${noms} marche en ce moment`; };
const deMoment = s => { const d = s.criteres.date, j = aujourdhui(); return s.groupe && !s.groupe.vote && !s.fait && !clos.has(s.groupe.id) && (enCours()?.id === s.id || !d || (d <= ajouterJours(j, 1) && j <= ajouterJours(d, dureeSejour(s.props[s.groupe.i]) + 1))); };
function couper() { tour++; for (const f of arrets) f(); arrets = []; }
export async function veiller() {
  if (!dispo || !liens) return; couper(); const n = tour; if (document.hidden || liens.enMarche() || !uidGarde()) return montrer();
  const l = ordonner((await liens.lister()).filter(deMoment), aujourdhui(), enCours()).slice(0, 2); if (n !== tour) return; for (const id of vus.keys()) if (!l.some(s => s.groupe.id === id)) vus.delete(id); montrer(); if (!l.length) return;
  try {
    if (!await session() || n !== tour) return; const S = await serveur(); if (n !== tour) return;
    arrets = l.map(s => S.groupe.suivre(s.groupe.id, e => { if (n !== tour) return; if (e.recues && e.erreur && !e.groupe) { clos.add(s.groupe.id); vus.delete(s.groupe.id); } else if (e.recues) vus.set(s.groupe.id, { s, l: lancements(e.positions, uidGarde()) }); montrer(); }));
  } catch { /* sans réseau : on réessaie quand l'app revient à l'écran, ou que ça capte */ }
}
function montrer() {
  const neuf = JSON.stringify([...vus].map(([id, { l }]) => [id, l.map(x => x.uid)])); if (neuf !== signe) { signe = neuf; liens.change(); }
  const x = liens.enMarche() ? null : [...vus.values()].find(({ s, l }) => l.length && !refuses().includes(cleDe(s, l)) && !dejaFait(s, l)), b = $('appel-groupe'); document.body.classList.toggle('on-part', !!x); if (!x) { b.hidden = true; b.replaceChildren(); b.vu = ''; return; }
  const texte = ditPartis(x.l), cle = `${x.s.id}${texte}`; if (b.vu === cle) return; b.vu = cle;
  b.replaceChildren(el('div', { class: 'appel-qui' }, el('div', { class: 'gens-rang', 'aria-hidden': 'true' }, x.l.slice(0, 3).map(rond)), el('p', {}, el('strong', {}, texte), el('small', {}, 'Si tu rejoins, le groupe voit ton point jusqu’à la fin de ta journée.'))),
    el('div', { class: 'rang' }, el('button', { type: 'button', class: 'principal', id: 'rejoindre-marche', onclick: async ev => { ev.currentTarget.disabled = true; await liens.rejoindre(x.s, jourLance(x.l)); b.vu = ''; montrer(); } }, picto('depart', 20), 'Rejoindre'), el('button', { type: 'button', class: 'second', id: 'pas-maintenant', onclick: () => { ecrire(sessionStorage, CLE, JSON.stringify([...refuses(), cleDe(x.s, x.l)])); montrer(); } }, 'Pas maintenant')));
  if (b.hidden) { b.hidden = false; navigator.vibrate?.(200); }
}
// J'ai déjà marché ce jour-là aujourd'hui : on ne me propose plus de partir.
const dejaFait = (s, l) => { const j = jourLance(l), t = s.props[s.groupe.i]; return (s.activites?.[t.nom] || []).some(a => (j == null || a.j === j) && aujourdhui(a.debut) === aujourdhui()); };
export function brancherEnsemble(x) {
  liens = x; if (!dispo) return; surGens((s, e) => { if (!bloc || bloc.s.groupe?.id !== s.groupe?.id) return; Object.assign(bloc, e); bloc.dessiner(); });
  document.addEventListener('visibilitychange', veiller); addEventListener('online', veiller); setInterval(() => { if (!document.hidden && !bloc) montrer(); }, 6e4);
}
