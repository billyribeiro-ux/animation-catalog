// Wave 14: the kicker broke DUNES AT DUSK across its lines; the name of the picture now stays whole.
import fs from 'node:fs';
const FILE = '/Users/billyribeiro/clones/animation-catalog/patterns/image/marquetry-veneer-inlay-press/index.html';
let text = fs.readFileSync(FILE, 'utf8');
const a = ' · dunes at dusk</p>';
const hits = text.split(a).length - 1;
if (hits !== 1) throw new Error(`${hits} hits for the kicker`);
text = text.replace(a, () => ' · <span style="white-space: nowrap">dunes at dusk</span></p>');
fs.writeFileSync(FILE, text);
console.log('marquetry kicker tuned: one swap');
