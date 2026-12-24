import fs from 'node:fs';
const FILE = '/Users/billyribeiro/clones/animation-catalog/patterns/ui/card-terminal-contactless-beep/pattern.json';
const t = fs.readFileSync(FILE, 'utf8');
const a = '"stepMs": 800';
const n = t.split(a).length - 1;
if (n !== 1) throw new Error(`${n} hits for: ${a}`);
fs.writeFileSync(FILE, t.replace(a, () => '"stepMs": 1000'));
console.log('terminal tuned: stepMs 1000, so the last still catches the receipt two thirds fed');
