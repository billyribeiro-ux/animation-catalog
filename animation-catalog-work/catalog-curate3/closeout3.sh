#!/bin/bash
# End-to-end close-out of the gallery once the card-size run has tried every pattern: writes the
# complete card-size.json, rebuilds, and runs every gallery check on both ports. Stops at the
# first failing step. Nothing is committed here.
#   bash /tmp/catalog-curate3/closeout3.sh      (run in the background: it waits for the run)
set -u
cd /tmp/catalog-curate3 || exit 2
catalog=/Users/billyribeiro/clones/animation-catalog
log=/tmp/catalog-curate3/closeout3.log
: > "$log"
status=0
step() {
  local name="$1"; shift
  printf '\n== %s (%s UTC)\n' "$name" "$(date -u +%H:%M)" >> "$log"
  if "$@" >> "$log" 2>&1; then echo "ok   $name"; else echo "FAIL $name (see $log)"; status=1; fi
}
echo "close-out is waiting for the card-size run ($(date -u +%H:%M) UTC)"
while pgrep -f 'node cardsmoke3.mjs 4174 391 220' > /dev/null; do sleep 30; done
sleep 5
echo "the card-size run ended at $(date -u +%H:%M) UTC with $(grep -c . cardsmoke-391x220-dpr1.jsonl) rows"
node cardsmoke3.mjs --sum cardsmoke-391x220-dpr1.jsonl 2>&1 | tail -n 14
step "card-size list written" node cardsize3.mjs 391x220-dpr1 --write
[ "$status" -eq 0 ] || exit 1
echo "card-size.json lists $(node -p "JSON.parse(require('fs').readFileSync('$catalog/card-size.json','utf8')).failures.length") patterns"
step "strict build" bash -c "cd $catalog && node tools/build.mjs --strict"
step "health" bash -c "cd $catalog && node tools/health.mjs"
for port in 4174 4199; do
  step "gallery checks on $port" node e2e3.mjs "$port"
  step "gallery on a phone, $port" node e2e3phone.mjs "$port"
  step "full-size viewer, $port" node viewer3.mjs "$port"
  step "every pattern in card-size.json played from the gallery, $port" node galleryplay3.mjs "$port" 600 5 listed
  step "every page fetched, $port" node sweep3.mjs "$port"
done
echo "== results"
grep -E '^(== |FAIL |ok  )' "$log" | grep -v '^== .* (..:.. UTC)$'
grep -c '^ok  ' "$log" | sed 's/^/checks passed: /'
grep -c '^FAIL ' "$log" | sed 's/^/checks failed: /'
grep -E 'verified|gallery:|all checks|FAILED|cards, .* failed|fine|failed' "$log" | grep -vE '^ok  ' | tail -n 40
echo "== working tree"
git -C "$catalog" status --short | head -n 20
echo "close-out ended at $(date -u +%H:%M) UTC with status $status"
exit "$status"
