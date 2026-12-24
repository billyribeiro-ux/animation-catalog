// The first reader failed the headline's size (about 44 px, 6% of the frame, under the 8% display bar).
// The headline grows to about 64 px and breaks into three short lines to stay in the copy column,
// which takes a little more width; the book beside it is untouched.
import fs from 'node:fs';
const F = '/Users/billyribeiro/clones/animation-catalog/patterns/text/catchword-folio-jump/index.html';
let t = fs.readFileSync(F, 'utf8');
const swap = (a, b) => {
  const n = t.split(a).length - 1;
  if (n !== 1) throw new Error(`${n} hits for: ${JSON.stringify(a)}`);
  t = t.replace(a, () => b);
};
swap('        transform: translateY(-50%);\n        max-width: 20rem;\n        z-index: 5;', '        transform: translateY(-50%);\n        max-width: 22rem;\n        z-index: 5;');
swap('font: 350 clamp(2.1rem, 3.6vw, 3.3rem) / 1.08 var(--wide);', 'font: 350 clamp(2.4rem, 5vw, 4.4rem) / 1.08 var(--wide);');
swap('<h1>The word that <em>jumps the turn</em></h1>', '<h1>The word<br />that <em>jumps<br />the turn</em></h1>');
fs.writeFileSync(F, t);
console.log('catchword: headline 64 px in three lines, copy column 22rem');
