// Wave 15 tune: the pair was too small to read at card size (umbrae 13 and 8.5 px on a disc of
// radius 260) and the separation chip sat over the spots' lower halves. The group is half as
// large again, the spots a little further apart so the penumbrae stay apart, the chip below them.
// Each old text must occur exactly once.
import fs from 'node:fs';

const FILE = '/Users/billyribeiro/clones/animation-catalog/patterns/canvas/sunspot-penumbra-transit/main.js';
let text = fs.readFileSync(FILE, 'utf8');
const swap = (a, b) => {
  const hits = text.split(a).length - 1;
  if (hits !== 1) throw new Error(`${hits} hits for: ${a.slice(0, 60)}`);
  text = text.replace(a, () => b);
};

swap('const SEP_DEG = 16; //', 'const SEP_DEG = 20; //');
swap('const LEAD_UMBRA = 13; //', 'const LEAD_UMBRA = 19; //');
swap('const LEAD_PEN = 30; //', 'const LEAD_PEN = 44; //');
swap('const FOL_UMBRA = 8.5; //', 'const FOL_UMBRA = 12.5; //');
swap('const FOL_PEN = 20; //', 'const FOL_PEN = 29; //');
swap("    chip(midX, chordY + 14, 'APPARENT SEP '", "    chip(midX, chordY + LEAD_PEN * sc + 20, 'APPARENT SEP '");

fs.writeFileSync(FILE, text);
console.log('sunspot tuned: six places');
