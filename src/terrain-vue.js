// « Ma position » : à ouvrir sur le sentier. Marche sans réseau. La position ne quitte l'appareil que si la personne l'envoie, ou l'a partagée avec son groupe.
import { carte, montrerMoi, plein, souligner } from './carte.js';
import { ouvrir } from './bis.js';
import { etapeDuJour } from './calendrier.js';
import { distance, heures as enHeures } from './geo.js';
import { altitudeDe } from './relief.js';
import { numeroSecours } from './pays.js';
import { badge } from './sections-vue.js';
import { abris, bisIci, confirme, deuxAbris, dicter, direction, horsTrace, messageSecours, position, situerSurTrace, routeProche } from './terrain.js';
import { destination, titreSection } from './sections.js';
import { precision } from './toit.js';
import { gpsPossible, natif, notifier, ouvrirReglages, partagerTexte, partageTexte, suivreGps } from './natif.js';
import { arriver, brancher, fini, mesure, partage } from './partage.js';
import { $, dire, el, km, nb, picto } from './ui.js';
let vie = null; const large = matchMedia('(min-width:960px)');
const heures = h => enHeures(h).replaceAll(' ', '\u00a0');
// Centré dans la partie visible, au-dessus du panneau.
function centrer([lon, lat]) { carte.setView([lat, lon], Math.max(14, carte.getZoom()), { animate: false }); const h = large.matches ? 0 : $('terrain').offsetHeight; if (h) carte.panBy([0, h / 2 - 40], { animate: false }); }
const metres = m => (m < 950 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : `${km(m / 1000)} km`);
const ERREURS = { 1: 'La position est bloquée. Autorise-la pour ' + (natif ? 'l’app' : 'ce site') + ' dans les réglages de ton téléphone.', 2: 'Position introuvable pour l’instant. Mets-toi à découvert et attends un peu.', 3: 'Toujours pas de position. Mets-toi à découvert et attends un peu.' };
const age = ms => { const s = Math.round(ms / 1000); return s < 90 ? `${s} secondes` : `${Math.round(s / 60)} minutes`; };
export function arreterTerrain() { if (!vie) return; vie.arret?.(); clearInterval(vie.tic); if (vie.partage) fini(); vie = null; $('terrain').hidden = true; document.body.classList.remove('sur-terrain'); montrerMoi(null); }
export function suivre(t, { date, groupe } = {}) {
  if (vie) { if (vie.fix) centrer(vie.fix.p); return; }
  const j0 = date ? Math.round((Date.parse(new Date().toISOString().slice(0, 10)) - Date.parse(date)) / 864e5) : null, jx = j0 != null && j0 >= 0 ? etapeDuJour(t, j0) : -1, jour = jx >= 0 ? jx : null, num = numeroSecours(t.pays), v = vie = { fix: null, ici: null, hors: [], alerte: false };
  const etat = el('p', { class: 'etat', role: 'status' }, 'Recherche de ta position…'), detail = el('p'), suite = el('p', { hidden: true }), niveau = el('span'), abri = el('p', { hidden: true }), route = el('p', { hidden: true }), vieux = el('p', { class: 'alerte', hidden: true }), coord = el('p', { class: 'coord' }, 'Position pas encore connue'), dicte = el('p', { class: 'note' }), haut = el('p', { class: 'note' });
  const bis = el('button', { type: 'button', class: 'second', hidden: true, onclick: () => { const x = bisIci(v.ici); if (!x) return; const e = t.etapes[v.ici.j], a = x.s.km0 * 1000, b = a + x.s.km * 1000; let d = 0; const bout = e.coords.filter((c, i) => { if (i) d += distance(e.coords[i - 1], c); return d >= a - 20 && d <= b + 20; }); souligner([{ coords: bout, couleur: '#c92a2a', tirets: '2 11', texte: 'Passage à éviter', croix: true }, { coords: ouvrir(x.b.voie.trace), couleur: '#101a3c', texte: 'Chemin bis' }]); } }, 'Chemin bis');
  const message = () => messageSecours(v.fix.p, { alt: v.fix.alt, precision: v.fix.precision, etape: v.ici ? `${t.etapes[v.ici.j].titre}, jour ${v.ici.j + 1}` : null }), envoyer = el('button', { type: 'button', class: 'second', disabled: true, onclick: async () => { const texte = message(); try { if (await partagerTexte(texte) === 'copie') dire('Message copié'); } catch { dire('Lis la position affichée : l’envoi n’a pas marché'); } } }, partageTexte() ? 'Envoyer ma position' : 'Copier ma position');
  const secours = el('div', { class: 'secours', hidden: true }, el('h3', {}, 'Appeler les secours'), num ? el('a', { class: 'appel', href: `tel:${num}` }, `Appeler le ${num}`) : el('p', {}, 'Numéro des secours de ce pays : à vérifier. Le 112 marche dans beaucoup de pays.'), el('p', { class: 'note' }, 'Donne ta position, puis ce qui est arrivé, le nombre de blessés, et la météo sur place. Ne raccroche pas le premier.'), coord, dicte, haut, el('div', { class: 'rang' }, envoyer),
    el('p', {}, num === '112' ? 'Pas de réseau de ton opérateur ? Essaie quand même : le 112 passe par n’importe quel réseau disponible.' : ''), el('p', {}, 'Aucun réseau : 6 signaux par minute au sifflet ou à la lampe, une minute de pause, puis recommence. Vers un hélicoptère, lève les deux bras en V pour dire oui.'));
  const appel = el('button', { type: 'button', class: 'urgence', 'aria-expanded': 'false', onclick: () => { secours.hidden = !secours.hidden; appel.setAttribute('aria-expanded', String(!secours.hidden)); if (!secours.hidden) secours.scrollIntoView({ block: 'nearest' }); } }, 'Secours');
  const muet = el('p', { class: 'alerte', hidden: true }, 'Notifications refusées : écran éteint, rien ne te préviendra si tu quittes la trace.');
  const reglages = el('button', { type: 'button', class: 'second', hidden: true, onclick: ouvrirReglages }, 'Ouvrir les réglages');
  const fermer = el('button', { type: 'button', class: 'rond', 'aria-label': 'Arrêter le suivi', onclick: () => { const p = v.agrandi; arreterTerrain(); if (p) plein(false); } }, picto('fermer'));
  // Partage avec le groupe : son état est toujours visible, qu'il parte ou non.
  const lien = groupe && partage()?.id === groupe, dit = el('p', { role: 'status' }), arrive = el('button', { type: 'button', class: 'second', id: 'arrive', onclick: async () => { arrive.disabled = true; try { await arriver(); arreterTerrain(); plein(false); dire('Ton arrivée est affichée au groupe'); } catch { arrive.disabled = false; dire('Pas de réseau : ton arrivée n’est pas partie. Réessaie quand ça capte.'); } } }, 'Signaler mon arrivée'), envoi = el('div', { class: 'envoi', hidden: !lien }, dit, arrive);
  if (lien) { v.partage = true; brancher(e => { if (vie !== v) return; envoi.hidden = !e; if (e) { if (dit.textContent !== e.texte) dit.textContent = e.texte; envoi.classList.toggle('souci', e.souci); arrive.hidden = !partage(); } }); }
  $('terrain').replaceChildren(el('div', { class: 'tete-terrain' }, etat, fermer), envoi, muet, reglages, vieux, detail, suite, abri, route, el('div', { class: 'rang' }, appel, bis), secours, el('p', { class: 'note' }, (lien ? '' : 'Ta position reste sur ton téléphone. ') + (natif ? 'Le suivi continue écran éteint et te prévient si tu quittes la trace. Garde l’app ouverte en arrière-plan : la fermer arrête le suivi. Il use la batterie : arrête-le en arrivant.' : `Le suivi${lien ? ' et le partage s’arrêtent' : ' s’arrête'} quand l’écran s’éteint : rouvre l’app pour vérifier.`)));
  $('terrain').hidden = false; document.body.classList.add('sur-terrain'); if (!large.matches && !document.body.classList.contains('carte-pleine')) { v.agrandi = true; plein(true); }
  const ecrireEtat = (texte, classe) => { if (etat.textContent !== texte) etat.textContent = texte; etat.className = `etat ${classe}`; }, montrer = (n, texte) => { n.hidden = !texte; if (texte && n.textContent !== texte) n.textContent = texte; };
  function vieillir() { if (vie !== v || !v.fix) return; const a = Date.now() - v.fix.quand; montrer(vieux, a <= (natif ? 18e4 : 45e3) ? '' : natif ? `Dernière position il y a ${age(a)} : soit tu n’as pas bougé, soit le téléphone ne capte plus les satellites.` : `Position d’il y a ${age(a)} : le téléphone ne capte plus les satellites.`); }
  const direAlt = () => { haut.textContent = `Précision : ${Math.round(v.fix.precision)} m. Altitude : ${v.fix.alt != null ? `environ ${nb(v.fix.alt)} m` : 'inconnue'}.`; };
  function recu(pos) {
    if (vie !== v) return; const c = pos.coords, p = [c.longitude, c.latitude], premier = !v.fix; reglages.hidden = !v.muet; v.fix = { p, precision: c.accuracy, alt: c.altitude ?? (v.sol && distance(v.sol.p, p) < 60 ? v.sol.z : null), quand: Date.now() };
    // Le téléphone ne donne pas l'altitude : on la lit dans le relief déjà chargé.
    if (v.fix.alt == null && !v.lit) { v.lit = true; altitudeDe(p).then(z => { v.lit = false; if (z != null && vie === v) { v.sol = { p, z }; if (v.fix) { v.fix.alt ??= z; direAlt(); } } }, () => { v.lit = false; }); }
    const ici = v.ici = situerSurTrace(t, p, { jour, avant: v.ici?.ecart < 300 ? v.ici : null }), e = t.etapes[ici.j], hors = horsTrace(ici.ecart, c.accuracy), loin = ici.ecart > 5000;
    if (hors) { ecrireEtat(loin ? `Tu es à ${metres(ici.ecart)} du parcours` : `Tu es à ${metres(ici.ecart)} de la trace`, 'hors'); detail.textContent = loin ? 'Le suivi commencera quand tu seras près du sentier.' : `La trace est au ${direction(p, ici.coord)}. Si tu l’as perdue, reviens sur tes pas plutôt que de couper.`; }
    else { ecrireEtat(`Sur la trace, J${ici.j + 1}, km ${km(ici.km)}`, 'sur'); detail.textContent = ici.reste < .15 ? `Tu arrives : ${e.points.at(-1).nom}.` : `Reste ${km(ici.reste)} km et ${nb(ici.monte)} m de montée, environ ${heures(ici.heures)} avec les pauses, jusqu’à ${e.points.at(-1).nom}.`; }
    if (confirme(v.hors, hors && !loin)) { if (!v.alerte) { v.alerte = true; navigator.vibrate?.([300, 150, 300]); notifier('Tu t’éloignes de la trace', `Elle est à ${metres(ici.ecart)}, au ${direction(p, ici.coord)}. Si tu l’as perdue, reviens sur tes pas.`); dire(`Tu t’éloignes de la trace : ${metres(ici.ecart)}`); } } else if (!hors) v.alerte = false;
    const s = !hors && (ici.section || null), dur = !hors && ici.dur; suite.hidden = !s; if (s) { const cle = `${ici.j}.${s.km0}.${dur ? Math.round(dur.dans * 5) : ''}`; if (cle !== v.cle) { v.cle = cle; const b = badge(s.niveau == null ? null : { n: s.niveau, estime: s.estime }); suite.replaceChildren(...[`${titreSection(s)} vers ${destination(s)} `, b, dur ? el('small', {}, dur.dans > .05 ? `Passage délicat dans ${metres(dur.dans * 1000)} : prends ton temps.` : 'Passage délicat ici : prends ton temps.') : null].filter(Boolean)); } }
    bis.hidden = hors || !bisIci(ici); const connus = abris(t, p, hors ? null : ici, new Date().toISOString().slice(0, 10)), l = deuxAbris(connus), r = routeProche(connus), ou = a => `${a.nom}${precision(a)}, ${a.marche != null ? `${metres(a.marche * 1000)} ${a.sens === 'devant' ? 'devant toi' : 'en arrière'}${a.heures > .1 ? `, ${heures(Math.max(.25, a.heures))}` : ''}` : `à ${metres(a.vol)} à vol d’oiseau, ${a.vers}`}`;
    montrer(abri, l.length ? `Abri${l.length > 1 ? 's' : ''} : ${l.map(ou).join(' ; ')}.` : ''); montrer(route, r && !l.includes(r) ? `Route la plus proche : ${ou(r)}.` : '');
    coord.textContent = position(p); dicte.textContent = `En degrés et minutes : ${dicter(p)}.`; if (!hors && ici.coord[2] != null) v.fix.alt = ici.coord[2]; direAlt(); envoyer.disabled = false;
    if (v.partage) mesure({ p, alt: v.fix.alt, precision: c.accuracy, quand: v.fix.quand, jour: loin ? null : ici.j, km: loin ? null : Math.round(ici.km * 100) / 100, hors: hors && !loin });
    montrerMoi(p, c.accuracy, hors && !loin ? ici.coord : null, hors); vieillir(); if (premier && !loin) centrer(p);
  }
  if (!gpsPossible()) { ecrireEtat('Ce navigateur ne donne pas la position.', 'hors'); return; }
  v.arret = suivreGps(recu, e => { if (vie !== v) return; if (e.code === 1 || !v.fix) ecrireEtat(ERREURS[e.code] || ERREURS[2], 'hors'); if (e.code === 1 && natif) reglages.hidden = false; vieillir(); }, () => { if (vie === v) { v.muet = true; muet.hidden = reglages.hidden = false; } }); v.tic = setInterval(vieillir, 5000);
}
