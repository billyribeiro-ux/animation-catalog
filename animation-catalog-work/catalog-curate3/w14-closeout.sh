#!/bin/bash
# Wave 14 close-out job: checks, then the swap (retire tool: dry, then real), then close-w14.sh.
# Stops before the swap if a row is not fresh or a folder is incomplete; stops before the close
# script if the swap fails. Nothing is committed here.
#   bash /Users/billyribeiro/clones/animation-catalog-work/catalog-curate3/w14-closeout.sh   (background)
set -u
work=/Users/billyribeiro/clones/animation-catalog-work
cur=$work/catalog-curate3
catalog=/Users/billyribeiro/clones/animation-catalog
L=$cur/w14-closeout.log
ids=$cur/w14-ids.txt
: > "$L"
cd "$catalog" || exit 2

echo "== checks $(date -u +%H:%M:%S) UTC" >> "$L"
ST=$(node tools/sheet.mjs --status $(cat "$ids"))
echo "$ST" | grep -v -E 'fresh$' | cut -c1-200 >> "$L"
fresh=$(echo "$ST" | grep -c -E 'fresh$')
echo "fresh rows: $fresh of 50; rows with a problem: $(echo "$ST" | grep -c -E 'problems: [^n]')" >> "$L"
bad=0
for id in $(cat "$ids"); do
  for f in index.html main.js pattern.json preview-0.jpg preview-1.jpg preview-2.jpg; do
    [ -f "patterns/${id%%.*}/${id#*.}/$f" ] || { echo "MISSING $id/$f" >> "$L"; bad=$((bad + 1)); }
  done
done
echo "missing files: $bad" >> "$L"
if [ "$fresh" != 50 ] || [ "$bad" != 0 ]; then
  echo "STOPPED before the swap" >> "$L"
  tail -n 12 "$L"
  exit 3
fi

cd "$work" || exit 2
echo "== dry $(date -u +%H:%M:%S) UTC" >> "$L"
node tools/retire3.mjs text=12,pointer=9,scroll=9,canvas=6,image=6,ui=3,transition=5 --dry > "$cur/w14-retire-dry-run.log" 2>&1
grep -v -E '^(text|pointer|scroll|canvas|image|ui|transition)\. ' "$cur/w14-retire-dry-run.log" >> "$L"
echo "== real $(date -u +%H:%M:%S) UTC" >> "$L"
node tools/retire3.mjs text=12,pointer=9,scroll=9,canvas=6,image=6,ui=3,transition=5 > "$cur/w14-retire-real-run.log" 2>&1
rc=$?
grep -v -E '^(text|pointer|scroll|canvas|image|ui|transition)\. ' "$cur/w14-retire-real-run.log" >> "$L"
echo "retire exit $rc at $(date -u +%H:%M:%S) UTC" >> "$L"
if [ "$rc" != 0 ]; then
  echo "STOPPED: the swap failed" >> "$L"
  tail -n 30 "$L"
  exit 4
fi

echo "== close script $(date -u +%H:%M:%S) UTC" >> "$L"
bash /tmp/catalog-curate3/close-w14.sh >> "$L" 2>&1
crc=$?
echo "== close-out ended $(date -u +%H:%M:%S) UTC, close script exit $crc" >> "$L"
grep -E '^(== |STOPPED|fresh rows|missing files|retire exit|FAIL |ok  |close-out ended)' "$L"
exit "$crc"
