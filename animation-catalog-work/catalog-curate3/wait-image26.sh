cd /Users/billyribeiro/clones/animation-catalog
fresh() { node tools/sheet.mjs --status "$1" | grep -E 'fresh$' | grep -c -v "T$2"; }
n=0
until [ "$(fresh image.troxler-fixation-dissolve 15:59:00)" = 1 ] && [ "$(fresh image.snell-window-tir-breach 15:58:55)" = 1 ] || [ $n -ge 80 ]; do sleep 15; n=$((n + 1)); done
node tools/sheet.mjs --status image.troxler-fixation-dissolve image.snell-window-tir-breach | cut -c1-235
