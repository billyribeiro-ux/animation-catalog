// Wave 14: the wet sheen of the varnish lift is a gloss, not a milky haze (the stamps' alpha cut by about 40%).
import fs from 'node:fs';
const FILE = '/Users/billyribeiro/clones/animation-catalog/patterns/image/solvent-clean-varnish-yellow-lift/main.js';
let text = fs.readFileSync(FILE, 'utf8');
const a = '    ctx.globalAlpha = 0.08 + 0.24 * k * k;';
const hits = text.split(a).length - 1;
if (hits !== 1) throw new Error(`${hits} hits`);
text = text.replace(a, () => '    ctx.globalAlpha = 0.05 + 0.15 * k * k; // a gloss, not a milky haze');
fs.writeFileSync(FILE, text);
console.log('varnish sheen tuned: one swap');
