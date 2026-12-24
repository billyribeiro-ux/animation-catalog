#!/bin/bash
# One round: four gate lanes in parallel. usage: run-round.sh <outdir> <sw|gpu> <laneA.txt> <laneB.txt> <laneC.txt> <laneD.txt>
set -u
OUT="$1"; MODE="$2"; shift 2
RUNNER=/Users/billyribeiro/clones/animation-catalog-work/gate-gpu/verify-gpu.mjs
mkdir -p "$OUT"
pids=()
i=0
for lane in "$@"; do
  i=$((i+1))
  log="$OUT/lane$i.log"
  if [ "$MODE" = gpu ]; then
    (VERIFY_OUT="$OUT/lane$i" VERIFY_RENDERER=gpu node "$RUNNER" $(cat "$lane") > "$log" 2>&1) &
  else
    (VERIFY_OUT="$OUT/lane$i" node "$RUNNER" $(cat "$lane") > "$log" 2>&1) &
  fi
  pids+=($!)
done
fail=0
for p in "${pids[@]}"; do wait "$p" || fail=1; done
echo "round $OUT mode=$MODE done fail=$fail"
