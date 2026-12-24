// Wave 13 tune: a trunk section in flight rises into its setting-out slot instead of sliding in
// from the right at the seated height, where a still read it as a sixth section seated out of order.
//   node tune-hvac-flight.mjs
import fs from 'node:fs';
const FILE = '/Users/billyribeiro/clones/animation-catalog/patterns/scroll/hvac-duct-airflow-build/main.js';
let text = fs.readFileSync(FILE, 'utf8');
const swap = (a, b) => {
  const n = text.split(a).length - 1;
  if (n !== 1) throw new Error(`${n} hits for: ${a.slice(0, 50)}`);
  text = text.replace(a, () => b);
};
swap('  // trunk sections still in flight, drawn on top with streaks',
     '  // trunk sections still in flight, rising into their setting-out slot, drawn on top with streaks');
swap([
  '    const x = seg.x + (1 - e) * (1360 - seg.x);',
  "    ctx.fillStyle = '#a9b6c2';",
  '    ctx.fillRect(x, TRUNK.y, seg.w, TRUNK.h);',
  "    ctx.fillStyle = '#dde5ea';",
  '    ctx.fillRect(x, TRUNK.y, seg.w, 8);',
  "    ctx.fillStyle = '#7e8b98';",
  '    ctx.fillRect(x, TRUNK.y + TRUNK.h - 10, seg.w, 10);',
  "    ctx.fillStyle = '#5f6a75';",
  '    ctx.fillRect(x + seg.w - 4, TRUNK.y, 4, TRUNK.h);',
].join('\n'), [
  '    const x = seg.x;',
  '    const y = TRUNK.y + (1 - e) * 150; // the piece lifts from below the plenum into its slot',
  "    ctx.fillStyle = '#a9b6c2';",
  '    ctx.fillRect(x, y, seg.w, TRUNK.h);',
  "    ctx.fillStyle = '#dde5ea';",
  '    ctx.fillRect(x, y, seg.w, 8);',
  "    ctx.fillStyle = '#7e8b98';",
  '    ctx.fillRect(x, y + TRUNK.h - 10, seg.w, 10);',
  "    ctx.fillStyle = '#5f6a75';",
  '    ctx.fillRect(x + seg.w - 4, y, 4, TRUNK.h);',
].join('\n'));
swap([
  '      for (const yy of [TRUNK.y + 24, TRUNK.y + 62]) {',
  '        ctx.beginPath();',
  '        ctx.moveTo(x + seg.w + 26, yy);',
  '        ctx.lineTo(x + seg.w + 96, yy);',
  '        ctx.stroke();',
  '      }',
].join('\n'), [
  '      for (const xx of [x + seg.w * 0.33, x + seg.w * 0.67]) {',
  '        ctx.beginPath();',
  '        ctx.moveTo(xx, y + TRUNK.h + 22);',
  '        ctx.lineTo(xx, y + TRUNK.h + 86);',
  '        ctx.stroke();',
  '      }',
].join('\n'));
fs.writeFileSync(FILE, text);
console.log('hvac flight tuned');
