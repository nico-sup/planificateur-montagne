#!/usr/bin/env bash
# Met les captures, en petit, et la fin des journaux dans le journal de fabrication. Usage : montrer.sh iphone|android
set -uo pipefail
for f in captures/$1-*.png; do
  [ -s "$f" ] || continue
  j="${f%.png}.jpg"
  if command -v sips >/dev/null; then sips -s format jpeg -s formatOptions 50 --resampleWidth 420 "$f" --out "$j" >/dev/null; else convert "$f" -resize 420 -quality 50 "$j"; fi
  base64 < "$j" | tr -d '\n' | fold -w 3000 | sed "s#^#IMAGE $(basename "$j") #"; echo
done
for f in captures/$1-*.txt; do echo "=== $f"; tail -30 "$f" | cut -c1-300; done
