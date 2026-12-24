#!/bin/bash
# Pair rule for one assignment file, with its sheets copied to names a later run of the same
# category cannot overwrite (every run of pairrule5.mjs names its sheets pairs5-<cat>-<n>.jpg).
#   bash catalog-curate3/pairrule.sh text-31        (prints the pairs and the copied sheet paths; sheets are
#   named for wave 14 unless W=w<N> is set)
set -u
cur=/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3
tag=$1
w=${W:-w14} # the wave the sheets are named for
cat=${tag%%-[0-9]*}
cd "$cur" || exit 2
touch rule/.stamp
sleep 1
node ../tools/pairrule5.mjs "assign/$tag.txt" 0.15
rc=$?
i=0
for s in $(find rule -name "pairs5-$cat-*.jpg" -newer rule/.stamp | sort); do
  i=$((i + 1))
  cp "$s" "rule/pairs-$w-$tag-$i.jpg"
  echo "sheet rule/pairs-$w-$tag-$i.jpg"
done
exit $rc
