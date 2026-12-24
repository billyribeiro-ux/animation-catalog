// Wave 15 tune: the glory's coloured rings are also multiplied into the fog (a light band screened
// onto a near-white fog leaves no colour), and the glory grows wider so the rings read at card size.
// Each old text must occur exactly once.
import fs from 'node:fs';

const FILE = '/Users/billyribeiro/clones/animation-catalog/patterns/canvas/brocken-spectre-glory-rings/main.js';
let text = fs.readFileSync(FILE, 'utf8');
const swap = (a, b) => {
  const hits = text.split(a).length - 1;
  if (hits !== 1) throw new Error(`${hits} hits for: ${a.slice(0, 60)}`);
  text = text.replace(a, () => b);
};

swap('const RING_R = 0.17; //', 'const RING_R = 0.22; //');
swap(
  '    blit(glory, headX, headY, rs * 2, rs * 2, ringP * 0.95 * out);\n',
  '    // Coloured rings are multiplied into the near-white fog (a light band screened onto it leaves\n' +
    '    // no colour); the same sprite screened above it keeps the white aureole.\n' +
    "    ctx.globalCompositeOperation = 'multiply';\n" +
    '    blit(glory, headX, headY, rs * 2, rs * 2, ringP * 0.95 * out);\n' +
    "    ctx.globalCompositeOperation = 'screen';\n" +
    '    blit(glory, headX, headY, rs * 2, rs * 2, ringP * 0.95 * out);\n'
);

fs.writeFileSync(FILE, text);
console.log('glory tuned: two places');
