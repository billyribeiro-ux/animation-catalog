// Wave 14: the lane door slid down into a pocket; the brief says it rolls up, so the curtain
// shortens into a coil housing at the top of the opening.
import fs from 'node:fs';
const FILE = '/Users/billyribeiro/clones/animation-catalog/patterns/scroll/garage-turntable-car-swing/main.js';
let text = fs.readFileSync(FILE, 'utf8');
const swap = (a, b) => {
  const hits = text.split(a).length - 1;
  if (hits !== 1) throw new Error(`${hits} hits for: ${a.slice(0, 60)}`);
  text = text.replace(a, () => b);
};
swap('the lane door slides clear and the', 'the lane door rolls up and the');
swap('// lane door slides clear', '// lane door rolls up');
swap(
  [
    "  ctx.fillStyle = 'rgba(40, 34, 24, 0.4)';",
    '  ctx.fillRect(1251, 476, 64, 158);',
    '  const ly = 338 + doorF * 146;',
    "  ctx.fillStyle = '#d8d2c2';",
    '  ctx.fillRect(1249, ly, 37, 128);',
    "  ctx.strokeStyle = 'rgba(122, 113, 92, 0.9)';",
    '  ctx.lineWidth = 2;',
    '  for (let i = 1; i <= 5; i++) line(1249, ly + i * 21, 1286, ly + i * 21);',
    '',
  ].join('\n'),
  [
    "  ctx.fillStyle = 'rgba(40, 34, 24, 0.4)';",
    '  ctx.fillRect(1251, 314, 64, 20); // the coil housing the curtain rolls into',
    '  // the curtain rolls up into its housing: the panel shortens from the bottom as the door opens',
    '  const lh = Math.max(9, 128 * (1 - doorF));',
    "  ctx.fillStyle = '#d8d2c2';",
    '  ctx.fillRect(1249, 338, 37, lh);',
    "  ctx.strokeStyle = 'rgba(122, 113, 92, 0.9)';",
    '  ctx.lineWidth = 2;',
    '  for (let i = 1; i <= 5; i++) {',
    '    const sy = 338 + (lh * i) / 6;',
    '    if (sy < 338 + lh - 3) line(1249, sy, 1286, sy);',
    '  }',
    '',
  ].join('\n')
);
fs.writeFileSync(FILE, text);
console.log('garage door tuned: three swaps');
