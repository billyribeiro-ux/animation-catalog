// Wave 15, text.vowel-tract-morph: the lede's last line was the orphan "u."; reworded so it ends on a full line.
import fs from 'node:fs';
const f = '/Users/billyribeiro/clones/animation-catalog/patterns/text/vowel-tract-morph/index.html';
let s = fs.readFileSync(f, 'utf8');
const a = 'velum move between the shapes that make open ɑ and a rounded u.';
const b = 'velum move between the shapes of an open ɑ and a rounded u.';
// the text on disk reads "the shapes that make open ɑ and rounded u."
const a0 = 'velum move between the shapes that make open ɑ and rounded u.';
const b0 = 'velum move between an open ɑ and a rounded u.';
const hits = s.split(a0).length - 1;
if (hits !== 1) throw new Error(`expected 1 hit, found ${hits}`);
fs.writeFileSync(f, s.replace(a0, b0));
console.log('vowel lede tuned:', b0);
