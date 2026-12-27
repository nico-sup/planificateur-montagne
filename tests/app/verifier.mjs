// Lit le compte rendu écrit par l'application et dit clairement ce qui marche. Usage : node verifier.mjs essai.json
import fs from 'node:fs'; const v = JSON.parse(fs.readFileSync(process.argv[2])); console.log(JSON.stringify(v, null, 1));
const cache = v.etats.filter(e => e.cache), l = [['aucune erreur dans l’app', !v.erreurs.length], ['réserve hors réseau', v.reserve === true], ['police chargée', v.police], ['position trouvée sur la trace', v.etats.some(e => /Sur la trace/.test(e.etat))], ['suivi vivant app en arrière-plan', cache.length > 0], ['écart repéré en arrière-plan', cache.some(e => /de la trace/.test(e.etat))]];
for (const [n, ok] of l) console.log(ok ? 'OK    ' : 'ÉCHEC ', n); process.exit(l.every(([, ok]) => ok) ? 0 : 1);
