#!/bin/zsh
# Serve the catalog. Open the printed URL, then browse or search.
#   ./serve.sh [port]      default port: 4173
cd "${0:a:h}" && exec node tools/serve.mjs "${1:-4173}"
