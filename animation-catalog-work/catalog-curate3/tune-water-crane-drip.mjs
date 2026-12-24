// Wave 14 tune: the parked spout's drips fell along the raised spout's own line, dark on dark iron,
// so the first still showed no drip. The drops now fall just clear of the spout and its valve wheel,
// in water's colour, and the spill on the ballast sits under them.
//   node tune-water-crane-drip.mjs
import fs from 'node:fs';
const FILE = '/Users/billyribeiro/clones/animation-catalog/patterns/scroll/water-crane-tender-fill/main.js';
let text = fs.readFileSync(FILE, 'utf8');
const swap = (a, b) => {
  const n = text.split(a).length - 1;
  if (n !== 1) throw new Error(`${n} hits for: ${a.slice(0, 60)}`);
  text = text.replace(a, () => b);
};
swap([
  '      const y = 74 + ph * 540;',
  "      ctx.strokeStyle = 'rgba(46, 58, 68, 0.5)';",
  '      ctx.lineWidth = 3;',
  '      ctx.beginPath();',
  '      ctx.moveTo(860, Math.max(78, y - 34));',
  '      ctx.lineTo(860, y - 8);',
  '      ctx.stroke();',
  "      ctx.fillStyle = 'rgba(46, 58, 68, 0.95)';",
  '      ctx.beginPath();',
  '      ctx.arc(860, y, 5.5 + ph * 2, 0, Math.PI * 2);',
].join('\n'), [
  '      const y = 74 + ph * 540;',
  '      // the drops fall just clear of the raised spout and its valve wheel, in water\'s own colour,',
  '      // so they read against the sky instead of hiding on the ironwork',
  "      ctx.strokeStyle = 'rgba(58, 104, 122, 0.5)';",
  '      ctx.lineWidth = 3;',
  '      ctx.beginPath();',
  '      ctx.moveTo(886, Math.max(78, y - 34));',
  '      ctx.lineTo(886, y - 8);',
  '      ctx.stroke();',
  "      ctx.fillStyle = 'rgba(46, 96, 116, 0.95)';",
  '      ctx.beginPath();',
  '      ctx.arc(886, y, 5.5 + ph * 2, 0, Math.PI * 2);',
].join('\n'));
swap('  ctx.ellipse(860, RAIL_Y + 20, 18, 5, 0, 0, Math.PI * 2);', '  ctx.ellipse(886, RAIL_Y + 20, 18, 5, 0, 0, Math.PI * 2);');
fs.writeFileSync(FILE, text);
console.log('water crane drip tuned');
