#!/bin/bash
# Collects the judges' answers while the main session is not looking, so that no finished answer waits
# for it. (Second version: the count of batches left is right; the first one carried a wrong sum.)
#   bash collectloop4.sh <minutes> <label> <category>...
# Stops when every built verdict batch of the categories named is collected, or when the time limit
# has passed. Strength grades and namer files of every category are collected on the way.
W=/Users/billyribeiro/clones/animation-catalog-work
cd "$W" || exit 1
limit=${1:-100}; label=${2:-loop}; shift 2
cats="$*"
LOG="$W/catalog-curate3/collectloop4-$label.log"
start=$(date -u +%s)
while :; do
  echo "== $(date -u +%FT%TZ)" >> "$LOG"
  node tools/judge4.mjs collect >> "$LOG" 2>&1
  for c in image transition canvas text gl pointer scroll ui; do node tools/verdict4.mjs collect "$c" >> "$LOG" 2>&1; done
  for c in text image transition gl pointer scroll ui; do node tools/namer4.mjs collect "$c" >> "$LOG" 2>&1; done
  left=$(node tools/verdict4.mjs left $cats)
  echo "   batches left in [$cats]: $left" >> "$LOG"
  if [ "$left" = "0" ]; then echo "every built batch of [$cats] is collected"; break; fi
  if [ $(( $(date -u +%s) - start )) -gt $((limit*60)) ]; then echo "time limit; batches left in [$cats]: $left"; break; fi
  sleep 150
done
date -u +"ended %FT%TZ"
