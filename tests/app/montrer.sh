#!/usr/bin/env bash
# Met les captures, en petit, et la fin des journaux dans le journal de fabrication. Usage : montrer.sh iphone|android
set -uo pipefail
for f in captures/$1-*.png; do
  [ -s "$f" ] || continue
  j="${f%.png}.jpg"
  if command -v sips >/dev/null; then sips -s format jpeg -s formatOptions 50 --resampleWidth 420 "$f" --out "$j" >/dev/null; else python3 -c 'import sys;from PIL import Image;i=Image.open(sys.argv[1]).convert("RGB");i.resize((420,i.height*420//i.width)).save(sys.argv[2],quality=50)' "$f" "$j"; fi
  base64 < "$j" | tr -d '\n' | fold -w 3000 | sed "s#^#IMAGE $(basename "$j") #"; echo
done
for f in captures/$1-*.txt; do echo "=== $f"; tail -30 "$f" | cut -c1-300; done
