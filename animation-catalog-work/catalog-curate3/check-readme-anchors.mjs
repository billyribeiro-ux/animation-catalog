// Before readme-w14.mjs runs: each of its old texts must be in the README exactly once.
import fs from 'node:fs';
const t = fs.readFileSync('/Users/billyribeiro/clones/animation-catalog/README.md', 'utf8');
for (const a of [
  'By 02:43 UTC on 2026-12-19, 529 had been swapped in over thirteen\nwaves.',
  "named: eleven by a tune and one by a fixer. The notes the authors read before writing grew by\ntwelve from this wave's reads.\n",
  'which is fixed, and it now plays in its card\n',
]) console.log(`${t.split(a).length - 1} hits: ${JSON.stringify(a.slice(0, 52))}`);
