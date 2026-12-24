// Wave 14: the kicker broke VEG-TAN across its lines and the caption tab ran over the hide's corner.
import fs from 'node:fs';
const FILE = '/Users/billyribeiro/clones/animation-catalog/patterns/image/leather-tool-stamp-relief/index.html';
let text = fs.readFileSync(FILE, 'utf8');
const swap = (a, b) => {
  const hits = text.split(a).length - 1;
  if (hits !== 1) throw new Error(`${hits} hits for: ${a.slice(0, 60)}`);
  text = text.replace(a, () => b);
};
swap(
  '<p class="kicker">Saddlery bench — plate 12 · cased veg-tan</p>',
  '<p class="kicker">Saddlery bench — plate 12 · cased <span style="white-space: nowrap">veg-tan</span></p>'
);
swap('Swivel cut · mat stamp · saddle sheen — one hide, one picture', 'Swivel cut · mat stamp · saddle sheen');
fs.writeFileSync(FILE, text);
console.log('leather copy tuned: two swaps');
