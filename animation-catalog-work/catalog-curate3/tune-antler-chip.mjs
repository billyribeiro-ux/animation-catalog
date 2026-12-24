// Wave 13 tune: the chipped tine tip on the ground was a small triangle that read as a mouse
// pointer; it is now a slim curved splinter lying flat.
//   node tune-antler-chip.mjs
import fs from 'node:fs';
const FILE = '/Users/billyribeiro/clones/animation-catalog/patterns/scroll/antler-growth-year-cycle/main.js';
let text = fs.readFileSync(FILE, 'utf8');
const a = [
  '    ctx.moveTo(686, 648);',
  '    ctx.lineTo(702, 654);',
  '    ctx.lineTo(691, 663);',
  '    ctx.closePath();',
  '    ctx.fill();',
  "    ctx.strokeStyle = 'rgba(158,48,52,0.6)';",
  '    ctx.lineWidth = 1.2;',
  '    ctx.beginPath();',
  '    ctx.moveTo(689, 651);',
  '    ctx.lineTo(697, 658);',
  '    ctx.stroke();',
].join('\n');
const b = [
  '    // a slim curved splinter lying flat: a triangle here read as a mouse pointer',
  '    ctx.moveTo(684, 660);',
  '    ctx.quadraticCurveTo(693, 652, 704, 653);',
  '    ctx.quadraticCurveTo(694, 657, 686, 664);',
  '    ctx.closePath();',
  '    ctx.fill();',
  "    ctx.strokeStyle = 'rgba(158,48,52,0.6)';",
  '    ctx.lineWidth = 1.2;',
  '    ctx.beginPath();',
  '    ctx.moveTo(687, 660);',
  '    ctx.lineTo(690, 662);',
  '    ctx.stroke();',
].join('\n');
const n = text.split(a).length - 1;
if (n !== 1) throw new Error(`${n} hits for the chip block`);
fs.writeFileSync(FILE, text.replace(a, () => b));
console.log('antler chip reshaped');
