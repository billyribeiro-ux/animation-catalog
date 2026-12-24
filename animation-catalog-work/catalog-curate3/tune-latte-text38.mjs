// Wave 15 tune: the latte's pitcher rests lower in its final pose, so its rim is not cut by the
// top edge of the frame. The old text must occur exactly once.
import fs from 'node:fs';
const FILE = '/Users/billyribeiro/clones/animation-catalog/patterns/text/latte-art-pour-spell/main.js';
let text = fs.readFileSync(FILE, 'utf8');
const a = 'const TIP_REST = [0.84, 0.24]; //';
const hits = text.split(a).length - 1;
if (hits !== 1) throw new Error(`${hits} hits for: ${a}`);
text = text.replace(a, () => 'const TIP_REST = [0.84, 0.28]; //');
fs.writeFileSync(FILE, text);
console.log('latte tuned: one place');
