#!/bin/bash
# Close-out of wave 1 of the 5,000 round, in two parts, so that the README paragraph can be
# written between them (an end-to-end check requires the README to carry the new count).
#   bash close-r1.sh cards     card checks at both card sizes, the card-size list, build strict, health
#   bash close-r1.sh checks    the three gallery checks
# Logs: close-r1-cards.log and close-r1-checks.log in this folder.
set -u
C=/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3
R=/Users/billyribeiro/clones/animation-catalog-work/catalog-5000
catalog=/Users/billyribeiro/clones/animation-catalog
part=${1:-cards}
log=$R/close-r1-$part.log
: > "$log"
st=0
step() {
  local name="$1"; shift
  printf '\n== %s %s UTC\n' "$name" "$(date -u +%H:%M:%S)" >> "$log"
  if "$@" >> "$log" 2>&1; then echo "ok   $name"; else echo "FAIL $name (see $log)"; st=1; fi
}
if [ "$part" = cards ]; then
  cd "$C" || exit 2
  step "cardsmoke desktop card" node cardsmoke3.mjs 4174 391 220 1 3 @r1-ids.txt --same-origin
  [ "$st" -eq 0 ] || exit 1
  step "cardsmoke phone card" node cardsmoke3.mjs 4174 358 201 2 3 @r1-ids.txt --same-origin
  [ "$st" -eq 0 ] || exit 1
  desktop=$(ls -t "$C"/cardsmoke-391x220-dpr1-sameorigin-ids-r1-ids*.jsonl | head -n 1)
  phone=$(ls -t "$C"/cardsmoke-358x201-dpr2-sameorigin-ids-r1-ids*.jsonl | head -n 1)
  echo "desktop rows: $(grep -c '' "$desktop"); phone rows: $(grep -c '' "$phone")"
  step "cardmerge dry" node cardmerge3.mjs --desktop "$desktop" --phone "$phone"
  step "cardmerge write" node cardmerge3.mjs --desktop "$desktop" --phone "$phone" --write
  step "build and health" bash -c "cd '$catalog' && node tools/build.mjs --strict && node tools/health.mjs"
elif [ "$part" = checks ]; then
  cd "$C" || exit 2
  step "e2e3 4174" node e2e3.mjs 4174
  step "e2e3phone 4199" node e2e3phone.mjs 4199
  step "galleryplay3 4174" node galleryplay3.mjs 4174 8 3
else
  echo "usage: bash close-r1.sh cards | checks"; exit 2
fi
printf '\n== done %s UTC status %s\n' "$(date -u +%H:%M:%S)" "$st" >> "$log"
grep -E '^(FAIL |gallery: )' "$log" | cut -c1-200
grep -E '^FAIL [a-z]+\.|full size at every size|full size on a phone-sized card|cards run|failing or ungated' "$log" | head -n 40 | cut -c1-220
echo "close-out ($part) ended at $(date -u +%H:%M:%S) UTC with status $st"
exit "$st"
