// The mole works in the left and centre of the captured stills (it starts at the left and rests at
// 30% of the width), and after its fixer's round the ridge and the molehill rose through the copy.
// The copy moves to the right of the sky and the status pill to the top left.
import fs from 'node:fs';
const F = '/Users/billyribeiro/clones/animation-catalog/patterns/pointer/mole-lawn-ridge/index.html';
let t = fs.readFileSync(F, 'utf8');
const swap = (a, b) => {
  const n = t.split(a).length - 1;
  if (n !== 1) throw new Error(`${n} hits for: ${JSON.stringify(a)}`);
  t = t.replace(a, () => b);
};
swap('        left: 5vw;\n        top: 3vh;\n        max-width: 36rem;', '        right: 5vw;\n        top: 3vh;\n        max-width: 36rem;');
swap('        right: 4vw;\n        top: 3vh;\n        display: flex;', '        left: 4vw;\n        top: 3vh;\n        display: flex;');
fs.writeFileSync(F, t);
console.log('mole lawn ridge: copy to the right, pill to the top left');
