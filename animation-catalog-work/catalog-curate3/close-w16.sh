#!/bin/bash
# Wave 16 close-out after the swap: every new row of the wave is driven at card size (a 391×220
# card, then a 358×201 strip at density 2), the card-size list is written from both runs, the
# catalog is rebuilt strictly, and the gallery checks run on both ports. Stops at the first step
# that fails as a tool (a row that merely needs the viewer is a finding, not a failure). Nothing
# is committed here.
# Every relative path below is relative to the folder this script enters.
#   bash /tmp/catalog-curate3/close-w16.sh      (run in the background)
set -u
cd /tmp/catalog-curate3 || exit 2
catalog=/Users/billyribeiro/clones/animation-catalog
log=/tmp/catalog-curate3/close-w16.log
ids=w16-ids.txt
[ -f "$ids" ] || { echo "no id list at $(pwd)/$ids"; exit 2; }
: > "$log"
status=0
step() {
  local name="$1"; shift
  printf '\n== %s %s UTC\n' "$name" "$(date -u +%H:%M:%S)" >> "$log"
  if "$@" >> "$log" 2>&1; then echo "ok   $name"; else echo "FAIL $name (see $log)"; status=1; fi
}
step "cardsmoke desktop card" node cardsmoke3.mjs 4174 391 220 1 10 @"$ids" --same-origin
[ "$status" -eq 0 ] || exit 1
step "cardsmoke phone card" node cardsmoke3.mjs 4174 358 201 2 10 @"$ids" --same-origin
[ "$status" -eq 0 ] || exit 1
desktop=$(ls -t cardsmoke-391x220-dpr1-sameorigin-ids-w16-ids.jsonl | head -n 1)
phone=$(ls -t cardsmoke-358x201-dpr2-sameorigin-ids-w16-ids.jsonl | head -n 1)
echo "desktop rows: $(grep -c '' "$desktop") in $desktop; phone rows: $(grep -c '' "$phone") in $phone"
step "cardmerge dry" node cardmerge3.mjs --desktop "$desktop" --phone "$phone"
step "cardmerge write" node cardmerge3.mjs --desktop "$desktop" --phone "$phone" --write
[ "$status" -eq 0 ] || exit 1
step "build and health" bash -c "cd '$catalog' && node tools/build.mjs --strict && node tools/health.mjs"
[ "$status" -eq 0 ] || exit 1
step "e2e3 4174" node e2e3.mjs 4174
step "e2e3phone 4199" node e2e3phone.mjs 4199
step "galleryplay3 4174" node galleryplay3.mjs 4174 8 3
printf '\n== done %s UTC status %s\n' "$(date -u +%H:%M:%S)" "$status" >> "$log"
grep -E '^(== |FAIL |ok  )' "$log"
grep -E 'FAIL [a-z]+\.|full size at every size|full size on a phone-sized card|gallery: |failing or ungated' "$log" | head -n 30
echo "close-out ended at $(date -u +%H:%M:%S) UTC with status $status"
exit "$status"
