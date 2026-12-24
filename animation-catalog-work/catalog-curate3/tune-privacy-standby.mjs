// Wave 14: with no viewer at the screen the plate was only dimmed; the copy promises near-black.
import fs from 'node:fs';
const FILE = '/Users/billyribeiro/clones/animation-catalog/patterns/image/privacy-filter-viewing-cone/main.js';
let text = fs.readFileSync(FILE, 'utf8');
const a = 'const STANDBY = 0.3; // uniform brightness with no viewer at the screen';
const hits = text.split(a).length - 1;
if (hits !== 1) throw new Error(`${hits} hits`);
text = text.replace(a, () => 'const STANDBY = 0.1; // near-black with no viewer at the screen, as the copy promises');
fs.writeFileSync(FILE, text);
console.log('privacy standby tuned: one swap');
