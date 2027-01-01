// L'encart « Risques » de chaque étape : ce qui est connu, d'où ça vient, de quand ça date, et ce qui reste inconnu.
import { jugerAvalanche, lireRisques, NIVEAUX_AVALANCHE, pentesEtape, PRES_TERRAIN } from './risques.js';
import { bulletin } from './saison.js';
import { el, km, nb, picto, web } from './ui.js';
const quand = t => new Date(t).toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }), longueur = m => (m < 950 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : `${km(m / 1000)} km`), liste = l => l.join(', ');
export const OFFICIEL = { fr: ['Météo-France', 'https://meteofrance.com/meteo-montagne', ', relayé par avalanche.report'], ch: ['SLF', 'https://www.slf.ch/fr/bulletin-davalanches-et-situation-nivologique.html'] };
export const puceAvalanche = n => el('span', { class: `avalanche a${n ?? 'x'}` }, el('b', {}, n ?? '?'), n ? NIVEAUX_AVALANCHE[n] : 'Inconnu');
const etatPuce = (classe, texte) => el('span', { class: `etat-risque ${classe}` }, texte);
const ligne = (titre, puce, ...x) => el('li', {}, el('div', { class: 'tete-risque' }, el('strong', {}, titre), puce), ...x.flat().filter(Boolean).map(q => (typeof q === 'string' ? el('span', {}, q) : q)));
const petit = (...x) => el('small', {}, ...x);
const direNiveau = v => `${v.n} ${NIVEAUX_AVALANCHE[v.n].toLowerCase()}${v.bas ? ` au-dessus de ${nb(v.bas)} m` : v.haut ? ` en dessous de ${nb(v.haut)} m` : ''}${v.moment ? ` ${v.moment}` : ''}`;
const direMassif = b => `${b.nom} : ${liste([...b.niveaux].sort((p, q) => q.n - p.n).map(direNiveau))}${b.problemes.length ? `. À surveiller : ${liste(b.problemes)}` : ''}.`;
const POURQUOI = { panne: 'Le bulletin n’a pas pu être lu.', hors: 'Aucun bulletin relié à l’app pour cet endroit.', passe: 'Cette date est passée.', tot: 'Le bulletin de ce jour sort seulement la veille, en fin d’après-midi.', ete: 'L’été, il n’y a en général pas de bulletin. Un névé raide ou une neige tardive restent dangereux.', sansdate: 'Choisis une date de départ pour savoir quel bulletin regarder.', vide: 'Pas de bulletin publié pour ce jour.' };
function avalanche(x, date, pays) {
  const j = jugerAvalanche(x, date), b = j.l || j.actuel?.l || [], src = [...new Set((b.length ? b.map(q => q.source) : (j.massifs || []).map(m => m.id.slice(0, 2).toLowerCase())))].map(k => OFFICIEL[k]).filter(Boolean), liens = src.length ? src : [bulletin(pays)];
  const pied = petit(b.length ? `Source : ${liste(src.map(s => s[0] + (s[2] || '')))}. ${b[0].publie ? `Bulletin du ${quand(b[0].publie)}` : `Valable dès le ${quand(b[0].de)}`}, lu le ${quand(x.lu)}. ` : x?.lu ? `Vérifié le ${quand(x.lu)}. ` : '', ...liens.flatMap(([n, u]) => [web(u, `Bulletin complet : ${n}`), ' ']));
  if (j.pour) return { n: j.n, vue: ligne('Avalanche', puceAvalanche(j.n), ...j.l.map(direMassif), j.complet ? null : 'Une partie de l’étape n’est couverte par aucun bulletin lu : inconnu là-bas.', x.panne ? 'Dernière lecture impossible : un bulletin plus récent existe peut-être.' : null, pied) };
  return { n: null, vue: ligne('Avalanche', puceAvalanche(null), POURQUOI[j.motif], j.actuel ? `En ce moment, pour situer : ${j.actuel.l.map(direMassif).join(' ')}` : null, pied) };
}
function pentes(e) {
  const p = pentesEtape(e); if (!p) return { vue: ligne('Pentes raides', etatPuce('inconnu', 'Inconnu'), 'Les pentes n’ont pas été mesurées sur cette étape.') };
  const l = [p.raide >= 30 ? `${longueur(p.raide)} de sentier dans des pentes de 30° et plus${p.km != null ? `, surtout vers le km ${km(p.km)}` : ''}.` : null, p.expose >= 30 ? `${longueur(p.expose)} avec une pente de 33° et plus à une centaine de mètres : elle peut envoyer neige ou pierres sur le chemin.` : null].filter(Boolean);
  return { raide: p.raide >= 30 || p.expose >= 30, m: p.raide, vue: ligne('Pentes raides', l.length ? etatPuce('attention', p.raide >= 30 ? longueur(p.raide) : 'À proximité') : etatPuce('neutre', 'Aucune repérée'), ...(l.length ? l : ['Aucune pente de 30° repérée à cette échelle.']), petit('Calculé sur le relief ouvert, maille de 25 m : un petit ressaut peut manquer.')) };
}
function fermetures(x) {
  if (!x.ch) return { vue: ligne('Sentiers fermés', etatPuce('inconnu', 'Inconnu'), 'Aucune source nationale ne les publie ici. Demande au refuge, à la mairie ou à l’office de tourisme.') };
  const f = x.fermetures; if (!f?.l) return { vue: ligne('Sentiers fermés', etatPuce('inconnu', 'Inconnu'), 'Le service suisse n’a pas répondu.') };
  const sur = f.l.filter(q => q.sur), autour = f.l.filter(q => !q.sur).length;
  return { sur: sur.length, vue: ligne('Sentiers fermés', sur.length ? etatPuce('grave', 'Sur ton chemin') : etatPuce('neutre', 'Aucun signalé'), sur.length ? el('ul', { class: 'fermes' }, sur.map(q => el('li', {}, el('strong', {}, q.titre), el('span', {}, `Vers le km ${km(q.km)}, sur ${longueur(q.m)}. ${[q.motif, q.duree].filter(Boolean).join(', ')}.`), q.texte ? el('span', {}, q.texte) : null))) : 'Aucune fermeture signalée sur ton tracé côté suisse. Certaines ne sont jamais déclarées.', autour ? `${autour} autre${autour > 1 ? 's' : ''} fermeture${autour > 1 ? 's' : ''} ou déviation${autour > 1 ? 's' : ''} à moins de 1,5 km.` : null, f.coupe ? 'Liste incomplète : trop de signalements dans le secteur.' : null, petit(`Source : Suisse Rando, cantons, OFROU et swisstopo. Lu le ${quand(f.lu)}${f.panne ? ', nouvelle lecture impossible' : ''}. `, web('https://map.geo.admin.ch/?lang=fr&layers=ch.astra.wanderland-sperrungen_umleitungen', 'Voir la carte officielle'))) };
}
function terrain(x) {
  const f = x.terrain; if (!x.fr) return null; if (!f?.l) return { vue: ligne('Éboulements et glissements', etatPuce('inconnu', 'Inconnu'), 'Géorisques n’a pas répondu.') };
  const types = {}; for (const q of f.l) (types[q.type] ||= []).push(q);
  return { n: f.l.length, vue: ligne('Éboulements et glissements', f.l.length ? etatPuce('attention', `${f.l.length} connu${f.l.length > 1 ? 's' : ''}`) : etatPuce('neutre', 'Aucun recensé'), f.l.length ? Object.entries(types).map(([k, l]) => `${k[0].toUpperCase()}${k.slice(1)} : vers ${liste([...new Set(l.map(q => `km ${km(q.km)}${q.an ? ` (${q.an})` : ''}`))].slice(0, 6))}.`) : `Rien de recensé à moins de ${PRES_TERRAIN} m du chemin. Beaucoup d’éboulements ne sont jamais déclarés.`, f.coupe ? 'Liste incomplète : trop d’événements dans le secteur.' : null, petit(`Événements passés, pas une prévision. Source : Géorisques, BRGM. Lu le ${quand(f.lu)}${f.panne ? ', nouvelle lecture impossible' : ''}.`)) };
}
export function encart(e, x, date, pays, { versCarte, ouvert, charge } = {}) {
  const pied = [el('p', { class: 'note' }, 'Cet encart aide à préparer. Il ne remplace ni les bulletins officiels, ni un guide, ni l’avis du gardien.')];
  if (!x) return el('details', { class: 'risques', open: ouvert }, el('summary', {}, picto('alerte', 20), el('span', {}, 'Risques'), etatPuce('inconnu', charge ? 'Lecture…' : 'Inconnu')), el('ul', { class: 'liste-risques' }, pentes(e).vue), el('p', { class: 'note' }, charge ? 'Lecture des sources officielles…' : 'Les sources officielles n’ont pas pu être lues : avalanche, fermetures et éboulements restent inconnus.'), ...pied);
  const a = avalanche(x.avalanche, date, pays), p = pentes(e), f = fermetures(x), t = terrain(x), fort = a.n >= 3 && p.raide;
  const resume = [f.sur ? etatPuce('grave', 'Sentier fermé') : null, a.n ? puceAvalanche(a.n) : etatPuce('inconnu', 'Avalanche : inconnu'), t?.n ? etatPuce('attention', `${t.n} éboulement${t.n > 1 ? 's' : ''} ou glissement${t.n > 1 ? 's' : ''}`) : null].filter(Boolean);
  return el('details', { class: 'risques', open: ouvert || !!f.sur || fort }, el('summary', {}, picto('alerte', 20), el('span', {}, 'Risques'), el('span', { class: 'resume-risques' }, resume)),
    f.sur ? el('p', { class: 'alerte' }, 'Un sentier de cette étape est signalé fermé. Ne pars pas sans avoir trouvé un autre passage.') : null, fort ? el('p', { class: 'alerte' }, `Risque d’avalanche ${a.n} et pentes raides sur ou près du chemin : change de plan, ou demande à un professionnel.`) : null,
    el('ul', { class: 'liste-risques' }, a.vue, p.vue, f.vue, t?.vue), versCarte ? el('div', { class: 'rang' }, el('button', { type: 'button', class: 'second', onclick: versCarte }, 'Voir sur la carte')) : null, ...pied);
}
// Un encart par étape, rempli dès que les sources répondent. La dernière lecture reste avec le séjour pour servir sans réseau.
export function risquesSejour({ t, dateDe, sauver, versCarte, change }) {
  const boites = t.etapes.map(() => el('div', { class: 'zone-risques' })); let charge = false;
  const montrer = () => boites.forEach((b, i) => { const avant = b.querySelector('details'); b.replaceChildren(encart(t.etapes[i], t.risques?.etapes[i]?.avalanche ? t.risques.etapes[i] : null, dateDe(i), t.pays, { versCarte: versCarte && (() => versCarte(i)), ouvert: !!avant?.open, charge })); });
  async function charger(force = false) {
    if (charge) return; charge = true; montrer();
    try { const { default: zones } = await import('./massifs-avalanche.json'); t.risques = await lireRisques(t, { zones, force }); sauver(); } catch { /* ce qui n'est pas lu reste affiché « inconnu » */ }
    charge = false; montrer(); change?.();
  }
  montrer(); return { boites, charger };
}
