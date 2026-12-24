import fs from 'node:fs';
const FILE = '/Users/billyribeiro/clones/animation-catalog/patterns/text/shorthand-stroke-expand/pattern.json';
const t = fs.readFileSync(FILE, 'utf8');
const a = '"stepMs": 1800';
const n = t.split(a).length - 1;
if (n !== 1) throw new Error(`${n} hits for: ${a}`);
fs.writeFileSync(FILE, t.replace(a, () => '"stepMs": 2000'));
console.log('shorthand tuned: stepMs 2000, so the middle still falls just after the third word lands');
