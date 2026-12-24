// Connect four: the stills landed on a checker a fifth of the way down and on the winning line a
// third swept. The fall takes 860 ms and the line finishes about 1.3 s after the click, so frames
// at 700 and 1400 ms give the checker half way down the lattice and the whole line glowing.
import fs from 'node:fs';
const FILE = '/Users/billyribeiro/clones/animation-catalog/patterns/pointer/connect-four-drop/pattern.json';
const raw = fs.readFileSync(FILE, 'utf8');
const n = raw.split('"stepMs": 500').length - 1;
if (n !== 1) throw new Error(`expected once, found ${n}`);
const text = raw.replace('"stepMs": 500', '"stepMs": 700');
JSON.parse(text);
fs.writeFileSync(FILE, text);
console.log('connect four retimed: frames at 700 / 1400 ms after the click');
