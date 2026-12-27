#!/usr/bin/env bash
# Prépare le serveur des comptes et des groupes dans un projet Firebase déjà créé : base en Europe, règles d'accès, connexion par e-mail, application Web.
# Usage : scripts/serveur.sh <identifiant du projet> [région]. À relancer sans risque : ce qui existe déjà n'est pas touché.
set -euo pipefail
projet=${1:?identifiant du projet Firebase}; region=${2:-eur3}; cd "$(dirname "$0")/.."
fb() { ${FIREBASE:-npx -y firebase-tools@16} "$@" --project "$projet" --non-interactive; }
lire() { node -e 'const r = JSON.parse(require("fs").readFileSync(0, "utf8")).result; console.log(eval(process.argv[1]) ?? "")' "$1"; }
echo "1. Base de données"
bases=$(fb firestore:databases:list --json | lire '(Array.isArray(r) ? r : r.databases || []).map(b => b.name.split("/").pop() + " " + b.locationId).join("\n")')
if grep -q '^(default) ' <<<"$bases"; then echo "   déjà là : $bases"; else fb firestore:databases:create '(default)' --location "$region" --delete-protection ENABLED; fi
echo "2. Application Web"
app=$(fb apps:list WEB --json | lire 'r[0]?.appId'); [ -n "$app" ] || app=$(fb apps:create WEB Altisente --json | lire 'r.appId')
echo "3. Règles d'accès et connexion par e-mail"
fb deploy --only firestore:rules,auth
echo "4. Réglages de l'app"
fb apps:sdkconfig WEB "$app" --json | node -e '
const c = JSON.parse(require("fs").readFileSync(0, "utf8")).result.sdkConfig, v = Object.fromEntries(["apiKey", "authDomain", "projectId", "appId"].map(k => [k, c[k]])); if (Object.values(v).some(x => !x)) throw new Error("Réglages incomplets");
const f = "src/serveur-config.js", s = require("fs").readFileSync(f, "utf8"); require("fs").writeFileSync(f, s.replace(/export const CONFIG = [\s\S]*?;\n/, `export const CONFIG = ${JSON.stringify(v)};\n`)); console.log("   src/serveur-config.js rempli pour", v.projectId);'
echo "Terminé. Reste à lancer npm run build."
