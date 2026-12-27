// Repères par pays. On n'affiche un numéro d'urgence que s'il est sûr, sinon on demande de le vérifier.
const UE = 'at be bg cy cz de dk ee es fi fr gr hr hu ie it lt lu lv mt nl pl pt ro se si sk'.split(' ');
const EUROPE = new Set([...UE, 'is', 'no', 'li', 'ch', 'gb', 'ad', 'mc', 'sm', 'va', 'al', 'ba', 'me', 'mk', 'rs', 'xk']);
const N = (num, nom, note = '') => ({ num, nom, note });
// `secours` : à appeler d'abord, dans l'ordre. `autres` : second choix. `mot` : ce qu'il faut demander. Chaque numéro vient d'au moins deux sources concordantes.
const LARGE = { secours: [N('112', 'Secours')], autres: [], mot: 'mountain rescue' };
const DETAIL = {
  fr: { secours: [N('112', 'Secours en montagne')], autres: [N('15', 'SAMU', 'Question médicale'), N('18', 'Pompiers'), N('17', 'Police et gendarmerie'), N('04 92 22 22 22', 'Secours en montagne, Hautes-Alpes', 'Ligne directe, si le 112 ne répond pas'), N('04 76 22 22 22', 'Secours en montagne, Isère', 'Ligne directe, si le 112 ne répond pas'), N('04 50 53 16 89', 'PGHM de Chamonix', 'Ligne directe, si le 112 ne répond pas')], sms: N('114', 'SMS au 114', 'Si tu ne peux ni parler ni entendre'), mot: 'le secours en montagne' },
  it: { secours: [N('112', 'Secours en montagne')], autres: [N('118', 'Secours médical', 'Si le 112 ne répond pas')], mot: 'soccorso alpino', app: 'L’app gratuite GeoResQ du secours alpin italien envoie ta position. Installe-la avant de partir.' },
  ch: { secours: [{ ...N('1414', 'Rega, hélicoptère', 'Partout en Suisse, sauf en Valais'), court: 'Hors du Valais' }, { ...N('144', 'Secours du Valais', 'Le numéro à faire en Valais'), court: 'En Valais' }], autres: [N('112', 'Urgences', 'Si ton opérateur ne capte pas')], mot: 'le secours en montagne' },
  at: { secours: [N('140', 'Secours en montagne')], autres: [N('112', 'Urgences', 'Si ton opérateur ne capte pas'), N('144', 'Ambulance')], mot: 'Bergrettung' },
  de: { ...LARGE, mot: 'Bergwacht' }, es: { ...LARGE, mot: 'rescate en montaña' }, ad: { ...LARGE, mot: 'rescate en montaña' }, si: { ...LARGE, mot: 'gorska reševalna služba' },
  gb: { secours: [N('999', 'Urgences', 'Demande « Police », puis « Mountain Rescue »')], autres: [N('112', 'Urgences', 'Même service')], mot: 'Police, then Mountain Rescue' },
  us: { ...LARGE, secours: [N('911', 'Secours')] }, ca: { ...LARGE, secours: [N('911', 'Secours')] }, nz: { ...LARGE, secours: [N('111', 'Secours')] }, au: { ...LARGE, secours: [N('000', 'Secours')] }, jp: { ...LARGE, secours: [N('119', 'Secours')], autres: [N('110', 'Police')] },
};
const NUMEROS = { ...Object.fromEntries([...UE, 'is', 'no', 'li', 'ge', 'tr'].map(p => [p, LARGE])), ...DETAIL };
export const PAYS_CONNUS = Object.keys(NUMEROS);
// Pays inconnu : le 112 est proposé, sans prétendre qu'il marche partout.
export const numeros = code => (NUMEROS[code] ? { ...NUMEROS[code], sur: true } : { ...LARGE, sur: false });
export const numeroSecours = code => NUMEROS[code]?.secours[0].num || null;
export const enEurope = code => (code ? EUROPE.has(code) : null);
export const urgences = code => { const l = NUMEROS[code]?.secours; return !l ? "Numéro des secours : à vérifier et à enregistrer avant de partir (112 dans l'Union européenne)." : l.length > 1 ? `Urgences : ${l.map(x => `${x.num} (${x.nom})`).join(', ')}.` : `Urgences : ${l[0].num}.`; };
