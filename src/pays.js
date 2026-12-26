// Repères par pays. On n'affiche un numéro d'urgence que s'il est sûr, sinon on demande de le vérifier.
const UE = 'at be bg cy cz de dk ee es fi fr gr hr hu ie it lt lu lv mt nl pl pt ro se si sk'.split(' ');
const EUROPE = new Set([...UE, 'is', 'no', 'li', 'ch', 'gb', 'ad', 'mc', 'sm', 'va', 'al', 'ba', 'me', 'mk', 'rs', 'xk']);
const URGENCES = { ...Object.fromEntries([...UE, 'is', 'no', 'li', 'ch', 'gb', 'ad', 'ge', 'tr'].map(p => [p, '112'])), us: '911', ca: '911', nz: '111', au: '000', jp: '119' };
export const numeroSecours = code => URGENCES[code] || null;
export const enEurope = code => (code ? EUROPE.has(code) : null);
export const urgences = code => URGENCES[code] ? `Urgences : ${URGENCES[code]}.` : "Numéro des secours : à vérifier et à enregistrer avant de partir (112 dans l'Union européenne).";
