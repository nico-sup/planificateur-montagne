// Comprendre la description libre, sans IA : lieux cités, altitude à atteindre, départ, refus. Puis les situer sur le réseau de sentiers.
import { distance, distanceLigne } from './geo.js';
import { anglais } from './langue.js';
import { FACILE_MAX, cote, direCote, ferrataPermise, cables, ferrata, SAC } from './reseau.js';

export const simple = t => String(t || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[’`´]/g, "'").replace(/œ/g, 'oe');
const mots = t => simple(t).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const liste = s => new Set(s.split(' '));
const VIDES = liste("je j on nous tu il elle ils veux veut voudrais voudrait aimerais aimerait aimerions voulons envie souhaite souhaiterais faut faudrait passer passe passant passage passages par en via voir aller va jusqu jusque a au aux le la les l du de des d un une ce cet cette ces son sa ses mon ma mes notre nos dormir dors dormant nuit nuits nuitee arrivee arriver arrive traverser traversant monter montant descendre descendant vers sur faire decouvrir visiter absolument si possible surtout meme et ou atteindre altitude plus moins environ minimum mini maximum maxi max min dessus dessous avec puis ensuite the of to der die das den del della dello dei delle di il lo gli i y pour dans par chez etape etapes etre avoir que qui bien tres aussi tout toute tous toutes comme entre autour cote pres proche direction secteur coin au-dessus");
const TYPES = { lac: 'lac', lacs: 'lac', lago: 'lac', laghi: 'lac', cascade: 'cascade', cascades: 'cascade', col: 'col', cols: 'col', colle: 'col', pas: 'col', sommet: 'sommet', sommets: 'sommet', pic: 'sommet', pics: 'sommet', refuge: 'refuge', refuges: 'refuge', rifugio: 'refuge', cabane: 'refuge', cabanes: 'refuge', vue: 'point de vue', vues: 'point de vue', panorama: 'point de vue', panoramas: 'point de vue', belvedere: 'point de vue', belvederes: 'point de vue' };
const CALME = liste('calme tranquille seul seuls seule monde foule gens touristes sauvage sauvages isole isoles desert perdu frequente frequentes frequentation affluence');
const VAGUES = liste("petit petits petite petites grand grands grande grandes beau beaux belle belles joli jolis jolie jolies sympa sympas ambiance ambiances peu beaucoup sans pas nature paysage paysages varie varies variee variees haute hautes haut hauts montagne montagnes crete cretes glacier glaciers vallon vallons foret forets prairies alpages alpage marmottes bouquetins chamois animaux faune flore baignade baigner bivouac bivouacs boucle traversee randonnee randonnees rando sejour jours jour semaine km kms kilometres eau soleil neige photo photos coucher lever aube bonne bon bouffe repas spa wifi douche douches chien chiens enfants enfant famille amis groupe facile faciles difficile difficiles sportif sportive technique techniques cable cables echelle echelles ferrata ferratas vertigineux vertige aerien aeriens route routes village villages bergerie chalets chalet journee matin soir fin debut itineraire itineraires parcours chemin chemins sentier sentiers classique classiques unique uniques extraordinaire magique spot spots incontournable incontournables original originale voiture navette bus train gare parking autonomie rester reste rest hauteur hauteurs redescendre redescente vallee vallees truc chose choses annee annees derniere dernier prochaine janvier fevrier mars avril mai juin juillet aout septembre octobre novembre decembre ete hiver automne printemps cool super top original differents different differentes plusieurs quelques altitudes denivele metre metres m heures heure h plutot assez vraiment trop evitant eviter evite evitons confort confortable gardes garde gardien accueil abordable cher chers budget");
const NOMBRE = /(?:(moins de|sous(?: les)?|pas plus de|en dessous de|maximum|max)\s+)?(?<![\d.,])(\d{1,2})[ .]?(\d{3})(?![\d])\s*(m(?:[eè]tres?)?\b)?(\s*(?:de\s+)?(?:d\s?\+|d[ée]nivel[ée]\w*|mont[ée]e|positif|par jour))?/giu;

// « Plateau d'Emparis, Goléon, 3000 m » → { alt: 3000, lieux: ['Plateau d'Emparis', 'Goléon'] }
// « La Grave », « Le Chazelet » : l'article fait partie du nom quand il porte une majuscule.
const avecArticle = (texte, nom) => { const a = texte.match(/(?:^|[\s:])(La|Le|Les)\s+(?=\p{Lu})/u); return a && !nom.startsWith(a[1] + ' ') ? `${a[1]} ${nom}` : nom; };
const RANGS = [/^prem/i, /^(deux|sec)/i, /^trois/i, /^quatr/i, /^cinq/i, /^six/i, /^sept/i];
const NUIT = /(?:^|[\s,;.(])(?:la\s+)?(?:nuit\s*(?:n°\s*)?(\d{1,2})|(\d{1,2})\s*(?:ère|ere|er|[èe]me|nde|nd|e)\s+nuit|(premi[èe]re|deuxi[èe]me|seconde|troisi[èe]me|quatri[èe]me|cinqui[èe]me|sixi[èe]me|septi[èe]me)\s+nuit)\s*(?::|=|se fait|dans)?\s*(?:au |aux |à la |à l'|à |a la |a l'|en |sur )?\s*([^,;\n.→]+?)(?=[,;\n.→)]|\s(?:puis|et|ensuite|en passant|avec|arriv[ée]e|nuit)\b|\s*$)/giu;
// L'app en anglais : les tournures courantes sont remises en français avant d'être comprises. Les noms de lieux ne bougent pas.
const DE_ANGLAIS = [[/\b(?:start(?:ing)?|leav(?:e|ing)|depart(?:ing)?) (?:from|at|in)\b/gi, 'départ de'], [/\b(?:finish(?:ing)?|end(?:ing)?|arriv(?:e|ing)) (?:at|in|on)\b/gi, 'arrivée à'], [/\b(first|second|third|fourth|fifth) night (?:at|in|near)\b/gi, (x, n) => `nuit ${['first', 'second', 'third', 'fourth', 'fifth'].indexOf(n.toLowerCase()) + 1} à`], [/\bnight (\d{1,2}) (?:at|in|near)\b/gi, 'nuit $1 à'], [/\b(?:sleep(?:ing)?|stay(?:ing)?) (?:at|in|near)\b/gi, 'dormir à'],
  [/\b(?:avoid(?:ing)?|without|no|skip(?:ping)?)\b/gi, 'sans'], [/\b(?:below|under|less than|not above|no higher than|stay below)(?= \d)/gi, 'moins de'], [/\b(?:above|over|more than|at least|up to)(?= \d)/gi, ''], [/\b(?:go(?:ing)? (?:through|via|over)|pass(?:ing)? (?:through|by)|via|through|visit(?:ing)?|see(?:ing)?)\b/gi, 'passer par'], [/\b(?:then|and)\b/gi, 'et'], [/\b(?:quiet|few people|away from crowds|not crowded|wild|remote)\b/gi, 'sauvage'], [/\b(?:i|we)(?: would|'d|’d)? (?:want|like|love)(?: to)?\b/gi, 'je veux'], [/\b(?:some|with|the|please)\b/gi, ' '],
  [/\blakes?\b/gi, 'lacs'], [/\bwaterfalls?\b/gi, 'cascades'], [/\b(?:mountain )?passes\b/gi, 'cols'], [/\b(?:peaks|summits)\b/gi, 'sommets'], [/\bhuts\b/gi, 'refuges'], [/\b(?:viewpoints?|views?)\b/gi, 'panoramas'], [/\bglaciers?\b/gi, 'glacier'], [/\bvia ferratas?\b/gi, 'via ferrata'], [/\bcables?\b/gi, 'câbles'], [/\bladders?\b/gi, 'échelles'], [/\bdays?\b/gi, 'jours'], [/(\d),(\d{3})(?= ?m\b)/g, '$1$2']];
export const enTournures = texte => DE_ANGLAIS.reduce((t, [a, b]) => t.replace(a, b), String(texte || ''));
export function comprendre(texte) {
  if (anglais()) texte = enTournures(texte);
  const r = { alt: null, altMax: null, depart: null, arrivee: null, lieux: [], refus: [], genres: [], calme: false, ignores: [], nuits: [] };
  let t = ` ${String(texte || '').slice(0, 600).replace(/[’`´]/g, "'").replace(/[\u00a0\u202f]/g, ' ')} `;
  t = t.replace(NOMBRE, (x, max, a, b, unite, montee) => { const v = +a * 1000 + +b; if (montee) return ' '; if (v < 1000 || v > 8848 || (!unite && v >= 2020 && v <= 2040)) return x; if (max) r.altMax = r.altMax ? Math.min(r.altMax, v) : v; else r.alt = Math.max(r.alt || 0, v); return ' , '; });
  t = t.replace(/(?:^|[\s,;.])(?:au\s+)?(?:d[ée]part|partir|partant|on part|je pars)\s*(?:depuis |de la |de l'|des |de |du |d'|à la |à l'|à |a la |a l'|a |au |:)\s*([^,;\n.→]+?)(?=[,;\n.→]|\s(?:puis|et|vers|jusqu|en passant|pour|par|avec)\b|\s*$)/iu, (x, nom) => { const n = epurer(nom); if (/^\d/.test(n)) return ' , '; if (n) r.depart = avecArticle(x, n); return ' , '; });
  // « Arrivée à La Grave », « finir à Névache ». « Arriver au lac » reste un simple passage.
  t = t.replace(/(?:^|[\s,;.])(?:l')?(?:arriv[ée]e|finir|terminer|on finit|on termine)\s*(?:à la |à l'|à |a la |a l'|a |au |aux |en |sur |:)\s*([^,;\n.→]+?)(?=[,;\n.→]|\s(?:puis|et|en passant|pour|par|avec)\b|\s*$)/iu, (x, nom) => { const n = epurer(nom); if (/^\d/.test(n)) return ' , '; if (n) r.arrivee = avecArticle(x, n); return ' , '; });
  // « Nuit 1 au refuge du Goléon, puis nuit 2 au Chardonnet », « deuxième nuit à la cabane ».
  t = t.replace(NUIT, (x, a, b, mot, nom) => { const n = +(a || b) || RANGS.findIndex(q => q.test(mot || '')) + 1, q = epurer(nom.replace(/[«»"“”]/g, '')); if (!(n >= 1 && n <= 20) || !q || /^\d/.test(q) || r.nuits.some(y => y.n === n)) return x; r.nuits.push({ n, nom: q }); return ' , '; });
  // Entre guillemets : le nom exact, pris tel quel.
  t = t.replace(/(dormir\s*(?::|à|au)?\s*)?[«"“]\s*([^»"”]{3,80}?)\s*[»"”]/giu, (x, nuit, nom) => { r.lieux.push({ nom, nuit: !!nuit }); return ' , '; });
  for (const brut of t.split(/[,;\n•|+/→]|->|\.\s|\s(?:puis|et|ensuite|avec|ainsi que|en passant par)\s/iu)) {
    const refus = /^\s*(?:en\s+)?(?:[ée]vit\w*|sans|pas|hors|surtout pas|ne pas|je ne veux pas|on ne veut pas)\b/iu.test(brut), nuit = /\b(?:dormir|dors|nuits?|coucher)\b/iu.test(brut) && !/coucher de soleil/iu.test(brut), nom = epurer(refus ? brut.replace(/^\s*(?:en\s+)?(?:[ée]vit\w*|sans|surtout pas|ne pas|pas|hors|je ne veux pas|on ne veut pas)\s*/iu, '') : brut); if (!nom) continue;
    // « Col Perdu », « mont Perdu », « Désert de Platé » : des noms propres, pas une envie de calme.
    const majuscules = new Set(nom.split(/[\s'-]+/).slice(1).filter(m => /^\p{Lu}/u.test(m)).flatMap(mots)), l = mots(nom).filter(m => !VIDES.has(m)), calme = m => CALME.has(m) && !majuscules.has(m) && !(m === 'perdu' && l.length > 1), propre = m => !TYPES[m] && !VAGUES.has(m) && !calme(m) && !/^\d+$/.test(m);
    // « Refuge des Lacs », « Refuge de la Crête » : un type suivi d'un mot courant en majuscule est un nom propre.
    let propres = l.filter(propre); if (!propres.length && TYPES[l[0]] && l.length > 1) propres = l.slice(1).filter(m => majuscules.has(m));
    if (l.some(calme)) r.calme = true;
    if (!propres.length) { if (!refus) for (const m of l) if (TYPES[m] && !r.genres.includes(TYPES[m])) r.genres.push(TYPES[m]); continue; }
    if (propres.length > 3 || l.length > 6) { // phrase : on n'y garde que les noms propres
      const noms = refus ? [] : (nom.slice(1).match(/(?<=\s|')\p{Lu}[\p{L}'-]+(?:\s(?:(?:de|du|des|la|le|les|d'|l')\s?)*\p{Lu}[\p{L}'-]+)*/gu) || []); if (!noms.length) r.ignores.push(nom); for (const n of noms) if (!r.lieux.some(x => simple(x.nom) === simple(n))) r.lieux.push({ nom: n, nuit }); continue; }
    if (refus) { if (!r.refus.some(x => simple(x.nom) === simple(nom))) r.refus.push({ nom }); } else if (!r.lieux.some(x => simple(x.nom) === simple(nom))) r.lieux.push({ nom, nuit });
  }
  if (r.lieux.length > 6) r.ignores.push(...r.lieux.splice(6).map(x => x.nom));
  return r;
}
// Enlève « je veux passer par le… » devant, « si possible » derrière.
function epurer(t) {
  let l = t.trim().replace(/^[\s"«(:-]+|[\s"»).!?:-]+$/g, '').split(/\s+/).filter(Boolean); const vide = m => m === '' || mots(m).every(x => VIDES.has(x));
  while (l.length && vide(l[0])) l = l.slice(1); while (l.length && vide(l.at(-1))) l = l.slice(0, -1);
  if (l[0]) l[0] = l[0].replace(/^(?:l|d|qu)'(?=\p{L})/iu, ''); return l.join(' ');
}

function ecartMots(a, b) { if (Math.abs(a.length - b.length) > 2) return 3; let p = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = q; } return p.at(-1); }
const memeMot = (a, b) => a === b || (a.length >= 4 && b.startsWith(a) && b.length - a.length <= 2) || (a.length >= 5 && ecartMots(a, b) <= (a.length >= 8 ? 2 : 1));
// 0 : rien à voir. 3 : même nom. 2 : contient tous les mots. 1 : contient le mot propre, mais pas le type demandé (« col du Goléon » et « lac du Goléon »).
export function ressemble(cherche, nom) {
  const c = mots(cherche).filter(m => !VIDES.has(m)), n = mots(nom).filter(m => !VIDES.has(m)); if (!c.length || !n.length) return 0;
  const trouve = m => n.some(x => memeMot(m, x)), propres = c.filter(m => !TYPES[m] && !VAGUES.has(m)); if (!(propres.length ? propres : c).every(trouve)) return 0;
  return !c.every(m => trouve(m) || (TYPES[m] && n.some(x => TYPES[x] === TYPES[m]))) ? 1 : n.length === c.length ? 3 : 2;
}

// Distance au chemin à partir de laquelle on y est vraiment passé.
const PORTEE = { refuge: 150, cabane: 150, gite: 150, camping: 200, col: 150, lac: 350, cascade: 250, 'point de vue': 200, sommet: 150, village: 400, gare: 300, parking: 200, lieu: 600, plateau: 1300 };
// « Lac Noir » vise ce lac et pas la « Tête du Lac Noir » ; « Goléon » tout court vise tout ce qui porte ce nom.
export const estPrecis = nom => mots(nom).filter(m => !VIDES.has(m)).length > 1;
export const porteeDe = p => Math.min(1800, p.portee || PORTEE[p.type] || 400);

// Parmi des homonymes éloignés, garde le groupe le plus proche du départ.
export function groupe(candidats, centre, precis = false) {
  if (!candidats.length) return []; const fort = Math.max(...candidats.map(c => c.force)), l = candidats.filter(c => c.force >= (precis && fort === 3 ? 3 : Math.min(2, fort))).sort((a, b) => distance(a.coord, centre) - distance(b.coord, centre)), g = [l[0]];
  for (let n = 0; n !== g.length;) { n = g.length; for (const c of l) if (!g.includes(c) && g.some(x => distance(x.coord, c.coord) < 3500) && distance(g[0].coord, c.coord) < 9000) g.push(c); }
  return g;
}

// Relie chaque envie aux tronçons qui la satisfont. Le calcul d'itinéraire n'a plus qu'à passer par l'un d'eux, sans aller-retour.
// L'activité est une envie comme une autre : une sortie via ferrata passe par une via ferrata, une sortie d'alpinisme par du terrain alpin. Sinon, ce serait une rando avec une étiquette.
// Via ferrata : celles que la carte cote facile (2 au plus). Au niveau difficile, choisi exprès : celles cotées 3 ou 4, ou sans cotation, et c'est écrit. Alpinisme : sentiers alpins (T4, T5) et passages sur glacier.
// Niveau technique : T4 ou T5 en rando et T3 et T4, ou T5, en trail, selon la difficulté choisie. T5 en alpinisme.
// `minimum` : mètres à parcourir vraiment pour que l'envie soit tenue. Cent mètres de T4 ne font pas une sortie d'alpinisme.
const VOULU = {
  ferrata: { nom: 'Via ferrata', minimum: 150 }, alpi: { nom: 'Terrain alpin', de: 4, a: 9, glacier: true, court: 150, minimum: 1500, dit: n => `Sentier alpin T${n}`, manque: 'aucun terrain alpin' },
  alpiTechnique: { nom: 'Terrain alpin T5', de: 5, a: 5, court: 60, minimum: 600, dit: n => `Sentier alpin T${n}`, manque: 'aucun sentier T5' }, randoTechnique: { nom: 'Terrain technique', de: 4, a: 4, court: 60, minimum: 600, dit: n => `Sentier T${n}, avec les mains`, manque: 'aucun sentier T4' }, trailTechnique: { nom: 'Terrain technique', de: 3, a: 4, court: 60, minimum: 4000, dit: n => `Sentier technique T${n}`, manque: 'aucun sentier T3 ou T4' },
};
function envieActivite(zone, c, poids) {
  const vf = c.activite === 'ferrata', q = VOULU[vf || !c.technique ? c.activite : c.sac >= 5 && /^(rando|trail)$/.test(c.activite) ? 'alpiTechnique' : `${c.activite}Technique`]; if (!q) return null; const r = zone.reseau, par = new Map(), longs = new Map(); let connus = 0;
  r.aretes.forEach((a, i) => {
    const t = r.voies[a.v], n = SAC[t.sac_scale] || 0, glace = q.glacier && a.glacier > 100, oui = !vf ? (n >= q.de && n <= q.a) || glace : ferrata(t) && ferrataPermise(t, { ...c, eviterFerrata: false }) && (!c.ferrataDure || cote(t) == null || cote(t) > FACILE_MAX); if (!oui) return; connus++;
    if (poids.dir[i] === Infinity || poids.inv[i] === Infinity || (!vf && a.m < q.court)) return;
    const brut = t.name || '', nom = !vf ? (glace ? 'Passage sur glacier' : q.dit(n)) : `${!brut ? 'Via ferrata' : /ferrata|klettersteig|ferrada/i.test(brut) ? brut : `Via ferrata ${brut}`}, ${direCote(cote(t))}`; par.set(i, { d: 0, p: { nom, type: 'chemin', coord: a.point(0) } }); longs.set(nom, (longs.get(nom) || 0) + a.m);
  });
  if (vf) for (const [i, x] of par) if (longs.get(x.p.nom) < 150) par.delete(i); // un bout d'échelle n'est pas une via ferrata
  return { nom: q.nom, type: 'activite', minimum: q.minimum, points: [], nuits: [], aretes: new Set(par.keys()), par, raison: !connus ? `la carte ne connaît ${vf ? `aucune via ferrata ${c.ferrataDure ? 'de ce niveau' : 'facile'}` : q.manque} dans ce secteur` : !par.size ? 'aucun passage n’est relié à des sentiers conformes à tes critères' : null };
}
// Toutes les envies d'une recherche : la description, les points choisis, et l'activité.
export function voeuxDe(zone, c, envies, poids) { const l = envies ? placer(zone, envies, poids) : [], a = envieActivite(zone, c, poids); if (a) l.push({ ...a, bit: 1 << l.length }); return l; }
export function placer(zone, envies, poids, seuilHaut = null) {
  const r = zone.reseau;
  const ouverte = i => poids.dir[i] < Infinity && poids.inv[i] < Infinity, autour = (p, m) => { const dy = m / 110570, dx = m / (111320 * Math.cos(p.coord[1] * Math.PI / 180)), l = []; r.aretes.forEach((a, i) => { if (a.pres(p.coord, dx, dy)) { const d = distanceLigne(p.coord, a.c); if (d <= m) l.push([i, d]); } }); return l; };
  const pourquoi = l => { const v = l.map(i => ({ a: r.aretes[i], t: r.voies[r.aretes[i].v] })), sac = Math.min(...v.map(x => SAC[x.t.sac_scale] || 9)); return v.some(x => x.a.glacier > 15) ? 'le chemin passe sur un glacier' : v.some(x => ferrata(x.t)) ? 'l’accès est une via ferrata' : v.some(x => cables(x.t)) ? 'l’accès est équipé de câbles ou d’échelles' : sac < 9 ? `l’accès est coté T${sac}` : v.some(x => x.a.raide > 20) ? 'l’accès traverse des pentes raides' : 'aucun chemin conforme à tes critères n’y mène'; };
  const out = [];
  for (const e of envies.lieux) {
    // Point choisi sur la carte : c'est cet endroit, pas un homonyme. On prend le sentier le plus proche, et seulement lui.
    if (e.impose) { const p = e.points[0], l = autour(p, p.type === 'point' ? 800 : porteeDe(p)), d0 = Math.min(...l.map(x => x[1])), pres = l.filter(x => x[1] <= Math.max(60, d0 + 40)), libres = pres.filter(([i]) => ouverte(i)); out.push({ ...e, type: 'lieu', nuits: [], aretes: new Set(libres.map(x => x[0])), par: new Map(libres.map(([i, d]) => [i, { d, p }])), raison: !pres.length ? 'aucun sentier de la carte n’y passe' : !libres.length ? pourquoi(pres.map(x => x[0])) : null }); continue; }
    const situe = e.points?.length > 0, points = [...(e.points || [])]; for (const p of [...zone.lieux.filter(l => l.type !== 'parking'), ...zone.spots.filter(s => s.type !== 'eau')]) { const f = ressemble(e.nom, p.nom); if (f && (!points.length || (points.some(q => distance(q.coord, p.coord) < 4000) && f >= Math.min(2, Math.max(...points.map(q => q.force || 1))))) && !points.some(q => q.type === p.type && distance(q.coord, p.coord) < 120)) points.push({ ...p, force: f }); }
    const garde = situe ? points : groupe(points, zone.centre, estPrecis(e.nom)), tous = new Map(), nuits = [];
    for (const p of garde) { for (const [i, d] of autour(p, porteeDe(p))) if (!tous.has(i) || tous.get(i).d > d) tous.set(i, { d, p }); if (['refuge', 'cabane', 'gite', 'camping'].includes(p.type)) for (const l of zone.lieux) if (l.type === p.type && distance(l.coord, p.coord) < 120) nuits.push(l.id); for (const l of zone.tentes || []) if (l.hote === p.type && distance(l.coord, p.coord) < 120) nuits.push(l.id); }
    // Un chemin qui porte le nom demandé compte aussi (« chemin du Facteur », « GR 54 »).
    if (!tous.size) r.aretes.forEach((a, i) => { const n = r.voies[a.v].name; if (n && ressemble(e.nom, n) >= 2) tous.set(i, { d: 0, p: { nom: n, type: 'chemin', coord: a.point(0) } }); });
    const libres = [...tous.keys()].filter(ouverte), raison = !garde.length && !tous.size ? 'lieu introuvable dans ce secteur' : !tous.size ? 'aucun sentier de la carte n’y passe' : !libres.length ? pourquoi([...tous.keys()]) : null;
    out.push({ ...e, type: 'lieu', points: garde, nuits: [...new Set(nuits)], aretes: new Set(libres), par: new Map(libres.map(i => [i, tous.get(i)])), raison });
  }
  if (envies.alt) { const l = []; r.aretes.forEach((a, i) => { if (a.zmax >= envies.alt - 5) l.push(i); }); const libres = l.filter(ouverte); out.push({ nom: `${envies.alt.toLocaleString('fr-FR')} m`, type: 'altitude', alt: envies.alt, points: [], nuits: [], aretes: new Set(libres), par: new Map(libres.map(i => [i, { d: 0, z: r.aretes[i].zmax }])), raison: !l.length ? 'aucun sentier de ce secteur ne monte aussi haut' : !libres.length ? pourquoi(l) : null }); }
  out.forEach((w, k) => { w.bit = 1 << k; });
  return out;
}
