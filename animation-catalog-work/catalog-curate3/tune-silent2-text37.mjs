// Wave 15 tune, second pass: the silent letters begin to fade earlier, closer together and more
// slowly, so the still taken at 2.4 s shows all four of them half faded and the last still all
// four ghosted and tagged. Each old text must occur exactly once.
import fs from 'node:fs';
const FILE = '/Users/billyribeiro/clones/animation-catalog/patterns/text/silent-letter-ghost/main.js';
let text = fs.readFileSync(FILE, 'utf8');
const swap = (a, b) => {
  const hits = text.split(a).length - 1;
  if (hits !== 1) throw new Error(`${hits} hits for: ${a.slice(0, 60)}`);
  text = text.replace(a, () => b);
};
swap('const DIM_AT = 1.7; //', 'const DIM_AT = 1.5; //');
swap('const DIM_STEP = 0.28; //', 'const DIM_STEP = 0.15; //');
swap('const DIM = 0.85; //', 'const DIM = 1.5; //');
fs.writeFileSync(FILE, text);
console.log('silent letters tuned again: three places');
