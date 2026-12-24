// After the copy moved to the right its lede still ended on the grass line ("molehill." among the
// blades). The lede takes the block's full width so it sets in two lines, clear of the turf.
import fs from 'node:fs';
const F = '/Users/billyribeiro/clones/animation-catalog/patterns/pointer/mole-lawn-ridge/index.html';
let t = fs.readFileSync(F, 'utf8');
const a = '.lede {\n        margin: 0.7rem 0 0;\n        max-width: 30rem;';
const n = t.split(a).length - 1;
if (n !== 1) throw new Error(`${n} hits for the lede rule`);
t = t.replace(a, () => '.lede {\n        margin: 0.7rem 0 0;\n        max-width: 36rem;');
fs.writeFileSync(F, t);
console.log('mole lawn ridge: lede set to two lines');
