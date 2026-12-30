// Du français affiché vers l'anglais. L'app travaille et garde tout en français : seul ce qui s'affiche passe par ici, et seulement si l'anglais est choisi.
// Le dictionnaire (anglais.json) contient des phrases entières et des modèles : {0}, {1} sont les parties qui changent. « {1?people:person} » choisit selon que la partie 1 est remplie ou vide.
const LETTRE = /\p{L}/u, LETTRES = /\p{L}/gu;
export const normer = s => s.replace(/['`´]/g, '’').replace(/\s+/g, ' ').trim();
const MOIS = { janvier: 'January', février: 'February', mars: 'March', avril: 'April', mai: 'May', juin: 'June', juillet: 'July', août: 'August', septembre: 'September', octobre: 'October', novembre: 'November', décembre: 'December', 'janv.': 'Jan', 'févr.': 'Feb', 'avr.': 'Apr', 'juil.': 'Jul', 'sept.': 'Sep', 'oct.': 'Oct', 'nov.': 'Nov', 'déc.': 'Dec' };
const JOURS = { lundi: 'Monday', mardi: 'Tuesday', mercredi: 'Wednesday', jeudi: 'Thursday', vendredi: 'Friday', samedi: 'Saturday', dimanche: 'Sunday', 'lun.': 'Mon', 'mar.': 'Tue', 'mer.': 'Wed', 'jeu.': 'Thu', 'ven.': 'Fri', 'sam.': 'Sat', 'dim.': 'Sun' };
const ou = o => Object.keys(o).map(k => k.replace('.', '\\.')).join('|');
const DATE = new RegExp(`(?<!\\p{L})(?:(${ou(JOURS)}) )?(\\d{1,2})(?:er)? (${ou(MOIS)})(?!\\p{L})`, 'giu'), JOUR = new RegExp(`(?<!\\p{L})(${ou(JOURS)})(?= \\d|$)`, 'giu'), ANNEE = new RegExp(`(?<!\\p{L})(${ou(MOIS)})(?= \\d{4})`, 'giu');
const chiffres = s => s.replace(/(\d) à (?=\d)/g, '$1 to ').replace(/(\d{1,2}),(\d+)(?=’)/g, '$1.$2').replace(/\+(\d{1,3}) (\d{3})(?=$| m\b)/g, '+$1,$2').replace(/(?<![\d+])(?<!\d )(\d{1,3}(?: \d{3})+)(?! ?\d)/g, x => x.replaceAll(' ', ',')).replace(/(?<![\d,.])(\d{1,3}(?:,\d{3})*),(\d{1,2})(?![\d,])/g, (x, a, b) => (/,/.test(a) || !/^\d{1,3},\d{3}$/.test(x) ? `${a}.${b}` : x));
// Une durée seule (« 15 h 45 » de marche) n'est pas une heure de la journée.
const dates = s => s.replace(DATE, (x, j, n, m) => `${j ? `${JOURS[j.toLowerCase()]} ` : ''}${n} ${MOIS[m.toLowerCase()]}`).replace(ANNEE, m => MOIS[m.toLowerCase()]).replace(/((?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Oct|Nov|Dec)(?: \d{4})?) (?:à|to) (?=\d{1,2}(?::| h))/g, '$1 at ').replace(JOUR, j => JOURS[j.toLowerCase()]).replace(/(?<![\p{L}\d])J(\d{1,2})(?![\p{L}\d])/gu, 'D$1').replace(/(?<!\d)(1[3-9]|2[0-3]|0\d) ?h ?(\d\d)(?!\d)/g, (x, h, m, k, tout) => (x === tout ? x : `${h}:${m}`));
const signes = s => s.replace(/ ([:;!?])(?=\s|$|[”)])/g, '$1').replace(/« ?/g, '“').replace(/ ?»/g, '”').replace(/(\d) %/g, '$1%').replace(/([\d.,]*\d) \$/g, '\$$$1').replace(/([\d.,]*\d) (and|to) ([\d.,]*\d) €/g, '€$1 $2 €$3').replace(/(?<![€\d.,])([\d.,]*\d) €/g, '€$1').replace(/(\d\d):(\d\d)(?= of walking)/g, '$1 h $2').replace(/(\d) (?=(?:h|m|km|kg|g|min|cm|mm|L|km\/h|°C)(?![\p{L}\d]))/gu, '$1\u00a0').replace(/(\d\u00a0h) (?=\d\d(?!\d))/g, '$1\u00a0');
// Après « at », « from »… une heure, jamais une durée.
const horloge = s => s.replace(/\btowards (?=\d{1,2} h\b)/g, 'at around ').replace(/\b(at|around|until|before|after|from|to|sunset|sunrise|leave by|updated) (\d{1,2}) h(?: (\d\d))?\b/gi, (_, a, h, m) => `${a} ${h}:${m || '00'}`);
// Un reste de français autour d'un mot traduit se lit plus mal que la phrase d'origine.
const francais = s => /(?<![\p{L}’-])(les|une?|est|sont|ton|ta|tes|ces?|cette|pour|avec|dans|que|qui|ne|pas|sur|se|par|plus|son|sa|tu|il|elle|on|mes|aux|en)(?![\p{L}-])/iu.test(s);
// Un nom de lieu n'a pas à être traduit : « Refuge de la Crête », « Col du Vent ». Les autres mots français comptent.
const NOM = /(?<!\p{L})(?!(?:Par|Sans|Pas|Au|Aux|Dans|Pour|Sur|Vers|Avec|Voir|Depuis|Entre|Si|Ne|Tu|Ton|Ta|Tes|Un|Une|Départ|Arrivée|Retour|Montée|Descente|Traversée|Boucle)(?!\p{L}))\p{Lu}[\p{L}\d’'-]*(?:(?: (?:du|de la|de l’|de|des|d’|la|le|les|l’|aux?|à|en|sous|sur|entre|del|della|di|da|von|der))? ?(?:[dl]’)?\(?\p{Lu}[\p{L}\d’'-]*\)?)*/gu;
const peser = s => { let n = 0; const reste = s.replace(NOM, x => { n += / /.test(x) ? 1 : 2; return ' '; }); return n + (reste.match(LETTRES)?.length || 0); };
const tete = (s, f) => s.charAt(0)[f]() + s.slice(1);
const SEPARATEURS = ['\n', ' : ', ' ; ', '. ', ' · ', ', ', ' et ', ' ou ', ' → '], LIENS = { ' : ': ': ', ' ; ': '; ', ' et ': ' and ', ' ou ': ' or ' };

// Les parties qui changent, ou rien si le modèle ne va pas. Une seule passe, de gauche à droite : jamais de recherche qui s'emballe.
function remplir({ textes, courts }, s) {
  const fin = textes.at(-1); if (!s.startsWith(textes[0]) || !s.endsWith(fin) || s.length < textes[0].length + fin.length) return null;
  let i = textes[0].length; const l = [], bout = s.length - fin.length;
  for (let k = 1; k < textes.length; k++) { const j = k === textes.length - 1 ? bout : s.indexOf(textes[k], i); if (j < i || j > bout) return null; const x = s.slice(i, j); if (courts[k - 1] && !/^[\p{L}\d]{0,14}$/u.test(x)) return null; l.push(x); i = j + textes[k].length; }
  return l;
}

export function traducteur(mots) {
  const exact = new Map(), modeles = [], memo = new Map(); let souffle = 0;
  for (const [fr, en] of Object.entries(mots)) {
    if (!/\{\d+\}/.test(fr)) { exact.set(fr, en); continue; }
    const bouts = fr.split(/\{(\d+)\}/), poids = bouts.filter((x, i) => i % 2 === 0).join('').match(LETTRES)?.length || 0; if (poids < 2) continue;
    // Collé à une lettre, un trou n'est qu'une terminaison (jour{1}), jamais une phrase.
    const textes = bouts.filter((x, i) => i % 2 === 0), courts = textes.slice(1).map((x, i) => /\p{L}$/u.test(textes[i]) || /^\p{L}/u.test(x));
    modeles.push({ textes, courts, noms: bouts.filter((x, i) => i % 2), en, poids, repere: textes.reduce((a, b) => (b.length > a.length ? b : a)) });
  }
  modeles.sort((a, b) => b.poids - a.poids || a.noms.length - b.noms.length);
  const chercher = s => exact.get(s) ?? (exact.has(tete(s, 'toLowerCase')) ? tete(exact.get(tete(s, 'toLowerCase')), 'toUpperCase') : exact.has(tete(s, 'toUpperCase')) ? (/^(I|I’.*)\b/.test(exact.get(tete(s, 'toUpperCase'))) ? exact.get(tete(s, 'toUpperCase')) : tete(exact.get(tete(s, 'toUpperCase')), 'toLowerCase')) : undefined);
  // Rend le texte et le nombre de lettres restées sans traduction : on garde la lecture qui en laisse le moins.
  function lire(s, fond) {
    const deja = memo.get(s); if (deja && deja.fond <= fond) return deja;
    const r = { ...juger(s, fond), fond }; if (memo.size > 6000) memo.clear(); memo.set(s, r); return r;
  }
  function juger(s, fond) {
    if (!LETTRE.test(s)) return { t: chiffres(s), reste: 0 };
    const net = chercher(s); if (net !== undefined) return { t: net, reste: 0 };
    const feuille = dates(chiffres(s)), dit = feuille.replace(/\p{L}+/gu, x => (s.includes(x) ? x : '')); let mieux = { t: feuille, reste: (/^(k?m|km\/h|h|min|°C|[A-Z]{1,3}\d*)$/.test(dit.trim().replace(/^[\d.,\s]+/, '')) ? 0 : peser(dit)) };
    if (!mieux.reste || fond > 5 || --souffle < 0) return mieux;
    let vus = 0;
    for (const v of [s, tete(s, 'toLowerCase'), tete(s, 'toUpperCase')]) {
      if (v !== s && v === s.charAt(0) + s.slice(1)) continue;
      for (const m of modeles) {
        if (!v.includes(m.repere)) continue; const x = remplir(m, v); if (!x) continue;
        const trous = {}; let reste = 0; m.noms.forEach((n, i) => { const brut = x[i], q = brut.trim() ? lire(brut.trim(), fond + 1) : { t: '', reste: 0 }; trous[n] = brut.match(/^\s*/)[0] + q.t + (brut.trim() ? brut.match(/\s*$/)[0] : ''); if (!/^\p{Ll}{1,3}$/u.test(brut)) reste += q.reste; });
        if (reste < mieux.reste && (m.poids > 3 || !reste || /^(Par|par|Sans|sans) $/.test(m.textes[0])) && (m.poids > 14 || !x.some(y => /[.;] |, .*, /.test(y)))) { let t = m.en.replace(/\{(\d+)\?([^:{}]*):([^{}]*)\}/g, (_, n, a, b) => ((trous[n] || '').trim() ? a : b)).replace(/\{(\d+)\}/g, (_, n) => trous[n] ?? ''); if (v !== s) t = tete(t, /^\p{Lu}/u.test(s) ? 'toUpperCase' : 'toLowerCase'); mieux = { t: horloge(t), reste }; }
        if (!mieux.reste || ++vus > 14) break;
      }
      if (!mieux.reste) return mieux;
    }
    const essai = (t, reste) => { if (reste < mieux.reste) mieux = { t, reste }; };
    const fin = s.match(/^(.*?)( ?[.:!?…,;]+)$/su); if (fin && fin[1]) { const q = lire(fin[1], fond + 1); essai(q.t + fin[2], q.reste); }
    const debut = s.match(/^([(+≈~→←•-] ?)(.+)$/su); if (debut) { const q = lire(debut[2], fond + 1); essai(debut[1] + q.t, q.reste); }
    const par = s.match(/^(.*?)( ?)\(([^()]+)\)(.*)$/su); if (par) { const [a, b, c] = [par[1], par[3], par[4].trim()].map(x => (x.trim() ? lire(x.trim(), fond + 1) : { t: '', reste: 0 })); essai(`${a.t}${par[2]}(${b.t})${par[4].match(/^\s*/)[0]}${c.t}`, a.reste + b.reste + c.reste); }
    const cite = s.match(/^(.*?)« ?([^«»]+?) ?»(.*)$/su); if (cite) { const [a, b, c] = [cite[1], cite[2], cite[3]].map(x => (x.trim() ? lire(x.trim(), fond + 1) : { t: '', reste: 0 })); essai(`${a.t}${a.t && ' '}“${b.t}”${cite[3].match(/^\s*/)[0]}${c.t}`, a.reste + b.reste + c.reste); }
    for (const sep of SEPARATEURS) {
      if (!mieux.reste) break; const i = s.indexOf(sep); if (i < 1) continue;
      for (const k of new Set([i, s.lastIndexOf(sep)])) { const a = lire(s.slice(0, k + (sep === '. ' ? 1 : 0)).trim(), fond + 1), b = lire(s.slice(k + sep.length).trim(), fond + 1); if (b.t && !(/ [a-zà]+ /.test(sep) && ((a.reste && francais(a.t)) || (b.reste && francais(b.t))))) essai(a.t + (sep === '. ' ? ' ' : LIENS[sep] ?? sep) + b.t, a.reste + b.reste); }
    }
    return mieux;
  }
  const t = brut => {
    if (typeof brut !== 'string' || !brut.trim()) return brut; const bords = [brut.match(/^\s*/)[0], brut.match(/\s*$/)[0]], lignes = brut.trim().split(/\s*\n\s*/);
    if (lignes.length > 1) { const entier = chercher(normer(brut)); return bords[0] + (entier ?? lignes.map(x => t(x)).join('\n')) + bords[1]; }
    souffle = 400; const net = normer(brut), r = lire(net, 0), casse = r.reste > .3 * (net.match(LETTRES)?.length || 0) && r.reste > 6 && francais(r.t.replace(NOM, ' ')); return casse ? brut : bords[0] + signes(r.t) + bords[1];
  };
  t.reste = s => { souffle = 400; return lire(normer(s), 0).reste; }; t.exact = s => chercher(normer(s)); return t;
}
