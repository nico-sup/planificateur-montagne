// Dormir sous tente : où la planter, et ce que l'on sait de la règle du lieu.
// Un camping de la carte est un emplacement officiel. À côté d'un refuge ou d'une cabane, la règle dépend du pays, de la région et du parc.
// `etat` : 'possible' (sous conditions), 'verifier' (règle locale inconnue ou à confirmer) ou 'interdit'. Dans le doute, c'est toujours 'verifier'.
// Règles relues le 28 décembre 2026. Sources : parcsnationaux.fr, guide « Bivouaquer de manière responsable » de la CIPRA, clubs alpins suisse et allemand, administrations des parcs.
import { distance } from './geo.js';
const CIPRA = 'https://www.cipra.org/media/files/vay_bivouac_whitepaper_fr_neu.pdf/@@download/file/VAY_Bivouac_Whitepaper_FR_neu.pdf', PARCS = 'https://www.parcsnationaux.fr/fr/des-decouvertes/visiter-et-semerveiller/la-reglementation-et-les-conseils/le-bivouac';
const CAS = 'https://www.sac-cas.ch/de/umwelt/bergsport-und-umwelt/campieren-und-biwakieren/', DAV = 'https://www.alpenverein.de/uebernachten-am-berg';
const HAUT = 2000, PRES_ROUTE = 3500; // mètres : au-dessus de la forêt presque partout dans les Alpes ; environ une heure de marche à vol d'oiseau
const oui = (texte, source) => ({ etat: 'possible', texte, source }), voir = (texte, source) => ({ etat: 'verifier', texte, source }), non = (texte, source) => ({ etat: 'interdit', texte, source });
// À vérifier aussi, mais la réponse est souvent non : l'app n'y va que si rien d'autre ne convient.
const douteux = (texte, source) => ({ ...voir(texte, source), douteux: true });
// Vraie réserve, où la tente est souvent interdite. Les parcs régionaux et les zones Natura 2000 n'en font pas partie.
const reserve = p => (/^(1|1a|1b|2|4)$/.test(p.c || '') || p.b === 'national_park' || /r[ée]serve naturelle|riserva naturale|naturschutzgebiet|jagdbann|wildruhe|district franc|nationalpark|nature reserve/i.test(`${p.n} ${p.s || ''}`)) && !/natura 2000|\b(zps|zsc|sic|spa|ffh)\b|adh[ée]sion|parc naturel r[ée]gional|naturpark/i.test(`${p.n} ${p.s || ''}`);
const FRANCE = {
  ecrins: 'une nuit, tente montée après 19 h et démontée avant 9 h, à plus d’une heure de marche d’une route ou des limites du cœur. Trop petite pour s’y tenir debout. Le parc prépare des règles plus strictes, surtout au bord des lacs',
  mercantour: 'une nuit, de 19 h à 9 h, à plus d’une heure de marche d’une route ou des limites du cœur. Dans le secteur des Merveilles, seulement aux endroits prévus près des refuges',
  pyrenees: 'une nuit, de 19 h à 9 h, à plus d’une heure de marche d’une route ou des limites du cœur. Dans la réserve du Néouvielle, seulement aux aires d’Orédon et d’Aubert',
};
function france({ region, parcs, route, date }) {
  const nom = r => parcs.find(p => r.test(p.n) && !/adh[ée]sion/i.test(`${p.n} ${p.s || ''}`)), m = date ? +date.slice(5, 7) : 0;
  if (nom(/parc national de la vanoise/i)) return m && (m < 6 || m > 9) ? non('Cœur du parc de la Vanoise : la tente n’y est admise que du 1er juin au 30 septembre, près de certains refuges.', PARCS) : douteux('Cœur du parc de la Vanoise : tente seulement à côté de certains refuges, de 19 h à 8 h, du 1er juin au 30 septembre, et sur réservation. Demande au gardien si ce refuge en fait partie.', PARCS);
  for (const [k, r, parc] of [['ecrins', /parc national des [ée]crins/i, 'des Écrins'], ['mercantour', /parc national du mercantour/i, 'du Mercantour'], ['pyrenees', /parc national des pyr[ée]n[ée]es/i, 'des Pyrénées']]) if (nom(r)) return route < PRES_ROUTE ? voir(`Cœur du parc ${parc} : ${FRANCE[k]}. Ici une route semble proche : demande au parc ou au gardien.`, PARCS) : oui(`Cœur du parc ${parc} : ${FRANCE[k]}.`, PARCS);
  if (/^FR-(20R|2A|2B|COR)$/.test(region)) return voir('Corse : sur le GR 20, la tente n’est admise que sur les emplacements des refuges, à réserver. Ailleurs, demande au parc régional ou à la commune.', 'https://www.ffrandonnee.fr/s-informer/actualites/gr-20-ouverture-des-reservations-pour-la-saison-2026');
  if (nom(/contamines/i)) return voir('Réserve des Contamines-Montjoie : tente admise de 19 h à 9 h, seulement aux sites prévus (La Rollaz et La Balme), à réserver.', 'https://www.ffrandonnee.fr/s-informer/actualites/le-bivouac-sur-la-grande-traversee-des-alpes-gr-5-gta');
  if (nom(/hauts[- ]plateaux du vercors/i)) return oui('Réserve des Hauts Plateaux du Vercors : une nuit, de 17 h à 9 h.', CIPRA);
  const r = parcs.find(reserve); if (r) return voir(`« ${r.n} » : zone protégée, avec ses propres règles pour la tente. Demande avant de partir.`, CIPRA);
  return oui('Une nuit, du coucher au lever du soleil, sauf interdiction de la commune ou du propriétaire. Demande au refuge où te mettre.', CIPRA);
}
function italie({ region, parcs }) {
  if (region === 'IT-23') return non('Vallée d’Aoste : la tente est interdite près des refuges et dans les zones protégées. Ailleurs, seulement au-dessus de 2 500 m, du coucher au lever du soleil.', CIPRA);
  if (region === 'IT-34' || region === 'IT-36') return non(`${region === 'IT-34' ? 'Vénétie' : 'Frioul-Vénétie Julienne'} : la tente n’est admise que dans les zones prévues et équipées.`, CIPRA);
  const p = parcs.find(x => reserve(x) || /parco/i.test(x.n)); if (p) return douteux(`« ${p.n} » : en Italie, la tente n’est en général pas admise dans les parcs, sauf aux endroits qu’ils autorisent. Demande au parc et au refuge.`, CIPRA);
  if (region === 'IT-32') return voir('Trentin-Haut-Adige : 24 heures au plus, là où rien ne l’interdit et avec l’accord du propriétaire. Demande au refuge.', CIPRA);
  if (region === 'IT-21') return oui('Piémont : admise 48 heures au plus, là où il n’y a pas de camping. Demande au refuge et à la commune.', CIPRA);
  return voir('Italie : une nuit, du crépuscule à l’aube, est souvent tolérée, mais la commune décide. Demande au refuge.', CIPRA);
}
function suisse({ parcs, alt }) {
  const p = parcs.find(reserve); if (p) return non(`« ${p.n} » : la tente est interdite dans les réserves et au Parc national suisse.`, CAS);
  return alt >= HAUT ? oui('Suisse : au-dessus de la forêt, une nuit à quelques personnes pose rarement problème. Près d’une cabane ou d’un alpage, demande d’abord. Un canton ou une commune peut l’interdire.', CAS) : voir('Suisse : ici, trop bas pour être sûr d’être au-dessus de la forêt. Demande à la cabane ou à la commune.', CAS);
}
function autriche({ region, parcs, alt }) {
  const p = parcs.find(reserve); if (p) return non(`« ${p.n} » : la tente est interdite dans les zones protégées.`, CIPRA);
  if (region === 'AT-7' || region === 'AT-2' || region === 'AT-3') return non(`${{ 'AT-7': 'Tyrol', 'AT-2': 'Carinthie', 'AT-3': 'Basse-Autriche' }[region]} : camper hors des campings est interdit, même pour une nuit prévue. Seul le bivouac d’urgence est admis.`, 'https://www.alpenverein.de/uebernachten-am-berg');
  return voir(alt >= HAUT ? 'Autriche : au-dessus de la forêt et hors des pâturages, une nuit est souvent tolérée dans ce Land. Demande au refuge et à la commune.' : 'Autriche : il faut l’accord du propriétaire, et la tente est interdite en forêt. Demande au refuge.', CIPRA);
}
function espagne({ parcs, type }) {
  const nom = r => parcs.some(p => r.test(p.n));
  if (nom(/aig[üu]estortes/i)) return non('Parc d’Aigüestortes : ni camping ni bivouac, dans le parc et autour, sauf dans les zones prévues.', 'https://www.miteco.gob.es/es/parques-nacionales-oapn/red-parques-nacionales/parques-nacionales/aiguestortes/guia-visitante/recomendaciones.html');
  if (nom(/ordesa/i)) return voir('Parc d’Ordesa : interdit dans le secteur d’Ordesa, sauf sur l’aire de Góriz, à réserver. Dans les autres secteurs, une altitude minimale s’applique. Demande au parc.', 'https://www.aragon.es/-/parque-nacional-de-ordesa-y-monte-perdido');
  if (nom(/sierra nevada/i)) return type === 'refuge' ? non('Sierra Nevada : la tente est interdite à moins de 500 m d’un refuge gardé.', 'https://www.miteco.gob.es/es/parques-nacionales-oapn/red-parques-nacionales/parques-nacionales/sierra-nevada/guia-visitante/normas-recomendaciones.html') : voir('Sierra Nevada : une seule nuit au même endroit, à déclarer au parc avant de partir.', 'https://www.miteco.gob.es/es/parques-nacionales-oapn/red-parques-nacionales/parques-nacionales/sierra-nevada/guia-visitante/normas-recomendaciones.html');
  return voir('Espagne : la règle change selon la région, le parc et l’altitude. Demande au refuge et au parc.', null);
}
const FERMES = { de: ['Allemagne : planter une tente hors des campings est interdit dans les Alpes bavaroises, même pour une nuit.', DAV], si: ['Slovénie : la tente n’est admise qu’aux endroits prévus. Dans le parc du Triglav, elle est interdite et punie d’une amende.', CIPRA], pl: ['Tatras polonaises : bivouac interdit dans le parc. On dort dans les refuges.', 'https://tpn.gov.pl'], sk: ['Tatras slovaques : bivouac interdit dans le parc, hors des endroits prévus.', 'https://www.tanap.sk'], jp: ['Japon : dans les parcs de montagne, la tente n’est admise que sur les emplacements prévus.', 'https://chubusangaku.jp/faqs'] };
export function regleTente({ pays, region = '', parcs = [], alt = 0, type = 'refuge', route = Infinity, date = '' }) {
  const x = { region, parcs, alt, type, route, date }, p = String(pays || '').toLowerCase();
  if (FERMES[p]) return non(...FERMES[p]);
  if (p === 'fr') return france(x); if (p === 'it') return italie(x); if (p === 'ch') return suisse(x); if (p === 'at') return autriche(x); if (p === 'es') return espagne(x);
  if (p === 'no') return oui('Norvège : deux nuits au plus au même endroit, à 150 m au moins de toute maison ou cabane habitée, hors des terres cultivées.', 'https://www.visitnorway.com/plan-your-trip/travel-tips-a-z/right-of-access/');
  if (p === 'gb' && region === 'GB-SCT') return oui('Écosse : admise en petit groupe, une à trois nuits au même endroit, loin des maisons et des routes. Des règles locales peuvent la limiter.', 'https://www.outdooraccess-scotland.scot/practical-guide-all/camping');
  return voir('Règle locale non connue de l’app. Demande au refuge, au parc ou à la commune avant de compter dessus.', null);
}
// Un point, une question : dans quel pays, quelle région et quels parcs est-il ? Tout tient en une seule demande.
export const requeteRegles = points => `[out:json][timeout:40];\n${points.map(([x, y], i) => `make q i="${i}";out;is_in(${y.toFixed(5)},${x.toFixed(5)})->.a;(area.a["boundary"~"^(national_park|protected_area)$"];area.a["admin_level"="2"];area.a["ISO3166-2"];)->.b;.b convert z n=t["name"],b=t["boundary"],c=t["protect_class"],p=t["ISO3166-1"],r=t["ISO3166-2"],s=t["protection_title"];out;`).join('\n')}`;
export function lireRegles(json, combien) {
  const l = Array.from({ length: combien }, () => ({ pays: null, regions: [], parcs: [] })); let k = null;
  for (const { type, tags: t = {} } of json.elements || []) { if (type === 'q') { k = l[+t.i] || null; continue; } if (!k) continue; if (t.p) k.pays = t.p.toLowerCase(); if (t.r) k.regions.push(t.r); if (/^(national_park|protected_area)$/.test(t.b) && t.n) k.parcs.push({ n: t.n, b: t.b, c: t.c, s: t.s }); }
  return l.map(x => (x.pays ? x : null));
}
// La région qui fait la règle : première subdivision du pays. « FR-05 » est un département, « IT-TN » une province.
const REGLEE = /^(IT-\d\d|AT-\d|GB-SCT|FR-(20R|2A|2B|COR))$/;
export const regionDe = l => l.find(r => REGLEE.test(r)) || '';
// Emplacements à côté des refuges et des cabanes, avec leur règle. `lire(points)` interroge la carte ; sans réponse, rien n'est supposé autorisé.
export async function preparerTentes(zone, c, lire) {
  const r = zone.reseau, bon = l => (l.type === 'refuge' || l.type === 'cabane') && !l.surplus && !l.prive && (!r || r.noeudDe.has(l.id)), camps = zone.lieux.filter(l => l.type === 'camping' && !l.sansTente);
  const hotes = []; for (const l of zone.lieux.filter(bon).sort((a, b) => (a.type === 'cabane') - (b.type === 'cabane'))) if (![...hotes, ...camps].some(h => distance(h.coord, l.coord) < 250)) hotes.push(l);
  const libres = (typeof c.nuits === 'string' && c.nuits ? JSON.parse(c.nuits) : []).filter(x => x.coord && (x.type === 'point' || x.type === 'bivouac')), points = [...hotes.map(l => l.coord), ...libres.map(x => x.coord)], cle = points.join('|');
  if (zone.lusTente?.cle !== cle) { let l = null; try { l = points.length ? await lire(points) : []; } catch (e) { if (e?.name === 'Annule') throw e; console.warn('Règles de la tente non lues', e); } Object.defineProperty(zone, 'lusTente', { value: { cle: l ? cle : null, l: l || [] }, configurable: true }); }
  const routes = zone.lieux.filter(l => l.id?.[0] === 'A' && !l.sansRoute).map(l => l.coord), juger = (coord, alt, type, i) => { const lu = zone.lusTente.l[i]; return regleTente({ pays: lu?.pays || (FERMES[zone.pays] ? zone.pays : null), region: regionDe(lu?.regions || []), parcs: lu?.parcs || [], alt: alt || 0, type, route: Math.min(Infinity, ...routes.map(a => distance(a, coord))), date: c.date }); };
  const tentes = hotes.map((l, i) => ({ id: `B${l.id}`, type: 'bivouac', nom: `${l.nom} (tente)`, hote: l.type, coord: l.coord, alt: l.alt, places: null, tel: l.tel, mail: l.mail, site: l.site, fiche: l.fiche, source: l.source, regle: juger(l.coord, l.alt, l.type, i) }));
  Object.defineProperty(zone, 'tentes', { value: tentes, configurable: true, writable: true });
  Object.defineProperty(zone, 'reglesLibres', { value: libres.map((x, i) => ({ coord: x.coord, regle: juger(x.coord, x.alt || zone.relief?.alt(...x.coord), 'libre', hotes.length + i) })), configurable: true });
  if (r) for (const t of tentes) r.noeudDe.set(t.id, r.noeudDe.get(t.id.slice(1)));
  return tentes;
}
// Un refuge devient un emplacement de tente dans la liste des nuits, avant que la règle soit lue.
export const enTente = l => (l.type === 'refuge' || l.type === 'cabane' ? { ...l, type: 'bivouac', hote: l.type, nom: `${l.nom} (tente)`, places: null, confort: undefined } : l);
// Combien de nuits demandent encore une vérification, pour le dire avant d'ouvrir la fiche.
export const aVerifier = p => p.etapes.slice(0, -1).filter(e => { const x = e.points.at(-1); return x.type === 'bivouac' && x.regle?.etat !== 'possible'; }).length;
export const MOTS_REGLE = { possible: 'Tente possible, sous conditions', verifier: 'Règle à vérifier', interdit: 'Tente interdite' };
// Le sac de tente pèse : on marche un peu moins vite. La neige compte à part.
export const vitesse = c => c.rythme * (c.saison === 'hiver' ? .65 : 1) * (c.mode === 'tente' ? .9 : 1);
