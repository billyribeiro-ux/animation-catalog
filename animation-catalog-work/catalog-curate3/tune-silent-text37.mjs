// Wave 15 tune: the silent letters dim later and more slowly, so the still taken at 2.4 s shows
// letters in mid-fade with no tags yet, and the last still shows all four ghosted and tagged.
// Each old text must occur exactly once.
import fs from 'node:fs';
const FILE = '/Users/billyribeiro/clones/animation-catalog/patterns/text/silent-letter-ghost/main.js';
let text = fs.readFileSync(FILE, 'utf8');
const swap = (a, b) => {
  const hits = text.split(a).length - 1;
  if (hits !== 1) throw new Error(`${hits} hits for: ${a.slice(0, 60)}`);
  text = text.replace(a, () => b);
};
swap('const DIM_AT = 1.3; //', 'const DIM_AT = 1.7; //');
swap('const DIM_STEP = 0.24; //', 'const DIM_STEP = 0.28; //');
swap('const DIM = 0.7; //', 'const DIM = 0.85; //');
fs.writeFileSync(FILE, text);
console.log('silent letters tuned: three places');
