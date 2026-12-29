// Les images d'un séjour avant de le choisir : ses refuges, ses lacs, ses cols, ses sommets.
// Wikidata relie un lieu à son image en une seule demande pour tout le secteur ; Wikimedia Commons donne l'auteur et la licence. Tout est libre, sans clé.
import { banal, photosAutour, photosNommees } from './spots.js';
import { distance } from './geo.js';
import { reponse } from './reserve.js';
const simple = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const VIDES = new Set('refuge refuges rifugio rifugi hutte huette cabane cabanes capanna chalet gite bivouac bivacco abri refugio refugi koca dom hytte chata schronisko col colle passo pas pass passage collet joch lac lacs lago laghi lake see pointe punta pic piz mont monte mount tete aiguille cime cima cascade cascata point vue de du des d l la le les di del della dei delle do da a au aux the der die das den am im zum zur sur sous et e y san saint sainte grand grande petit petite haut haute bas'.split(' '));
// Les mots qui désignent vraiment le lieu : « Refuge du Col de la Croix du Bonhomme » se reconnaît à « croix » et « bonhomme ».
export const motsDe = nom => simple(nom).split(' ').filter(m => m.length > 2 && !VIDES.has(m));
const contient = (texte, nom) => String(nom).split(/ ?\/ ?| - /).some(n => { const l = motsDe(n), t = ` ${simple(texte)} `; return l.length > 0 && l.every(m => t.includes(` ${m} `)); });
const HUTTE = /\b(refuges?|rifugi[oa]?|\w*hutte|\w*huette|huts?|cabanes?|capanna|bivouac|bivacco|refugi[os]?|koca|chata|schronisko|hytte|\w*hytta|chalets?|gites?|auberge|lodge)\b/;
// Ce qui se trouve sur place sans rien montrer de l'endroit : panneaux, fleurs, insectes, cartes, portraits.
const HORS_SUJET = /\b(panneaux?|signs?|signpost|wegweiser|cartelli?|milestones?|bornes?|plaques?|maps?|carte|karte|logo|diagram|insects?|insecta|butterfl\w+|papillons?|lepidoptera|flowers?|fleurs?|flora of|plantae|fung\w+|mushrooms?|orchid\w*|birds of|oiseaux|spiders?|interiors? of|interieur|portraits?|people|helicopt\w+|cars|automobiles|toilet\w*|graves|memorials?|tombes?|coats of arms|drawings?|paintings?|engravings?|postcards?|cartes postales|black and white)\b/;
// Sans auteur connu, une photo sous licence ne peut pas être créditée : elle est écartée.
const montrable = f => { const forme = f.large / f.haut; return forme >= .6 && forme <= 3 && !/^GFDL|voir la page|fair use/i.test(f.licence) && (f.auteur !== 'Auteur sur la page' || /^(cc0|public domain|pd)/i.test(f.licence)); };
export function noter(f, lieu) {
  const titre = simple(f.nom), autour = simple(`${f.nom} ${f.sujets}`), forme = f.large / f.haut; if (HORS_SUJET.test(autour) || !montrable(f)) return null;
  const ecart = Math.round(distance(f.coord, lieu.coord)), refuge = lieu.genre === 'refuge', auTitre = contient(f.nom, lieu.nom), nomme = auTitre || contient(f.sujets, lieu.nom);
  // Un refuge n'est montré sous son nom que si la photo le nomme, ou si elle montre un refuge à l'endroit même.
  const sur = refuge ? nomme && HUTTE.test(autour) || HUTTE.test(titre) && ecart < 150 : nomme; if (!sur && ecart > (refuge ? 400 : 600)) return null;
  return { ...f, ecart, sur, points: (sur ? 60 : 0) + (auTitre ? 25 : 0) + (f.prime ? 20 : 0) + (forme >= 1.2 && forme <= 1.9 ? 10 : 0) - ecart / 40 };
}
const RAYON = { refuge: 700, col: 900, lac: 1200, sommet: 1500, cascade: 500, 'point de vue': 600 };
// Les lieux qui donnent envie, un genre après l'autre, pour ne pas montrer quatre refuges d'affilée.
export function lieuxApercu(p, max = 14) {
  const n = p.etapes.length, nuits = p.etapes.slice(0, -1).map((e, i) => ({ ...e.points.at(-1), genre: 'refuge', quand: `Nuit ${i + 1}` })).filter(x => ['refuge', 'cabane', 'gite'].includes(x.type));
  const spots = (p.spots || []).filter(s => RAYON[s.type] && !/\(/.test(s.nom) && !banal(s)), de = t => spots.filter(s => s.type === t).map(s => ({ ...s, genre: t, quand: n > 1 ? `Jour ${s.jour}` : '' })), cols = [...(p.cols || [])].sort((a, b) => b.alt - a.alt).map(c => ({ ...c, genre: 'col', quand: n > 1 ? `Jour ${c.jour}` : '' }));
  const files = [de('lac'), nuits, [...de('cascade'), ...de('sommet'), ...de('point de vue')], cols], out = [];
  for (let k = 0; out.length < max && files.some(f => f[k]); k++) for (const f of files) if (f[k] && f[k].coord && f[k].nom && out.length < max && !out.some(x => x.nom === f[k].nom)) out.push(f[k]);
  return out;
}
// ---- Wikidata : tous les lieux illustrés d'un secteur, en une demande gardée pour les écrans suivants ----
const SORTES = { refuge: /refuge|hütte|cabane|bivouac|auberge|chalet|gîte|hut|rifugio/i, lac: /\blacs?\b|étang/i, col: /\bcol\b|selle|brèche/i, sommet: /montagne|sommet|antécime|crête|point culminant/i, cascade: /chute d.eau|cascade/i, 'point de vue': /point de vue|belvédère/i };
export function lireLieux(json) {
  const l = new Map(); for (const b of json.results?.bindings || []) { const c = b.c?.value.match(/^Point\((-?[\d.]+) (-?[\d.]+)\)$/), f = b.img?.value.match(/Special:FilePath\/(.+)$/)?.[1]; if (!c || !f || !/\.(jpe?g|webp)$/i.test(f)) continue; const x = l.get(b.i.value) || { nom: b.iLabel?.value || '', coord: [+c[1], +c[2]], fichier: decodeURIComponent(f).replace(/_/g, ' '), sorte: '' }; x.sorte += ` ${b.tLabel?.value || ''}`; l.set(b.i.value, x); } return [...l.values()];
}
export const cadreDe = (props, marge = .02) => { const c = props.flatMap(p => (p.etapes ? p.etapes.flatMap(e => e.coords) : [p.coord])), x = c.map(v => v[0]), y = c.map(v => v[1]), mini = l => l.reduce((a, b) => Math.min(a, b)), maxi = l => l.reduce((a, b) => Math.max(a, b)); return [mini(x) - marge, mini(y) - marge, maxi(x) + marge, maxi(y) + marge]; };
const secteurs = [], dedans = (a, b) => a[0] >= b[0] - 1e-6 && a[1] >= b[1] - 1e-6 && a[2] <= b[2] + 1e-6 && a[3] <= b[3] + 1e-6;
function lieuxIllustres(cadre) {
  const deja = secteurs.find(s => dedans(cadre, s.cadre)); if (deja) return deja.lieux;
  const [x0, y0, x1, y1] = cadre.map(v => v.toFixed(4)), u = new URL('https://query.wikidata.org/sparql'); u.search = new URLSearchParams({ format: 'json', query: `SELECT ?i ?iLabel ?img ?c ?tLabel WHERE { SERVICE wikibase:box { ?i wdt:P625 ?c. bd:serviceParam wikibase:cornerSouthWest "Point(${x0} ${y0})"^^geo:wktLiteral; wikibase:cornerNorthEast "Point(${x1} ${y1})"^^geo:wktLiteral. } ?i wdt:P18 ?img; wdt:P31 ?t. SERVICE wikibase:label { bd:serviceParam wikibase:language "fr,mul,it,de,es,en,sl,sk,pl,no". } } LIMIT 2500` });
  const s = { cadre, lieux: (async () => { const r = await reponse(u, { delai: 20000, bonne: x => !!x.results }); if (!r.ok) throw new Error('Images indisponibles'); return lireLieux(r.j); })() }; secteurs.push(s); s.lieux.catch(() => secteurs.splice(secteurs.indexOf(s), 1)); return s.lieux;
}
// Le même endroit : le même nom à côté, ou la même sorte de lieu au même point.
export function illustrer(lieu, lieux) {
  let m = null; for (const x of lieux) { const d = distance(x.coord, lieu.coord), meme = SORTES[lieu.genre]?.test(x.sorte); if (d > (RAYON[lieu.genre] || 700) * 1.3 || (lieu.genre === 'refuge' && !meme && !HUTTE.test(simple(x.nom)))) continue; const nomme = contient(x.nom, lieu.nom) || contient(lieu.nom, x.nom); if (!(nomme && (meme || d < 300)) && !(meme && d < (lieu.genre === 'lac' ? 150 : 80))) continue; const k = d - (nomme ? 1000 : 0) - (meme ? 500 : 0); if (!m || k < m.k) m = { k, x }; } return m?.x.fichier || null;
}
// Auteur et licence, cinquante images par demande. Les demandes faites au même moment partent ensemble.
const fiches = new Map(); let panier = null;
function ficheDe(fichier) {
  if (fiches.has(fichier)) return fiches.get(fichier); if (!panier) { const b = panier = { noms: [], part: null }; b.part = new Promise(r => setTimeout(r, 60)).then(async () => { panier = null; const out = new Map(); for (let i = 0; i < b.noms.length; i += 50) for (const f of await photosNommees(b.noms.slice(i, i + 50))) out.set(f.fichier, f); return out; }); }
  panier.noms.push(fichier); const x = panier.part.then(m => m.get(fichier) || null); fiches.set(fichier, x); x.catch(() => fiches.delete(fichier)); return x;
}
// ---- À défaut, les photos prises sur place : une demande par lieu, donc une à la fois et le moins possible ----
let file = Promise.resolve(); const connus = new Map();
export function photosLieu(lieu) {
  const cle = `${lieu.genre} ${lieu.nom} ${lieu.coord.slice(0, 2).map(v => v.toFixed(3))}`; if (connus.has(cle)) return connus.get(cle);
  const x = file.then(() => photosAutour(lieu.coord, RAYON[lieu.genre] || 700, 50)).then(l => l.map(f => noter(f, lieu)).filter(Boolean).sort((a, b) => b.points - a.points)); file = x.catch(() => {}); connus.set(cle, x); x.catch(() => connus.delete(cle)); return x;
}
// L'image de chaque lieu, dans l'ordre ; null quand il n'y en a pas de libre.
export async function illustrerTous(lieux, cadre) {
  const l = await lieuxIllustres(cadre); return Promise.all(lieux.map(async lieu => { const n = illustrer(lieu, l), f = n && await ficheDe(n); return f && montrable(f) ? { ...f, sur: true, lieu } : null; }));
}
// Une photo par lieu, jamais deux fois la même. Un lieu sans photo libre est simplement passé. `complement` : combien de lieux chercher en plus sur place.
export async function apercuSejour(p, ensemble = [p], { max = 8, assez = 4, complement = 4 } = {}) {
  const l = lieuxApercu(p); if (!l.length) return Object.assign([], { panne: false }); let panne = false, r = l.map(() => null); try { r = await illustrerTous(l, cadreDe(ensemble)); } catch { panne = true; }
  const pris = new Set(), garder = f => { if (!f || pris.has(f.page)) return null; pris.add(f.page); return f; }; r = r.map(garder);
  for (let i = 0, k = 0; i < l.length && k < complement && r.filter(Boolean).length < assez; i++) if (!r[i]) { k++; try { const f = (await photosLieu(l[i])).find(x => !pris.has(x.page)); r[i] = f ? garder({ ...f, lieu: l[i] }) : null; panne = false; } catch { panne = true; break; } }
  const out = r.filter(Boolean).slice(0, max); return Object.assign(out, { panne: panne && !out.length });
}
export const titreDe = f => (f.sur ? f.lieu.nom : `Près de : ${f.lieu.nom}`);
