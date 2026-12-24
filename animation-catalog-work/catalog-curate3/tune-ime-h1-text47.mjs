// The IME row after its fixer's round: the field is the hero, but the headline fell to about 30 px
// (under the 8% display bar). One line of display type at about 60 px; the composer comes up to keep
// the page's bottom band.
import fs from 'node:fs';
const F = '/Users/billyribeiro/clones/animation-catalog/patterns/text/ime-candidate-commit/index.html';
let s = fs.readFileSync(F, 'utf8');
const swap = (a, b) => {
  const n = s.split(a).length - 1;
  if (n !== 1) throw new Error(`expected once, found ${n}: ${a}`);
  s = s.replace(a, () => b);
};
swap('font: 350 clamp(1.3rem, 2.3vw, 1.85rem) / 1.05 var(--wide)', 'font: 350 clamp(2.6rem, 4.7vw, 3.8rem) / 1.05 var(--wide)');
swap('margin-top: clamp(90px, 15vh, 150px);', 'margin-top: clamp(60px, 8.6vh, 92px);');
fs.writeFileSync(F, s);
console.log('ok');
