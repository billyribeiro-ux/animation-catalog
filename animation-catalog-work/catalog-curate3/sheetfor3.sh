#!/bin/bash
# Eye review of stage 3: the sheet lines (gate result, flags) and the sheet paths for the patterns
# of assignment files, saved one log an assignment next to this script (review5-<name>.log).
# Reads only; the gate is not run.
#   bash sheetfor3.sh <assignment file> [<assignment file> ...]
cd /Users/billyribeiro/clones/animation-catalog || exit 2
out=/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3
for f in "$@"; do
  [[ $f = /* ]] || f="/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3/$f"
  ids=$(grep -o '^- `[a-z0-9.-]*`' "$f" | sed 's/^- `//; s/`$//')
  name=$(basename "$f" .txt)
  node tools/sheet.mjs --big $ids > "$out/review5-$name.log" 2>&1
  echo "== $name"
  grep -E '✓|✗|…|↻' "$out/review5-$name.log" | sed 's/  \[.*//' | sed 's/^/  /'
  # The sheets themselves are copied next to the log under fixed names, as JPEG.
  mkdir -p "$out/review5"
  i=0
  while read -r sheet; do
    i=$((i+1))
    /usr/bin/sips -s format jpeg -s formatOptions 88 "$sheet" --out "$out/review5/$name-$i.jpg" >/dev/null 2>&1 && echo "  sheet $i: $out/review5/$name-$i.jpg"
  done < <(grep '^/tmp' "$out/review5-$name.log")
done
