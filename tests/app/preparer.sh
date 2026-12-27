#!/usr/bin/env bash
# Version d'essai : ajoute essai.js aux fichiers déjà copiés dans l'application. Usage : preparer.sh <dossier public>
set -euo pipefail
npx esbuild tests/app/essai.js --bundle --format=esm --minify --outfile="$1/essai.js" --log-level=warning
node -e 'const fs=require("fs"),f=process.argv[1]+"/index.html",s=fs.readFileSync(f,"utf8");fs.writeFileSync(f,s.replace("</body>","<script type=\"module\" src=\"essai.js\"></script></body>"));if(!fs.readFileSync(f,"utf8").includes("essai.js"))process.exit(1)' "$1"
