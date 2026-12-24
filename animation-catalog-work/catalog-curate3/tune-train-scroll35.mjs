// Wave 15 tune: the tilting train reaches its lean limit later in the scroll, so the middle stop
// (52%) leans about 4.7 degrees and the last stop the full 8: two plainly different pictures.
// Each old text must occur exactly once.
import fs from 'node:fs';
const FILE = '/Users/billyribeiro/clones/animation-catalog/patterns/scroll/tilting-train-curve-lean/main.js';
let text = fs.readFileSync(FILE, 'utf8');
const a = 'const TILT_FULL = 0.62; //';
const hits = text.split(a).length - 1;
if (hits !== 1) throw new Error(`${hits} hits for: ${a}`);
text = text.replace(a, () => 'const TILT_FULL = 0.8; //');
fs.writeFileSync(FILE, text);
console.log('train tuned: one place');
