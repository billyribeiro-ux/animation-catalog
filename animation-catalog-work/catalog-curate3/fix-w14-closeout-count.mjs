// Wave 14: the close-out job was written from wave 13's and still stopped unless 51 rows were fresh
// (wave 14 has fifty).
import fs from 'node:fs';
const FILE = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3/w14-closeout.sh';
let text = fs.readFileSync(FILE, 'utf8');
const a = 'if [ "$fresh" != 51 ] || [ "$bad" != 0 ]; then';
const hits = text.split(a).length - 1;
if (hits !== 1) throw new Error(`${hits} hits`);
text = text.replace(a, () => 'if [ "$fresh" != 50 ] || [ "$bad" != 0 ]; then');
fs.writeFileSync(FILE, text);
console.log('close-out count fixed: one swap');
