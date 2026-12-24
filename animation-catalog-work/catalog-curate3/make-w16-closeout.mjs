// Wave 16's close-out scripts, derived from wave 15's by counted swaps.
import fs from 'node:fs';
const D = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3';
// after the swaps no mark of wave 15 may be left: not its name, not its file marks, not its row count
const LAST = /w15|Wave 15|\b95\b/;
function derive(src, dst, swaps) {
  let s = fs.readFileSync(`${D}/${src}`, 'utf8');
  for (const [a, b, n] of swaps) {
    const hits = s.split(a).length - 1;
    if (hits !== n) throw new Error(`${src}: "${a}" found ${hits} times, expected ${n}`);
    s = s.split(a).join(b);
  }
  if (LAST.test(s)) throw new Error(`${dst}: a mark of wave 15 is left`);
  fs.writeFileSync(`${D}/${dst}`, s);
  console.log(`${dst}: written`);
}
derive('w15-closeout.sh', 'w16-closeout.sh', [
  ['Wave 15', 'Wave 16', 1],
  ['w15', 'w16', 9],
  ['of 95', 'of 92', 1],
  ['!= 95', '!= 92', 1],
  ['text=19,pointer=16,scroll=14,canvas=15,image=15,ui=16', 'text=18,pointer=15,scroll=14,canvas=15,image=14,ui=16', 2],
]);
derive('close-w15.sh', 'close-w16.sh', [
  ['Wave 15', 'Wave 16', 1],
  ['w15', 'w16', 5],
]);
