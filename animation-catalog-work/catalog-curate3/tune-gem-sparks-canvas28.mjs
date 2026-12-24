// The gem row after its second fixer's round: the slurry sparks left the contact point up and to the
// left, which is across the stone's own face (they read as scratches on the cut planes). The fan is
// turned to leave up and to the right, over the dark lap, clear of the stone.
import fs from 'node:fs';
const F = '/Users/billyribeiro/clones/animation-catalog/patterns/canvas/gem-faceting-lap-brilliance/main.js';
let s = fs.readFileSync(F, 'utf8');
const swap = (a, b) => {
  const n = s.split(a).length - 1;
  if (n !== 1) throw new Error(`expected once, found ${n}: ${a}`);
  s = s.replace(a, () => b);
};
swap(
  'const th = -(1.72 + seed[s + burst * 7] * 1.05); // the fan leaves the contact point up and to the left',
  'const th = -(0.5 + seed[s + burst * 7] * 1.0); // the fan leaves the contact point up and to the right, over the lap and clear of the stone'
);
fs.writeFileSync(F, s);
console.log('ok');
