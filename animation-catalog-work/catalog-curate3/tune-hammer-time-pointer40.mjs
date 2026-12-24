// The page lets go at 3.3 s and the hammer flies for 1.05 s; the stills at 1.0, 2.6 and 4.2 s caught
// the hammer nearly landed at the 60 m flag. A step of 1.4 s puts the last still at about 3.9 s,
// the hammer aloft, and keeps the middle still inside the full-speed orbit (2.1 to 3.3 s).
import fs from 'node:fs';
const F = '/Users/billyribeiro/clones/animation-catalog/patterns/pointer/hammer-throw-release/pattern.json';
let t = fs.readFileSync(F, 'utf8');
const a = '"stepMs": 1600';
const n = t.split(a).length - 1;
if (n !== 1) throw new Error(`${n} hits for the step`);
t = t.replace(a, () => '"stepMs": 1400');
JSON.parse(t);
fs.writeFileSync(F, t);
console.log('hammer throw: stills at 1.0, 2.4 and 3.8 s');
