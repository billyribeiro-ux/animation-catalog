#!/bin/bash
# Does, without the main session, everything mechanical that lies between judges: files the answers as
# they land, and when the round one of a category is complete, settles it and builds its second round.
# The dispatch messages of what is ready to launch go into launch3-<category>-2.txt (one judge a line);
# the main session launches from that file and renames it to launched3-<category>-2.txt when done.
#   bash driver3.sh [minutes=240] [label=driver]
W=/Users/billyribeiro/clones/animation-catalog-work
C="$W/catalog-curate3"
cd "$W" || exit 1
limit=${1:-240}; label=${2:-driver}
LOG="$C/driver3-$label.log"
start=$(date -u +%s)
while :; do
  echo "== $(date -u +%FT%TZ)" >> "$LOG"
  node tools/judge4.mjs collect >> "$LOG" 2>&1
  for c in image transition canvas text gl pointer scroll ui; do node tools/verdict4.mjs collect "$c" >> "$LOG" 2>&1; done
  for c in text image transition gl pointer scroll ui; do node tools/namer4.mjs collect "$c" >> "$LOG" 2>&1; done
  for c in gl pointer scroll ui; do
    [ -f "$C/launch3-$c-2.txt" ] || [ -f "$C/launched3-$c-2.txt" ] && continue
    state=$(node tools/round1done3.mjs "$c" 2>&1)
    echo "   $c round one: $state" >> "$LOG"
    case "$state" in done*) ;; *) continue ;; esac
    ( cd "$C" && node famedges3.mjs "$c" 1 >> "$LOG" 2>&1; node agree3.mjs "$c" >> "$LOG" 2>&1; node second3.mjs "$c" --write >> "$LOG" 2>&1 )
    node tools/verdict4.mjs pairs "$c" 2 --write >> "$LOG" 2>&1
    node tools/verdict4.mjs families "$c" 2 --write >> "$LOG" 2>&1
    { node tools/verdict4.mjs messages pairs "$c" 2 --batches 3; node tools/verdict4.mjs messages families "$c" 2 --batches 3; } | grep -v "^$" > "$C/launch3-$c-2.txt"
    echo "   $c: second round built, $(wc -l < "$C/launch3-$c-2.txt" | tr -d " ") judges ready in launch3-$c-2.txt" >> "$LOG"
  done
  if [ $(( $(date -u +%s) - start )) -gt $((limit*60)) ]; then echo "time limit" >> "$LOG"; break; fi
  sleep 150
done
date -u +"ended %FT%TZ" >> "$LOG"
