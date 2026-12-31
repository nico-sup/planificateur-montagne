#!/usr/bin/env bash
# Du geste d'un ami jusqu'à Apple, tout en local : vraies règles, vrai programme d'envoi, faux serveur Apple et fausse clé. Usage : tests/notifs-emulateur.sh
set -euo pipefail
cd "$(dirname "$0")/.."; [ -d functions/node_modules ] || (cd functions && npm ci --no-audit --no-fund)
[ ! -e functions/.secret.local ] || { echo "functions/.secret.local existe déjà : je n'y touche pas"; exit 1; }
trap 'rm -f functions/.secret.local functions/.env.demo-altisente' EXIT
node -e 'const { generateKeyPairSync } = require("crypto"); const k = generateKeyPairSync("ec", { namedCurve: "P-256" }).privateKey.export({ type: "pkcs8", format: "pem" }); require("fs").writeFileSync("functions/.secret.local", `APNS_CLE=${JSON.stringify(k)}\n`)'
printf 'APNS_CLE_ID=ESSAI\nAPPLE_EQUIPE=ESSAI\n' > functions/.env.demo-altisente
APNS_HOTE=http://127.0.0.1:8099 npx -y firebase-tools@14 emulators:exec --only auth,firestore,functions --project demo-altisente "${1:-node --test tests/notifs-emulateur.mjs}"
