#!/usr/bin/env bash
# Le moteur Kotlin contre le code du site : mêmes mesures, mêmes nombres, et un envoi que le site sait ouvrir. Moins d'une minute.
set -euo pipefail
cd "$(dirname "$0")/../.."; D=$(mktemp -d); export MODELES="$D/modeles.txt" ENVOI="$D/envoi.json"
node moteur/essais/modeles.mjs "$MODELES"
(cd moteur/partage && ${GRADLE:-../../android/gradlew} -q jvmTest --rerun)
node moteur/essais/ouvrir.mjs "$ENVOI"
