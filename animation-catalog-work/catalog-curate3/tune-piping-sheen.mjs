// Wave 14: the piping bag's sheen lay outside the bag's left seam and showed as a pale line on the
// board; it moves inward and is clipped to the bag's body.
import fs from 'node:fs';
const FILE = '/Users/billyribeiro/clones/animation-catalog/patterns/text/piping-bag-icing-rope/main.js';
let text = fs.readFileSync(FILE, 'utf8');
const OLD = [
  '  // sheen',
  '  ctx.beginPath();',
  '  ctx.moveTo(-30, -40);',
  '  ctx.bezierCurveTo(-42, -78, -44 * wf, -110, -40 * wf, -138);',
  '  ctx.strokeStyle = `rgba(255, 255, 255, ${(0.3 + 0.25 * sq).toFixed(3)})`;',
  '  ctx.lineWidth = 5 * (0.6 + 0.4 * sq);',
  "  ctx.lineCap = 'round';",
  '  ctx.stroke();',
  '',
].join('\n');
const NEW = [
  '  // sheen, kept inside the body so its ends never show past the seam',
  '  ctx.save();',
  '  ctx.beginPath();',
  '  ctx.moveTo(-11, -26);',
  '  ctx.bezierCurveTo(-34, -54, -56 * wf, -98, -54 * wf, -148);',
  '  ctx.lineTo(54 * wf, -148);',
  '  ctx.bezierCurveTo(56 * wf, -98, 34, -54, 11, -26);',
  '  ctx.closePath();',
  '  ctx.clip();',
  '  ctx.beginPath();',
  '  ctx.moveTo(-20, -50);',
  '  ctx.bezierCurveTo(-34, -78, -38 * wf, -110, -36 * wf, -134);',
  '  ctx.strokeStyle = `rgba(255, 255, 255, ${(0.3 + 0.25 * sq).toFixed(3)})`;',
  '  ctx.lineWidth = 5 * (0.6 + 0.4 * sq);',
  "  ctx.lineCap = 'round';",
  '  ctx.stroke();',
  '  ctx.restore();',
  "  ctx.lineCap = 'round';",
  '',
].join('\n');
const hits = text.split(OLD).length - 1;
if (hits !== 1) throw new Error(`${hits} hits for the sheen block`);
text = text.replace(OLD, () => NEW);
fs.writeFileSync(FILE, text);
console.log('piping sheen tuned: one block');
