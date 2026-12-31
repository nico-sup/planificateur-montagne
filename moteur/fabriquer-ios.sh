#!/usr/bin/env bash
# Fabrique le moteur Kotlin pour iPhone. À relancer après chaque changement dans partage/src/commonMain. Mac à puce Apple, Java 21.
set -euo pipefail
cd "$(dirname "$0")/partage"; ../../android/gradlew assembleMoteurPartageReleaseXCFramework --console=plain
rm -rf ../ios/MoteurPartage.xcframework; cp -R build/XCFrameworks/release/MoteurPartage.xcframework ../ios/; find ../ios/MoteurPartage.xcframework -name "*.dSYM" -prune -exec rm -rf {} +
(cd src/commonMain/kotlin && cat *.kt) | shasum -a 256 | cut -d' ' -f1 > ../ios/MoteurPartage.xcframework/sources.sha256; du -sh ../ios/MoteurPartage.xcframework
