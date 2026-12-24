cd /Users/billyribeiro/clones/animation-catalog
n=0
until [ "$(node tools/sheet.mjs --status pointer.crab-sidestep-claws | grep -E 'fresh$' | grep -c -v 'T16:12:32')" = 1 ] || [ $n -ge 80 ]; do sleep 15; n=$((n + 1)); done
node tools/sheet.mjs --status pointer.crab-sidestep-claws | cut -c1-235
