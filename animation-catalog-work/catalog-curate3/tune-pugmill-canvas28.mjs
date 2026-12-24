// The pugmill after its first fixer's round: the last still (0.9 + 2 x 1.6 s) caught the top brick
// twenty pixels above the stack, gliding into place. The stills move to 1.0, 2.7 and 4.4 s, where
// the stack is seated (the glide ends at 4.19 s) and the fourth wire is finishing its pass. And the
// "bright faces" a completed wire leaves at a cut were pale ovals as wide as a fifth of the clay:
// slimmed to a glint along the slit.
import fs from 'node:fs';
const DIR = '/Users/billyribeiro/clones/animation-catalog/patterns/canvas/pugmill-wire-cut-bricks';
const edit = (file, pairs) => {
  let s = fs.readFileSync(`${DIR}/${file}`, 'utf8');
  for (const [a, b] of pairs) {
    const n = s.split(a).length - 1;
    if (n !== 1) throw new Error(`${file}: expected once, found ${n}: ${a}`);
    s = s.replace(a, () => b);
  }
  fs.writeFileSync(`${DIR}/${file}`, s);
};
edit('pattern.json', [
  ['"firstMs": 900', '"firstMs": 1000'],
  ['"stepMs": 1600', '"stepMs": 1700'],
]);
edit('main.js', [
  ['ctx.ellipse(fx, g.cy, g.ch * 0.11, g.ch * 0.4, 0, 0, Math.PI * 2);', 'ctx.ellipse(fx, g.cy, g.ch * 0.05, g.ch * 0.36, 0, 0, Math.PI * 2);'],
]);
console.log('ok');
