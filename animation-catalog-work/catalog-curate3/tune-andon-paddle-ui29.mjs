// At rest the STOP paddle stood on the cabinet's centre, over its stencil and status plate (the plate
// read "LINE RUNNI"). The paddle moves to the cabinet's right half; the stencil goes left and the
// plate drops below the paddle face, clear of the stem.
import fs from 'node:fs';
const F = '/Users/billyribeiro/clones/animation-catalog/patterns/ui/andon-station-lamp-stop/index.html';
let t = fs.readFileSync(F, 'utf8');
const swap = (a, b) => {
  const n = t.split(a).length - 1;
  if (n !== 1) throw new Error(`${n} hits for: ${JSON.stringify(a)}`);
  t = t.replace(a, () => b);
};
swap('.paddle-hit { position: absolute; left: calc(10 * var(--u));', '.paddle-hit { position: absolute; left: calc(14 * var(--u));');
swap('.stencil { position: absolute; top: calc(1 * var(--u)); left: 0; right: 0; text-align: center;', '.stencil { position: absolute; top: calc(1 * var(--u)); left: 0; right: 0; text-align: left; padding-left: calc(1.5 * var(--u));');
swap('.status-plate { position: absolute; left: calc(1.5 * var(--u)); top: calc(4.6 * var(--u));', '.status-plate { position: absolute; left: calc(1.5 * var(--u)); top: calc(7.4 * var(--u));');
fs.writeFileSync(F, t);
console.log('andon: paddle right, stencil left, plate lower');
