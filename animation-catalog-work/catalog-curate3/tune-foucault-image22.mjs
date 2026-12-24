// Wave 15 tune: the blade's label sat in the gap under the lede's last long line, a few pixels
// from the type; it moves beside the blade's lower half, inside the cone, clear of every line.
// Each old text must occur exactly once.
import fs from 'node:fs';

const FILE = '/Users/billyribeiro/clones/animation-catalog/patterns/image/foucault-knife-edge-shadow-sweep/main.js';
let text = fs.readFileSync(FILE, 'utf8');
const swap = (a, b) => {
  const hits = text.split(a).length - 1;
  if (hits !== 1) throw new Error(`${hits} hits for: ${a.slice(0, 60)}`);
  text = text.replace(a, () => b);
};

swap(
  "  ctx.textAlign = 'center';\n  ctx.fillText('RAZOR EDGE', bx, 396);\n",
  "  ctx.textAlign = 'left';\n" +
    "  ctx.fillText('RAZOR EDGE', bx + 10, 486); // beside the blade's lower half, clear of the lede\n"
);

fs.writeFileSync(FILE, text);
console.log('foucault tuned: one place');
