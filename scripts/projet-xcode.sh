#!/usr/bin/env bash
# Projet prêt à ouvrir dans Xcode, sans Node ni Terminal. À lancer après « npm run app ». Usage : scripts/projet-xcode.sh <fichier.zip>
set -euo pipefail
Z="$(pwd)/$1"; D=$(mktemp -d)/Altisente; mkdir -p "$D/node_modules/@capacitor" "$D/node_modules/@capacitor-community"
tar -cf - --exclude build --exclude DerivedData --exclude xcuserdata ios | tar -xf - -C "$D"
for p in ios filesystem local-notifications push-notifications share; do cp -R "node_modules/@capacitor/$p" "$D/node_modules/@capacitor/"; done
cp -R node_modules/@capacitor-community/background-geolocation "$D/node_modules/@capacitor-community/"
cp -RL node_modules/upfar-moteur "$D/node_modules/"; rm -rf "$D"/node_modules/upfar-moteur/{android,partage,essais} # le moteur Kotlin est déjà fabriqué : Xcode n'a rien à installer
rm -rf "$D"/node_modules/@capacitor*/*/android "$D"/node_modules/@capacitor*/*/node_modules
cat > "$D/LISEZ-MOI.txt" <<'T'
ALTISENTE SUR TON IPHONE

1. Installe Xcode depuis l'App Store du Mac, puis ouvre-le une fois.
2. Branche l'iPhone au Mac et accepte « Faire confiance ».
3. Ouvre ios > App > App.xcodeproj.
4. Clique sur « App » en haut à gauche, puis « Signing & Capabilities ». Dans « Team », ajoute ton compte Apple.
5. En haut, choisis ton iPhone, puis clique sur le bouton lecture.
6. Sur l'iPhone, si c'est demandé :
   - Réglages > Confidentialité et sécurité > Mode développeur : active-le, l'iPhone redémarre.
   - Réglages > Général > VPN et gestion de l'appareil : fais confiance à ton compte.

Avec un compte Apple gratuit, l'app marche 7 jours. Refais l'étape 5 pour la relancer : tes séjours restent.
Garde les dossiers ensemble : le projet a besoin de « node_modules ».
T
rm -f "$Z"; (cd "$(dirname "$D")" && zip -qry "$Z" Altisente); ls -la "$Z"
