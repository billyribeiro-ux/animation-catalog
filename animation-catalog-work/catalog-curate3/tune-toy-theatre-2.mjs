// Wave 14 tune, second part: at the middle capture (about 1.05 s) every layer finished its run a
// moment after it, so the rail read 0 of 7 while the sky and the hills already looked seated. The
// layers now start earlier, run a little faster and step a little closer, so two or three are
// seated and four are visibly sliding at that moment; the last one seats as the new copy arrives.
//   node tune-toy-theatre-2.mjs
import fs from 'node:fs';
const FILE = '/Users/billyribeiro/clones/animation-catalog/patterns/transition/toy-theatre-cutout-slots/main.js';
let text = fs.readFileSync(FILE, 'utf8');
const swap = (a, b) => {
  const n = text.split(a).length - 1;
  if (n !== 1) throw new Error(`${n} hits for: ${a.slice(0, 60)}`);
  text = text.replace(a, () => b);
};
swap('const SET_START = 0.5; // seconds when the first layer slides', 'const SET_START = 0.35; // seconds when the first layer slides');
swap('const SET_STEP = 0.11; // seconds between layers', 'const SET_STEP = 0.1; // seconds between layers');
swap('const SLOT_RUN = 0.55; // seconds one layer takes to cross its slot', 'const SLOT_RUN = 0.5; // seconds one layer takes to cross its slot');
fs.writeFileSync(FILE, text);
console.log('toy theatre retimed');
