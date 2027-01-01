// Les mots interdits dans les commentaires : gros mots, insultes, haine, menaces, en français et en anglais. Calcul pur.
// La même liste vit dans firestore.rules : après un changement, `node scripts/gros-mots-regles.mjs`. Un essai vérifie que les deux sont pareilles.
// Écriture : lettres simples, sans accent. « x? » : lettre facultative. « (a|b) » : au choix. Une espace : ce qui sépare deux mots.
// Laissés exprès, seuls : « PD » (cotation d'alpinisme), « pique-nique », « cul-de-sac », « pisse » (cascades), « chienne », « con » (« avec » en italien), « retard », « negro » (sommets et lacs d'Espagne).
const MOTS = ['put(e|ain|es|ains|asse|asses)', 'merd(e|es|ique|eux|euse)', 'emmerd(e|es|er|eur|eurs|euse)', 'sal(ope|opes|aud|auds|oper?ie|operies)', 'conn?(ard|ards|arde|asse|asses|erie|eries)', 'encul(e|es|ee|er|eur|eurs)', 'batards?', 'bordel', 'foutre', 'chier', 'couilles?', 'nichons?', 'branl(er|eur|eurs|euse|ette|ettes)',
  'enfoires?', 'petasses?', 'pou?ffiasses?', 'garces?', 'abrutie?s?', 'cretine?s?', 'debiles?', 'imbeciles?', 'mongoliens?', 'trou du cul', 'trouduc', 'zob', 'teub', 'fdp', 'ntm', 'sodomi(e|ser)'];
const HAINE = ['pedes?', 'tapettes?', 'tarlouzes?', 'gouines?', 'fiottes?', 'travelos?', 'bougnou?les?', 'bicots?', 'youpins?', 'chinetoques?', 'bamboulas?', 'nigg(er|ers|a|as)', 'fagg(ot|ots)', 'tranny', 'kikes?', 'spics?', 'chinks?',
  'fuck(s|er|ers|ing|ed)?', 'motherfuck(er|ers|ing)', 'shit(s|ty|head)?', 'bullshit', 'bitch(es|y)?', 'ass?holes?', 'cunts?', 'whores?', 'sluts?', 'bastards?', 'dickheads?', 'wankers?', 'morons?', 'stfu', 'kys'];
const CIBLE = '(t es|tes|tu es|t|espece d|espece de|vous etes|quel|quelle|quels|bande d|bande de|pauvre|pauvres|sale|sales|gros|grosse|petit|petite)( un| une| vraiment| trop| tellement| qu un| qu une)?', GENS = '(con|cons|conne|connes|idiote?s?|bouffone?s?|porc|porcs|truie|chienne|mongole?|gland|minable|nul a chier|moche|laide?|stupide|looser|loser)';
const PHRASES = ['(sale|sales|gros|pauvre|espece de|bande de|t es un|tu es un) pds?', `${CIBLE} ${GENS}`, 'sales? (arabes?|juifs?|juives?|noirs|negres?|negros?|blancs|gitans?|roms|chinois|portugais|musulmans?|gays?|homos?|lesbiennes?|etrangers?|handicapes?|femelles?)', 'nique(r)? (ta|sa|tes|ton|toi|vos|votre)', '(te|se|me|les|nous|vous|va|vas|faire) niquer?', '(ta|vos|vos grandes|ferme ta|ferment leur) gueules?', 'sucer? (moi|ma|mon)', 'va te faire (voir|mettre)', 'casse toi pauvre',
  '(va|vas) (crever|mourir|te pendre|te tuer)', '(tue|suicide|pends?) toi', '(je|on) (vais|va) (te|vous|la|le) (tuer|buter|crever|frapper|defoncer|violer|egorger|tabasser)', 'je (te|vous) (hais|deteste)', 'tu (merites|devrais) (de )?(crever|mourir)', 'retourne dans ton pays', 'retourne a la cuisine', 'kill (yourself|urself|you)', 'go die', 'i hate you', 'you( are| re) (an? |so |such an? )?(stupid|ugly|idiot|pathetic|loser|fat|dumb|retarded|retard)', 'you( are| re)? (idiot|loser|moron)'];
// Les détours courants : sal0pe et put3 sont remis en lettres, puis p*te, puuute, p.u.t.e et « p u t e » sont reconnus par les motifs.
// Les majuscules accentuées y sont aussi : Firebase ne sait pas les mettre en minuscules.
export const LETTRES = [['[àâäÀÂÄ4@]', 'a'], ['[éèêëÉÈÊË3]', 'e'], ['[îïÎÏ1!]', 'i'], ['[ôöÔÖ0]', 'o'], ['[ùûüÙÛÜ]', 'u'], ['[çÇ]', 'c'], ['[5$]', 's'], ['[œŒ]', 'oe']];
const BORD = '[^a-z]', ecrire = point => m => m.replace(/[a-z]\??| /g, x => { if (x === ' ') return `${BORD}{1,3}`; const y = (/[aeiou]/.test(x[0]) ? `[${x[0]}*]+` : `${x[0]}+`) + (point ? '[._]?' : ''); return x[1] ? `(${y})?` : y; });
const ESPACES = ['pute', 'merde', 'salope', 'connard', 'encule', 'fuck', 'bitch'].map(m => [...m].join('[ -]'));
// Écrit tel quel, avec un seul « l » : « salle noire » et « neige sale, noire de boue » doivent passer.
const EXACTS = ['s+[a*]+l[e*]+s?[ ._-]{1,3}n+[o*]+[i*]+r+[e*]?s?'];
// Firebase refuse un motif de plus de 4096 signes : plusieurs motifs courts.
const paquets = l => l.reduce((r, m) => { if (!r.length || r.at(-1).length + m.length > 2400) r.push(m); else r[r.length - 1] += `|${m}`; return r; }, []);
export const MOTIFS_REGLES = paquets([...[...MOTS, ...HAINE].map(ecrire(true)), ...PHRASES.map(ecrire(false)), ...ESPACES, ...EXACTS]).map(m => `(?s)(.*${BORD})?(${m})(${BORD}.*)?`);
const LUS = MOTIFS_REGLES.map(m => new RegExp(`^(?:${m.slice(4)})$`, 's')), plat = t => LETTRES.reduce((x, [de, a]) => x.replace(new RegExp(de, 'g'), a), t.normalize('NFC').toLowerCase().replace(/[\u00ad\u200b-\u200f\u2060\ufeff]/g, ''));
export const grossier = t => { const x = plat(String(t)); return LUS.some(m => m.test(x)); };
