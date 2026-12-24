// Archery: the middle still a tenth of a second earlier, so no arrow's tip has reached the target
// while the count says none has landed; the first and the last still keep their beats.
import fs from 'node:fs';
const F = '/Users/billyribeiro/clones/animation-catalog/patterns/text/archery-volley-strike-spell/pattern.json';
let s = fs.readFileSync(F, 'utf8');
function swap(a, b) {
  const n = s.split(a).length - 1;
  if (n !== 1) throw new Error(`found ${n} times: ${a}`);
  s = s.replace(a, () => b);
}
swap('"firstMs": 900,', '"firstMs": 700,');
swap('"stepMs": 1500,', '"stepMs": 1600,');
const j = JSON.parse(s);
if (j.firstMs !== 700 || j.stepMs !== 1600) throw new Error('values not set');
fs.writeFileSync(F, s);
console.log('archery tuned again: pattern.json two');
