// Log flume: the view starts further right, so the trough enters the frame lower and clear of the
// lede, and a log afloat lies whole on the open water, not over the pond's bank.
import fs from 'node:fs';
const F = '/Users/billyribeiro/clones/animation-catalog/patterns/canvas/log-flume-timber-run/main.js';
let s = fs.readFileSync(F, 'utf8');
function swap(a, b) {
  const n = s.split(a).length - 1;
  if (n !== 1) throw new Error(`found ${n} times: ${a}`);
  s = s.replace(a, () => b);
}
swap('const VIEW_FX = 15; // scene x held at the frame', 'const VIEW_FX = 45; // scene x held at the frame');
swap('const fx = (572 + 46 * k) * u;', 'const fx = (640 + 46 * k) * u; // on the open water, clear of the bank');
fs.writeFileSync(F, s);
console.log('flume tuned again: main.js two places');
