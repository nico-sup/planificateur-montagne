#!/usr/bin/env bash
# Essai dans un téléphone Android simulé, écran vraiment éteint.
set -uo pipefail
dire() { echo "$(date +%T) $*"; }
APK="$1"; ID=io.github.nicosup.altisente; OUT=captures; mkdir -p $OUT "$HOME/.android/avd"; export ANDROID_AVD_HOME="$HOME/.android/avd"; IMG="system-images;android-35;google_apis;x86_64"
export PATH="$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH"
dire "téléchargement du téléphone simulé"; sudo chmod 666 /dev/kvm; (yes 2>/dev/null || true) | sdkmanager --install "$IMG" emulator platform-tools >/dev/null 2>&1; echo no | avdmanager create avd -n essai -k "$IMG" -d pixel_7 --force | tail -2; emulator -list-avds
(emulator -avd essai -no-window -no-audio -no-boot-anim -no-snapshot -gpu swiftshader_indirect -memory 3072 >$OUT/android-emulateur.txt 2>&1 &)
dire "démarrage"; timeout 90 adb wait-for-device || { echo "émulateur absent"; tail -20 $OUT/android-emulateur.txt; exit 1; }; timeout 240 bash -c 'until [ "$(adb shell getprop sys.boot_completed | tr -d "\r")" = 1 ]; do sleep 3; done' || { echo "émulateur jamais prêt"; tail -20 $OUT/android-emulateur.txt; exit 1; }
adb shell input keyevent 82; adb shell settings put global window_animation_scale 0; adb shell settings put global hide_error_dialogs 1; adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS >/dev/null 2>&1; adb install -g "$APK"
ici() { adb emu geo fix "${1#*,}" "${1%,*}" 1890 >/dev/null; }; P1=$(node tests/app/points.mjs trace | head -1); ici "$P1"
dire "ouverture"; adb shell am start -W -n $ID/.MainActivity; sleep 9; adb exec-out screencap -p > $OUT/android-1-accueil.png
for i in 1 2 3 4 5 6 7; do ici "$P1"; sleep 3; done; adb exec-out screencap -p > $OUT/android-2-suivi.png
for p in $(node tests/app/points.mjs trace); do ici "$p"; sleep 3; done; adb exec-out screencap -p > $OUT/android-3-trace.png
dire "écran éteint"; adb shell input keyevent 223; sleep 4; adb shell dumpsys power | grep -m1 mWakefulness=
for p in $(node tests/app/points.mjs marche); do ici "$p"; sleep 3; done
for p in $(node tests/app/points.mjs ecart) $(node tests/app/points.mjs ecart); do ici "$p"; sleep 3; done
adb shell dumpsys notification --noredact | grep -E "android.title=|android.text=" | sort -u | tee $OUT/android-notifications.txt
adb shell input keyevent 224; sleep 2; adb exec-out screencap -p > $OUT/android-4-ecran-verrouille.png
adb shell input keyevent 82; adb shell wm dismiss-keyguard; adb shell am start -n $ID/.MainActivity; sleep 14; adb exec-out screencap -p > $OUT/android-5-fin.png
adb shell run-as $ID cat files/essai.json > $OUT/android-essai.json
adb logcat -d | grep -iE "Capacitor|chromium" | tail -60 > $OUT/android-journal.txt
