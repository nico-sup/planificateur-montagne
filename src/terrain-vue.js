// « Ma position » : à ouvrir sur le sentier. Marche sans réseau. La position ne quitte l'appareil que si la personne l'envoie, ou l'a partagée avec son groupe.
import { carte, montrerMoi, plein, souligner, toutMontrer } from './carte.js';
import { ouvrir } from './bis.js';
import { etapeDuJour } from './calendrier.js';
import { dit } from './langue.js';
import { distance, heures as enHeures } from './geo.js';
import { altitudeDe } from './relief.js';
import { aujourdhui, guider } from './sejour.js';
import { noterPosition } from './derniere.js';
import { badge } from './sections-vue.js';
import { abris, bisIci, confirme, deuxAbris, dicter, direction, douteIci, horsTrace, messageSecours, POINTS, position, situerSurTrace, routeProche } from './terrain.js';
import { destination, titreSection } from './sections.js';
import { precision } from './toit.js';
import { gpsPossible, guiderMoteur, moteur, natif, notifierIci, ouvrirReglages, partagerTexte, partageTexte, suivreGps } from './natif.js';
import { arriver, brancher, clore, fini, mesure, partage, SANS_RESEAU } from './partage.js';
import { consignes } from './doutes.js';
import { boutDe, longueur, tropLong } from './doutes-vue.js';
import { $, dire, el, km, nb, picto, ecrit } from './ui.js';
let vie = null, surUrgence = () => {}, surSommets = () => {}; const large = matchMedia('(min-width:960px)');
const heures = h => enHeures(h).replaceAll(' ', '\u00a0');
// Centré dans la partie visible, au-dessus du panneau.
function centrer([lon, lat]) { carte.setView([lat, lon], Math.max(14, carte.getZoom()), { animate: false }); const h = large.matches ? 0 : $('terrain').offsetHeight; if (h) carte.panBy([0, h / 2 - 40], { animate: false }); }
const metres = m => (m < 950 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : `${km(m / 1000)} km`);
const ERREURS = { 1: 'La position est bloquée. Autorise-la pour ' + (natif ? 'l’app' : 'ce site') + ' dans les réglages de ton téléphone.', 2: 'Position introuvable pour l’instant. Mets-toi à découvert et attends un peu.', 3: 'Toujours pas de position. Mets-toi à découvert et attends un peu.' };
const age = ms => { const s = Math.round(ms / 1000); return s < 90 ? `${s} secondes` : `${Math.round(s / 60)} minutes`; };
export const surBoutonUrgence = f => { surUrgence = f; }, surBoutonSommets = f => { surSommets = f; };
// Les mêmes alertes, écrites d'avance pour le moteur du téléphone : il les affiche quand la page dort. {m} : la distance, qu'il remplit.
function textesMoteur(t) {
  const m = metres(420), trou = x => dit(x).replace(m, '{m}'), l = [dit('1,5 km').includes('.') ? '.' : ',', dit('Tu t’éloignes de la trace'), ...POINTS.map(d => trou(`Elle est à ${m}, au ${d}. Si tu l’as perdue, reviens sur tes pas.`))];
  t.etapes.forEach((e, j) => { for (const x of e.doutes || []) { if (x.court || x.m < 150) continue; const d = x.detour && !tropLong(x.detour) ? x.detour : null, vers = d ? consignes(d).find(p => p.nom)?.nom : null, quoi = x.dur > x.flou ? 'Portion délicate' : 'Chemin peu décrit'; l.push([j, x.km0 - (x.detour?.retour || 0), x.km0, x.km1, dit(quoi), trou(`${quoi} dans ${m}, sur ${longueur(x)}.`), dit(`${quoi} ici, sur ${longueur(x)}.`), d ? trou(`Le détour${vers ? ` par ${vers}` : ''} part dans ${m}.`) : ''].map(y => String(y).replace(/[\t\n]/g, ' ')).join('\t')); } });
  return l.join('\n');
}
export function arreterTerrain() { if (!vie) return; guiderMoteur(null); vie.arret?.(); clearInterval(vie.tic); vie.fin?.(); removeEventListener('partage', vie.poser); vie.groupe?.gens.fermer(); if (vie.partage) fini(); const j = vie.journee; vie = null; j?.fermer(); $('terrain').hidden = true; document.body.classList.remove('sur-terrain'); montrerMoi(null); }
export function suivre(t, { date, groupe, pas, fin, journee } = {}) {
  if (vie) { if (vie.fix) centrer(vie.fix.p); return; }
  toutMontrer();
  const j0 = date ? Math.round((Date.parse(aujourdhui()) - Date.parse(date)) / 864e5) : null, jx = j0 != null && j0 >= 0 ? etapeDuJour(t, j0) : -1, jour = jx >= 0 ? jx : null, v = vie = { fin, journee, groupe, fix: null, ici: null, hors: [], alerte: false, dits: new Set() };
  const etat = el('p', { class: 'etat', role: 'status' }, 'Recherche de ta position…'), detail = el('p', { class: 'reste-trace' }), suite = el('p', { hidden: true }), portion = el('div', { class: 'portion-ici', role: 'status', hidden: true }), niveau = el('span'), abri = el('p', { hidden: true }), route = el('p', { hidden: true }), vieux = el('p', { class: 'alerte', hidden: true }), coord = el('p', { class: 'coord' }, 'Position pas encore connue'), dicte = el('p', { class: 'note' }), haut = el('p', { class: 'note' });
  const bis = el('button', { type: 'button', class: 'second', hidden: true, onclick: () => { const y = douteIci(t, v.ici)?.x; if (y?.detour && !tropLong(y.detour)) return souligner([{ coords: boutDe(t.etapes[v.ici.j], y.km0, y.km1), couleur: '#c92a2a', tirets: '2 11', texte: 'Portion à éviter', croix: true }, { coords: ouvrir(y.detour.trace), couleur: '#1c2b23', texte: 'Détour' }]); const x = bisIci(v.ici); if (!x) return; const e = t.etapes[v.ici.j], a = x.s.km0 * 1000, b = a + x.s.km * 1000; let d = 0; const bout = e.coords.filter((c, i) => { if (i) d += distance(e.coords[i - 1], c); return d >= a - 20 && d <= b + 20; }); souligner([{ coords: bout, couleur: '#c92a2a', tirets: '2 11', texte: 'Passage à éviter', croix: true }, { coords: ouvrir(x.b.voie.trace), couleur: '#1c2b23', texte: 'Chemin bis' }]); } }, 'Chemin bis');
  const message = () => messageSecours(v.fix.p, { alt: v.fix.alt, precision: v.fix.precision, etape: v.ici ? `${t.etapes[v.ici.j].titre}, jour ${v.ici.j + 1}` : null }), envoyer = el('button', { type: 'button', class: 'second', disabled: true, onclick: async () => { const texte = message(); try { if (await partagerTexte(texte, true) === 'copie') dire('Message copié'); } catch { dire('Lis la position affichée : l’envoi n’a pas marché'); } } }, partageTexte() ? 'Envoyer ma position' : 'Copier ma position');
  const appel = el('button', { type: 'button', class: 'urgence', onclick: () => surUrgence(t) }, 'Urgence');
  const muet = el('p', { class: 'alerte', hidden: true }, 'Notifications refusées : écran éteint, rien ne te préviendra si tu quittes la trace.');
  const reglages = el('button', { type: 'button', class: 'second', hidden: true, onclick: ouvrirReglages }, 'Ouvrir les réglages');
  const fermer = el('button', { type: 'button', class: 'rond', 'aria-label': 'Fermer le guidage', onclick: () => { const p = v.agrandi; guider(false); arreterTerrain(); if (p) plein(false); } }, picto('fermer'));
  // Partage avec le groupe : son état est toujours visible, qu'il parte ou non.
  // `groupe` : { id, partager(), marche(), gens }. Pendant une activité, c'est « Terminer » qui signale l'arrivée.
  const dit = el('p', { role: 'status' }), envoi = el('div', { class: 'envoi', hidden: true }), garde = el('span', { hidden: true }, 'Ta position reste sur ton téléphone. ');
  const arrive = el('button', { type: 'button', class: 'second', id: 'arrive', onclick: async () => { arrive.disabled = true; try { await arriver(); arreterTerrain(); plein(false); dire('Ton arrivée est affichée au groupe'); } catch { arrive.disabled = false; dire('Pas de réseau : ton arrivée n’est pas partie. Réessaie quand ça capte.'); } } }, 'Signaler mon arrivée');
  const montre = el('button', { type: 'button', class: 'second', id: 'montrer-position', onclick: () => groupe.partager() }, 'Partager ma position'), cesse = el('button', { type: 'button', class: 'second', id: 'cacher-position', onclick: async () => { cesse.disabled = true; const su = await clore(); cesse.disabled = false; dire(su ? 'Ta position n’est plus visible' : SANS_RESEAU); } }, 'Ne plus partager');
  // Le partage peut commencer ou s'arrêter en route : la boîte suit.
  v.poser = () => {
    if (vie !== v) return; const lien = !!groupe && partage()?.id === groupe.id; garde.hidden = lien; if (!groupe) return; envoi.hidden = false;
    if (!lien) { if (v.partage) { v.partage = false; fini(); } envoi.classList.remove('souci'); envoi.classList.add('muet'); dit.textContent = 'Le groupe ne voit pas ta position.'; envoi.replaceChildren(dit, el('div', { class: 'rang' }, montre)); return; }
    envoi.classList.remove('muet'); envoi.replaceChildren(dit, el('div', { class: 'rang' }, groupe.marche() ? null : arrive, cesse)); if (v.partage) return; v.partage = true;
    brancher(e => { if (vie !== v || !e) return; ecrit(dit, e.texte); envoi.classList.toggle('souci', e.souci); if (!partage()) envoi.replaceChildren(dit); }); if (v.fix) envoyerPoint();
  };
  const envoyerPoint = () => mesure({ p: v.fix.p, alt: v.fix.alt, precision: v.fix.precision, quand: v.fix.quand, ...v.place }); addEventListener('partage', v.poser);
  // Réduit au départ : la carte d'abord. Ce qui alerte reste toujours visible, le reste vient d'un appui.
  const sos = el('button', { type: 'button', class: 'urgence sos-court', 'aria-label': 'Urgence', onclick: () => surUrgence(t) }, 'SOS'), deplier = el('button', { type: 'button', class: 'rond', id: 'deplier-terrain' }), reduire = oui => { $('terrain').classList.toggle('reduit', oui); deplier.replaceChildren(picto(oui ? 'monter' : 'baisser')); deplier.setAttribute('aria-label', oui ? 'Plus d’infos' : 'Moins d’infos'); deplier.setAttribute('aria-expanded', String(!oui)); };
  deplier.addEventListener('click', () => { reduire(!$('terrain').classList.contains('reduit')); $('terrain').scrollTop = 0; if (v.fix && !(v.ici?.ecart > 5000)) centrer(v.fix.p); }); reduire(!large.matches);
  $('terrain').replaceChildren(el('div', { class: 'tete-terrain' }, etat, sos, deplier, fermer), envoi, muet, reglages, vieux, detail, portion, journee?.boite || '', groupe?.gens.boite || '', suite, abri, route, el('div', { class: 'rang' }, appel, el('button', { type: 'button', class: 'second', onclick: () => surSommets() }, 'Sommets'), bis), el('div', { class: 'ici' }, coord, dicte, haut, el('div', { class: 'rang' }, envoyer)), el('p', { class: 'note' }, garde, (natif ? 'Le suivi continue écran éteint et te prévient si tu quittes la trace. Garde l’app ouverte en arrière-plan : la fermer arrête le suivi. Il use la batterie : arrête-le en arrivant.' : `Le suivi s’arrête quand l’écran s’éteint : rouvre l’app pour vérifier.`))); v.poser();
  $('terrain').hidden = false; document.body.classList.add('sur-terrain'); if (!large.matches && !document.body.classList.contains('carte-pleine')) { v.agrandi = true; plein(true); }
  const ecrireEtat = (texte, classe) => { ecrit(etat, texte); etat.className = `etat ${classe}`; }, montrer = (n, texte) => { n.hidden = !texte; if (texte) ecrit(n, texte); };
  function vieillir() { if (vie !== v || !v.fix) return; const a = Date.now() - v.fix.quand; montrer(vieux, a <= (natif ? 18e4 : 45e3) ? '' : natif ? `Dernière position il y a ${age(a)} : soit tu n’as pas bougé, soit le téléphone ne capte plus les satellites.` : `Position d’il y a ${age(a)} : le téléphone ne capte plus les satellites.`); }
  const direAlt = () => { haut.textContent = `Précision : ${Math.round(v.fix.precision)} m. Altitude : ${v.fix.alt != null ? `environ ${nb(v.fix.alt)} m` : 'inconnue'}.`; };
  function recu(pos) {
    if (vie !== v) return; const c = pos.coords, p = [c.longitude, c.latitude], premier = !v.fix; reglages.hidden = !v.muet; v.fix = { p, precision: c.accuracy, alt: c.altitude ?? (v.sol && distance(v.sol.p, p) < 60 ? v.sol.z : null), quand: Date.now() };
    // Le téléphone ne donne pas l'altitude : on la lit dans le relief déjà chargé.
    if (v.fix.alt == null && !v.lit) { v.lit = true; altitudeDe(p).then(z => { v.lit = false; if (z != null && vie === v) { v.sol = { p, z }; if (v.fix) { v.fix.alt ??= z; direAlt(); } } }, () => { v.lit = false; }); }
    const ici = v.ici = situerSurTrace(t, p, { jour, avant: v.ici?.ecart < 300 ? v.ici : null }), e = t.etapes[ici.j], hors = horsTrace(ici.ecart, c.accuracy), loin = ici.ecart > 5000;
    if (hors) { ecrireEtat(loin ? `Tu es à ${metres(ici.ecart)} du parcours` : `Tu es à ${metres(ici.ecart)} de la trace`, 'hors'); detail.textContent = loin ? 'Le suivi commencera quand tu seras près du sentier.' : `La trace est au ${direction(p, ici.coord)}. Si tu l’as perdue, reviens sur tes pas plutôt que de couper.`; }
    else { ecrireEtat(`Sur la trace, J${ici.j + 1}, km ${km(ici.km)}`, 'sur'); detail.textContent = ici.reste < .15 ? `Tu arrives : ${e.points.at(-1).nom}.` : `Reste ${km(ici.reste)} km et ${nb(ici.monte)} m de montée, environ ${heures(ici.heures)} avec les pauses, jusqu’à ${e.points.at(-1).nom}.`; }
    if (confirme(v.hors, hors && !loin)) { if (!v.alerte) { v.alerte = true; navigator.vibrate?.([300, 150, 300]); notifierIci('Tu t’éloignes de la trace', `Elle est à ${metres(ici.ecart)}, au ${direction(p, ici.coord)}. Si tu l’as perdue, reviens sur tes pas.`); dire(`Tu t’éloignes de la trace : ${metres(ici.ecart)}`); } } else if (!hors) v.alerte = false;
    const s = !hors && (ici.section || null), dur = !hors && ici.dur; suite.hidden = !s; if (s) { const cle = `${ici.j}.${s.km0}.${dur ? Math.round(dur.dans * 5) : ''}`; if (cle !== v.cle) { v.cle = cle; const b = badge(s.niveau == null ? null : { n: s.niveau, estime: s.estime }); suite.replaceChildren(...[`${titreSection(s)} vers ${destination(s)} `, b, dur ? el('small', {}, dur.dans > .05 ? `Passage délicat dans ${metres(dur.dans * 1000)} : prends ton temps.` : 'Passage délicat ici : prends ton temps.') : null].filter(Boolean)); } }
    // Une portion délicate s'annonce avant le carrefour où l'on peut encore choisir, une seule fois.
    const y = hors ? null : douteIci(t, ici), cleY = y ? `${ici.j}.${y.x.km0}.${y.dedans ? 'ici' : Math.round(y.dans * 5)}.${y.avant > .03}` : ''; portion.hidden = !y; if (cleY !== v.cleY) { v.cleY = cleY; if (y) {
      const d = y.x.detour && !tropLong(y.x.detour) ? y.x.detour : null, vers = d ? consignes(d).find(p => p.nom)?.nom : null, dur = y.x.dur > y.x.flou, quoi = dur ? 'Portion délicate' : 'Chemin peu décrit', l = `${quoi} ${y.dedans ? 'ici' : `dans ${metres(y.dans * 1000)}`}, sur ${longueur(y.x)}.`;
      portion.replaceChildren(el('strong', {}, l), el('span', {}, !d ? 'Pas de détour raisonnable sur la carte. Si le sentier disparaît, fais demi-tour.' : y.dedans ? `Si ça ne passe pas, reviens sur tes pas : le détour${vers ? ` par ${vers}` : ''} part ${metres(Math.max(10, (ici.km - y.choix) * 1000))} en arrière.` : y.avant > .03 ? `Le détour${vers ? ` par ${vers}` : ''} part dans ${metres(y.avant * 1000)} : décide-toi là.` : `Le détour${vers ? ` par ${vers}` : ''} ${y.avant > -.03 ? 'part ici' : `part ${metres(-y.avant * 1000)} en arrière`}.`));
      const id = `${ici.j}.${y.x.km0}`; if (y.x.m >= 150 && y.avant < .4 && !v.dits.has(id)) { v.dits.add(id); if (!premier) { navigator.vibrate?.([200, 100, 200]); notifierIci(quoi, d && y.avant > .03 ? `${l} Le détour${vers ? ` par ${vers}` : ''} part dans ${metres(y.avant * 1000)}.` : l); } } } }
    const prend = y?.x.detour && !tropLong(y.x.detour); bis.textContent = prend ? 'Voir le détour' : 'Chemin bis'; bis.hidden = hors || (!prend && !bisIci(ici)); const connus = abris(t, p, hors ? null : ici, aujourdhui()), l = deuxAbris(connus), r = routeProche(connus), ou = a => `${a.nom}${precision(a)}, ${a.marche != null ? `${metres(a.marche * 1000)} ${a.sens === 'devant' ? 'devant toi' : 'en arrière'}${a.heures > .1 ? `, ${heures(Math.max(.25, a.heures))}` : ''}` : `à ${metres(a.vol)} à vol d’oiseau, ${a.vers}`}`;
    montrer(abri, l.length ? `Abri${l.length > 1 ? 's' : ''} : ${l.map(ou).join(' ; ')}.` : ''); montrer(route, r && !l.includes(r) ? `Route la plus proche : ${ou(r)}.` : '');
    coord.textContent = position(p); dicte.textContent = `En degrés et minutes : ${dicter(p)}.`; if (!hors && ici.coord[2] != null) v.fix.alt = ici.coord[2]; direAlt(); envoyer.disabled = false;
    journee?.situer(ici); if (!loin) pas?.({ j: ici.j, km: ici.km, quand: v.fix.quand, hors, p, precision: c.accuracy });
    v.place = { jour: loin ? null : ici.j, km: loin ? null : Math.round(ici.km * 100) / 100, hors: hors && !loin }; if (v.partage) envoyerPoint(); groupe?.gens.situer({ p, quand: v.fix.quand, ...v.place });
    noterPosition(v.fix); montrerMoi(p, c.accuracy, hors && !loin ? ici.coord : null, hors); vieillir(); if (premier && !loin) centrer(p);
  }
  if (!gpsPossible()) { ecrireEtat('Ce navigateur ne donne pas la position.', 'hors'); return; }
  if (moteur) guiderMoteur(t, jour, textesMoteur(t));
  v.arret = suivreGps(recu, e => { if (vie !== v) return; if (e.code === 1 || !v.fix) ecrireEtat(ERREURS[e.code] || ERREURS[2], 'hors'); if (e.code === 1 && natif) reglages.hidden = false; vieillir(); }, () => { if (vie === v) { v.muet = true; muet.hidden = reglages.hidden = false; } }); v.tic = setInterval(vieillir, 5000);
}
