#!/bin/bash
# Collects the judges' answers while the main session is not looking, so that no finished answer
# waits for it.   bash collectloop3.sh [minutes=100] [label=r1]
# Stops when every built round-1 batch of image, transition, canvas and text is collected, when the
# service takes requests again (at least 45 completions in five minutes, after the first five
# minutes), or when the time limit has passed.
W=/Users/billyribeiro/clones/animation-catalog-work
cd "$W" || exit 1
limit=${1:-100}; label=${2:-r1}
LOG="$W/catalog-curate3/collectloop3-$label.log"
start=$(date -u +%s)
while :; do
  echo "== $(date -u +%FT%TZ)" >> "$LOG"
  node tools/judge4.mjs collect >> "$LOG" 2>&1
  for c in image transition canvas text gl pointer scroll ui; do node tools/verdict4.mjs collect "$c" >> "$LOG" 2>&1; done
  for c in text image transition gl pointer scroll ui; do node tools/namer4.mjs collect "$c" >> "$LOG" 2>&1; done
  out=$(for c in image transition canvas text gl pointer scroll ui; do node tools/verdict4.mjs status "$c"; done)
  left=$(echo "$out" | awk '{for(i=1;i<=NF;i++) if($i=="batches") b=$(i-1); for(i=1;i<=NF;i++) if($i=="collected") c=$(i-1); s+=c; t+=b} END {print t-s}')
  since="{\"timestamp\":\"$(date -u -v-5M +%FT%T)"
  done5=$(cat $(ls -t ~/.zcode/cli/log/zcode-*.jsonl | head -2) | awk -v s="$since" '$0>=s' | grep -c '"Model request completed"')
  echo "   left $left, completions in the last 5 min $done5" >> "$LOG"
  if [ "$left" = "0" ]; then echo "all built round-1 batches collected"; break; fi
  if [ "$done5" -ge 45 ] && [ $(( $(date -u +%s) - start )) -gt 300 ]; then echo "service taking requests again ($done5 completions in 5 min); left $left"; break; fi
  if [ $(( $(date -u +%s) - start )) -gt $((limit*60)) ]; then echo "time limit; left $left"; break; fi
  sleep 150
done
date -u +"ended %FT%TZ"
