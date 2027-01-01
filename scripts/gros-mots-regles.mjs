// Recopie les mots interdits de src/gros-mots.js dans firestore.rules, entre les deux repères.
import { readFileSync, writeFileSync } from 'node:fs';
import { LETTRES, MOTIFS_REGLES } from '../src/gros-mots.js';
const f = new URL('../firestore.rules', import.meta.url), s = readFileSync(f, 'utf8'), bloc = `// <gros-mots> Écrit par scripts/gros-mots-regles.mjs, ne pas changer à la main.\n    function enLettres(t) { return t.lower()${LETTRES.map(([de, a]) => `.replace('${de}', '${a}')`).join('')}; }\n    function poli(t) { return ${MOTIFS_REGLES.map(m => `!t.matches('${m}')`).join('\n      && ')}; }\n    // </gros-mots>`;
writeFileSync(f, s.replace(/\/\/ <gros-mots>[\s\S]*?\/\/ <\/gros-mots>/, () => bloc));
