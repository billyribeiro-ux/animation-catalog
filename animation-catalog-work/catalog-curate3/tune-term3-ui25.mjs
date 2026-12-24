import fs from 'node:fs';
const FILE = '/Users/billyribeiro/clones/animation-catalog/patterns/ui/card-terminal-contactless-beep/index.html';
const t = fs.readFileSync(FILE, 'utf8');
const a = `        z-index: 2;
        left: 64%;`;
const n = t.split(a).length - 1;
if (n !== 1) throw new Error(`${n} hits for the terminal-area rule`);
fs.writeFileSync(FILE, t.replace(a, () => a.replace('left: 64%;', 'left: 66%;')));
console.log('terminal tuned: the terminal at 66%');
