// Wave 14: the chip said LEGS 7 beside eleven legs on the wall (three of them holding, not climbing):
// it counts only the legs in motion, so it now says so.
import fs from 'node:fs';
const FILE = '/Users/billyribeiro/clones/animation-catalog/patterns/canvas/wine-tears-marangoni-climb/index.html';
let text = fs.readFileSync(FILE, 'utf8');
const a = '<span class="chip">legs <b data-legs>0</b></span>';
const hits = text.split(a).length - 1;
if (hits !== 1) throw new Error(`${hits} hits`);
text = text.replace(a, () => '<span class="chip">rising <b data-legs>0</b></span>');
fs.writeFileSync(FILE, text);
console.log('wine tears chip tuned: one swap');
