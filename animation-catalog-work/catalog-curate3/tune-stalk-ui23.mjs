// Wave 15 tune: the third still caught the lever almost back at rest, so the first and the last
// still were one picture. The cancel takes longer, so the same capture lands half way back.
// Each old text must occur exactly once.
import fs from 'node:fs';

const FILE = '/Users/billyribeiro/clones/animation-catalog/patterns/ui/indicator-stalk-relay-tick/main.js';
let text = fs.readFileSync(FILE, 'utf8');
const swap = (a, b) => {
  const hits = text.split(a).length - 1;
  if (hits !== 1) throw new Error(`${hits} hits for: ${a.slice(0, 60)}`);
  text = text.replace(a, () => b);
};

swap('const CANCEL_DUR = 0.45; //', 'const CANCEL_DUR = 0.8; //');

fs.writeFileSync(FILE, text);
console.log('stalk tuned: one place');
