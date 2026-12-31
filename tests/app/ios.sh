#!/usr/bin/env bash
# Essai dans un simulateur iPhone, sur un Mac de GitHub.
set -uo pipefail
dire() { echo "$(date +%T) $*"; }
APP="$1"; ID=io.github.nicosup.altisente; OUT=captures; n=0; mkdir -p $OUT
UDID=$(xcrun simctl list devices available -j | node -e 'const d=JSON.parse(require("fs").readFileSync(0)).devices;const l=Object.entries(d).filter(([k])=>/iOS/.test(k)).sort(([a],[b])=>a.localeCompare(b,"en",{numeric:true})).flatMap(([,v])=>v).filter(x=>/^iPhone/.test(x.name));console.log(l.at(-1).udid)')
dire "démarrage $UDID"; xcrun simctl boot "$UDID"; xcrun simctl bootstatus "$UDID" -b >/dev/null
dire "installation"; xcrun simctl install "$UDID" "$APP"
xcrun simctl privacy "$UDID" grant location-always $ID
xcrun simctl location "$UDID" set "$(node tests/app/points.mjs trace | head -1)"
dire "ouverture"; xcrun simctl launch "$UDID" $ID; sleep 7; xcrun simctl io "$UDID" screenshot $OUT/iphone-1-accueil.png
sleep 14; xcrun simctl io "$UDID" screenshot $OUT/iphone-2-suivi.png
for p in $(node tests/app/points.mjs trace); do xcrun simctl location "$UDID" set "$p"; sleep 2; done
xcrun simctl io "$UDID" screenshot $OUT/iphone-3-trace.png
# Autre app au premier plan : le suivi doit continuer et prévenir.
dire "autre app au premier plan"; xcrun simctl launch "$UDID" com.apple.Preferences; sleep 4
# Marche simulée à 3 m/s le long de la trace : l'activité du jour doit continuer à compter.
xcrun simctl location "$UDID" start --speed=3 --interval=3 $(node tests/app/points.mjs marche); sleep 75
for p in $(node tests/app/points.mjs ecart); do xcrun simctl location "$UDID" set "$p"; sleep 2; xcrun simctl io "$UDID" screenshot $OUT/iphone-4-alerte-$n.png; n=$((n+1)); done
dire "retour dans l'app et fin de l'activité"; xcrun simctl launch "$UDID" $ID; sleep 14; xcrun simctl io "$UDID" screenshot $OUT/iphone-5-fin.png
dire "lecture du compte rendu"; D=$(xcrun simctl get_app_container "$UDID" $ID data); find "$D" -name essai.json -exec cp {} $OUT/iphone-essai.json \;
xcrun simctl spawn "$UDID" log show --last 3m --style compact --predicate 'process == "App"' 2>/dev/null | grep -iE "error|capacitor|console" | tail -60 > $OUT/iphone-journal.txt
