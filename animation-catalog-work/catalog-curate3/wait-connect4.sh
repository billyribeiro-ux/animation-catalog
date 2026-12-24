cd /Users/billyribeiro/clones/animation-catalog
n=0
until [ "$(node tools/sheet.mjs --status pointer.connect-four-drop | grep -E 'fresh$' | grep -c -v 'T16:41:10')" = 1 ] || [ $n -ge 80 ]; do sleep 15; n=$((n + 1)); done
node tools/sheet.mjs --status pointer.connect-four-drop | cut -c1-235
