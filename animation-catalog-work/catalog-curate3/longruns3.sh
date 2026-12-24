#!/bin/bash
# The two whole-catalog browser runs, one after the other: every card played from the gallery
# (Play, Stop, replay, Stop; at full size for the patterns listed in card-size.json), then the
# card-size probe at phone size (a 390-wide phone shows a 358×201 strip at density 2).
#   bash /tmp/catalog-curate3/longruns3.sh     (run in the background)
set -u
cd /tmp/catalog-curate3 || exit 2
[ -f galleryplay.jsonl ] && mv galleryplay.jsonl "galleryplay-before-$(date -u +%H%M).jsonl"
echo "playing every card from the gallery started at $(date -u +%H:%M) UTC"
node galleryplay3.mjs 4174 600 5 > galleryplay-full.log 2>&1
echo "playing every card ended at $(date -u +%H:%M) UTC, exit $?"
node -e "
const rows = require('fs').readFileSync('galleryplay.jsonl', 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line));
const bad = rows.filter((row) => !row.ok);
console.log('gallery play: ' + rows.length + ' cards, ' + bad.length + ' failed, ' + rows.filter((row) => row.mode === 'full').length + ' at full size');
for (const row of bad.slice(0, 40)) console.log('  ' + row.id + ' ' + row.mode + ' ' + JSON.stringify(row.error ?? row.reason ?? row).slice(0, 200));
"
echo "card-size probe at phone size started at $(date -u +%H:%M) UTC"
# --same-origin: the probe page on the catalog's own origin, as the gallery's frame is.
node cardsmoke3.mjs 4174 358 201 2 6 "" --same-origin > cardsmoke-phone.log 2>&1
echo "card-size probe at phone size ended at $(date -u +%H:%M) UTC, exit $?"
node cardsmoke3.mjs --sum cardsmoke-358x201-dpr2-sameorigin.jsonl 2>&1 | tail -n 14
echo "long runs ended at $(date -u +%H:%M) UTC"
