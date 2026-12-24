cd /Users/billyribeiro/clones/animation-catalog
n=0
until [ "$(node tools/sheet.mjs --status scroll.hall-of-mirrors-multiply | grep -E 'fresh$' | grep -c -v 'T15:48:19')" = 1 ] || [ $n -ge 80 ]; do sleep 15; n=$((n + 1)); done
node tools/sheet.mjs --status scroll.hall-of-mirrors-multiply | cut -c1-235
