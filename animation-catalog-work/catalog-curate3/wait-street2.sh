cd /Users/billyribeiro/clones/animation-catalog
n=0
until [ "$(node tools/sheet.mjs --status ui.streetlight-dusk-flicker-on | grep -E 'fresh$' | grep -c -v 'T16:29:42')" = 1 ] || [ $n -ge 80 ]; do sleep 15; n=$((n + 1)); done
node tools/sheet.mjs --status ui.streetlight-dusk-flicker-on | cut -c1-235
