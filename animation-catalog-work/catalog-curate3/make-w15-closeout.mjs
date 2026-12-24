// Wave 15's close-out scripts, derived from wave 14's by counted swaps.
import fs from 'node:fs';
const D = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3';
function derive(src, dst, swaps) {
  let s = fs.readFileSync(`${D}/${src}`, 'utf8');
  for (const [a, b, n] of swaps) {
    const hits = s.split(a).length - 1;
    if (hits !== n) throw new Error(`${src}: "${a}" found ${hits} times, expected ${n}`);
    s = s.split(a).join(b);
  }
  if (/w14|Wave 14/.test(s)) throw new Error(`${dst}: a wave 14 mark is left`);
  fs.writeFileSync(`${D}/${dst}`, s);
  console.log(`${dst}: written`);
}
derive('w14-closeout.sh', 'w15-closeout.sh', [
  ['Wave 14', 'Wave 15', 1],
  ['w14', 'w15', 9],
  ['of 50', 'of 95', 1],
  ['!= 50', '!= 95', 1],
  ['text=12,pointer=9,scroll=9,canvas=6,image=6,ui=3,transition=5', 'text=19,pointer=16,scroll=14,canvas=15,image=15,ui=16', 2],
]);
derive('close-w14.sh', 'close-w15.sh', [
  ['Wave 14', 'Wave 15', 1],
  ['w14', 'w15', 5],
]);
