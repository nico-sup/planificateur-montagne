// Urgence : du problème touché au bon appel, avec ce qu'il faut dire. Calculs purs, tout marche sans réseau.
import { cumul, distance } from './geo.js';
import { dicter, position } from './terrain.js';
import { destination } from './sections.js';
// Conseils courts et prudents : ils occupent les premières minutes, l'opérateur prend ensuite le relais. `vie` : l'état de la personne compte.
export const CAS = [
  { cle: 'coince', nom: 'Coincé en paroi', detail: 'Barre rocheuse, falaise', picto: 'paroi', dit: 'Blocage en paroi : impossible de monter ou de descendre.', en: 'Stuck on a cliff: we cannot go up or down.', faire: ['Arrête-toi là où c’est stable. Ne tente plus de passer.', 'Attache-toi si tu as de quoi, et garde ton casque.', 'Couvre-toi tout de suite : l’attente refroidit vite.'] },
  { cle: 'chute', nom: 'Chute, blessure', detail: 'Fracture, plaie, choc', picto: 'plaie', vie: true, dit: 'Chute en montagne, avec blessure.', en: 'Fall in the mountains, with injury.', faire: ['Protège-toi des chutes de pierres avant d’approcher.', 'Ne déplace pas la personne, sauf danger immédiat.', 'Ça saigne beaucoup : appuie fort sur la plaie, sans relâcher.'] },
  { cle: 'malaise', nom: 'Malaise', detail: 'Cœur, souffle, allergie, altitude', picto: 'coeur', vie: true, dit: 'Malaise en montagne.', en: 'Medical emergency in the mountains.', faire: ['Arrêtez-vous. Laisse la personne dans la position où elle respire le mieux.', 'Allergie grave : aide-la à prendre son stylo d’adrénaline si elle en a un.', 'Très haut, avec confusion ou souffle court au repos : dis-le à l’opérateur, il faut souvent redescendre.'] },
  { cle: 'avalanche', nom: 'Avalanche', detail: 'Quelqu’un est emporté', picto: 'neige', vie: true, dit: 'Avalanche, avec personne emportée.', en: 'Avalanche, with a person caught.', faire: ['Vérifie qu’une deuxième coulée ne menace pas.', 'À plusieurs : un appelle, les autres cherchent tout de suite. DVA, sonde, pelle : le premier quart d’heure compte le plus.', 'Dégage la tête d’abord, pour qu’elle respire.'] },
  { cle: 'crevasse', nom: 'Crevasse', detail: 'Chute sur glacier', picto: 'crevasse', vie: true, dit: 'Chute dans une crevasse.', en: 'Fall into a crevasse.', faire: ['Garde la corde tendue et ancre-la.', 'N’approche pas du bord sans être encordé.', 'Parle à la personne : est-elle blessée, a-t-elle froid ?'] },
  { cle: 'perdu', nom: 'Perdu', detail: 'Brouillard, nuit, plus de trace', picto: 'aide', dit: 'Itinéraire perdu : impossible de continuer sans danger.', en: 'We are lost and cannot continue safely.', faire: ['Arrêtez-vous et restez groupés. Ne coupez pas tout droit dans la pente.', 'S’il fait jour et que tu retrouves la trace, reviens sur tes pas.', 'Sinon, appelle avant la nuit et avant la fin de ta batterie.'] },
  { cle: 'froid', nom: 'Froid, épuisement', detail: 'Ne peut plus avancer', picto: 'froid', vie: true, dit: 'Épuisement et froid : impossible de continuer.', en: 'Exhaustion and cold: cannot continue.', faire: ['Coupe le vent, isole la personne du sol, remplace le mouillé par du sec.', 'Boisson chaude et sucrée, seulement si elle est bien réveillée.', 'Pas de friction, pas de geste brusque.'] },
  { cle: 'foudre', nom: 'Foudre', detail: 'Quelqu’un est touché', picto: 'foudre', vie: true, dit: 'Personne touchée par la foudre.', en: 'Person struck by lightning.', faire: ['Quitte crête, sommet et câbles : la foudre peut retomber.', 'Tu peux toucher la personne sans danger.', 'Occupe-toi d’abord de celle qui ne répond pas.'] },
  { cle: 'disparu', nom: 'Quelqu’un manque', detail: 'Plus de nouvelles', picto: 'personne', dit: 'Une personne du groupe a disparu.', en: 'A member of our group is missing.', faire: ['Appelez, sifflez, écoutez. Restez groupés.', 'Note où et quand vous l’avez vue, ses vêtements, son numéro.', 'N’attends pas la nuit pour appeler.'] },
  { cle: 'autre', nom: 'Autre problème', detail: 'Explique-le au téléphone', picto: 'ajouter', dit: 'Besoin d’aide en montagne.', en: 'We need help in the mountains.', faire: ['Mets-toi à l’abri du danger.', 'Restez groupés et couvrez-vous.'] },
];
export const casDe = cle => CAS.find(c => c.cle === cle) || null;
// Ce qui revient le plus souvent pour cette sortie passe devant, sans rien cacher.
export function ordonner({ hiver, activite } = {}) {
  const devant = hiver ? ['avalanche', 'chute', 'froid', 'perdu', 'coince', 'malaise'] : activite === 'alpi' ? ['coince', 'chute', 'crevasse', 'malaise', 'perdu', 'foudre'] : ['coince', 'chute', 'malaise', 'perdu', 'foudre', 'froid', 'disparu'];
  return [...devant.map(casDe), ...CAS.filter(c => !devant.includes(c.cle))];
}
export const CIELS = { clair: ['Ciel dégagé', 'ciel dégagé', 'clear sky'], bouche: ['Brouillard', 'brouillard ou nuages', 'fog or clouds'], vent: ['Vent fort', 'vent fort', 'strong wind'], orage: ['Orage', 'orage', 'thunderstorm'] };
const minutes = ms => Math.max(1, Math.round(ms / 6e4)), vieux = (ms, en) => { const m = minutes(ms), h = Math.round(m / 60); return m < 90 ? (en ? `${m} min ago` : `il y a ${m} min`) : en ? `${h} h ago` : `il y a environ ${h} h`; };
// Une position a plus de deux minutes : elle est dite « ancienne », jamais donnée pour l'instant présent.
export const FRAIS = 12e4;
// Les endroits que l'on reconnaît sur une étape, pour dire où l'on est quand le téléphone ne capte pas les satellites.
export function reperes(t, j) {
  const e = t?.etapes?.[j]; if (!e?.coords?.length) return []; const d = cumul(e.coords), l = [], vers = x => { let k = d.findIndex(v => v >= x * 1000 - 5); if (k < 0) k = e.coords.length - 1; return e.coords[k]; };
  const ajoute = (nom, coord, km) => { if (nom && coord && !l.some(x => x.nom === nom || Math.abs(x.km - km) < .15)) l.push({ nom, coord: [coord[0], coord[1], coord[2]], km }); };
  ajoute(e.points?.[0]?.nom, e.coords[0], 0); ajoute(e.points?.at(-1)?.nom, e.coords.at(-1), d.at(-1) / 1000); for (const s of e.sections || []) ajoute(s.nom, vers(s.km0 + s.km), s.km0 + s.km); for (const s of e.sections || []) if (!s.nom) ajoute(destination(s), vers(s.km0 + s.km), s.km0 + s.km);
  return l.sort((a, b) => a.km - b.km);
}
// Entre quels repères se trouve ce kilomètre.
export function entre(t, j, km) { const l = reperes(t, j), a = [...l].reverse().find(x => x.km <= km + .05), b = l.find(x => x.km > km + .05); return { avant: a?.nom || null, apres: b?.nom || null }; }
// `ou` : { p, alt, precision, quand } mesuré, ou { repere } reconnu sur la trace. `ici` : situerSurTrace, quand on est près du parcours.
export function texteAppel({ cas, combien, repond, ciel, ou, ici, t, maintenant = Date.now() } = {}, en = false) {
  const c = casDe(cas), l = [en ? 'I need a mountain rescue.' : 'J’appelle pour un secours en montagne.'], p = ou?.repere ? ou.repere.coord : ou?.p, alt = ou?.repere ? ou.repere.coord[2] : ou?.alt;
  if (ou?.repere) l.push(en ? 'Position estimated from the route, not measured.' : 'Position estimée d’après l’itinéraire, pas mesurée.', `${en ? 'Last place recognised:' : 'Dernier endroit reconnu :'} ${ou.repere.nom}, ${position(p)}.`);
  else if (p) { const age = maintenant - ou.quand; l.push(`${en ? (age > FRAIS ? `Last known position, ${vieux(age, true)}` : 'Position') : age > FRAIS ? `Dernière position connue, ${vieux(age)}` : 'Position'} : ${position(p)}${ou.precision ? (en ? `, within ${Math.round(ou.precision)} m` : `, à ${Math.round(ou.precision)} m près`) : ''}.`); }
  else l.push(en ? 'I do not have my exact position.' : 'Je n’ai pas ma position exacte.');
  if (alt != null) l.push(en ? `Altitude: about ${Math.round(alt / 10) * 10} m.` : `Altitude : environ ${Math.round(alt / 10) * 10} m.`);
  const e = t?.etapes?.[ici?.j ?? ou?.repere?.j]; if (e) { const a = e.points[0].nom, b = e.points.at(-1).nom, q = ici ? entre(t, ici.j, ici.km) : null; l.push(en ? `On the way from ${a} to ${b}${q?.avant && q.apres ? `, between ${q.avant} and ${q.apres}` : ''}.` : `Sur le chemin de ${a} à ${b}${q?.avant && q.apres ? `, entre ${q.avant} et ${q.apres}` : ''}.`); }
  if (c) l.push(en ? c.en : c.dit);
  if (combien) l.push(en ? `${combien === 3 ? 'Three or more people' : combien === 2 ? 'Two people' : 'One person'} to rescue${repond == null || !c?.vie ? '' : repond ? ', responsive' : ', one not responding'}.` : `${combien === 3 ? 'Trois personnes ou plus' : combien === 2 ? 'Deux personnes' : 'Une personne'} à secourir${repond == null || !c?.vie ? '' : repond ? ', consciente' + (combien > 1 ? 's' : '') : combien > 1 ? ', dont une qui ne répond pas' : ', qui ne répond pas'}.`);
  else if (repond === false && c?.vie) l.push(en ? 'The person is not responding.' : 'La personne ne répond pas.');
  if (CIELS[ciel]) l.push(en ? `Weather here: ${CIELS[ciel][2]}.` : `Météo sur place : ${CIELS[ciel][1]}.`);
  return l;
}
// Le même contenu, à envoyer : avec un lien de carte seulement si la position est connue.
export function messageUrgence(x, en = false) { const p = x.ou?.repere ? x.ou.repere.coord : x.ou?.p; return `${texteAppel(x, en).join(' ')}${p ? ` https://maps.google.com/?q=${position(p).replace(' ', '')}` : ''}`; }
export const degres = p => dicter(p);
export const lienTel = num => `tel:${String(num).replace(/[^\d+]/g, '')}`;
// iPhone et Android n'écrivent pas le texte d'un SMS de la même façon.
export const lienSms = (num, texte, ios = false) => `sms:${num}${ios ? '&' : '?'}body=${encodeURIComponent(texte)}`;
// Refuges du séjour que l'on peut appeler, du plus proche au plus loin si la position est connue.
export function refugesAppelables(t, p) {
  const l = new Map(); const voir = q => { const num = String(q?.tel || '').split(/[;,/]/)[0].trim(), n = num.replace(/[^\d+]/g, ''); if (/^\+?\d{6,15}$/.test(n) && q.nom && !l.has(q.nom)) l.set(q.nom, { nom: q.nom, num, coord: q.coord, loin: p && q.coord ? distance(p, q.coord) : null }); };
  for (const e of t?.etapes || []) for (const q of e.points || []) voir(q); for (const j of t?.planB || []) for (const b of j || []) voir(b.point);
  return [...l.values()].sort((a, b) => (a.loin ?? 0) - (b.loin ?? 0));
}
