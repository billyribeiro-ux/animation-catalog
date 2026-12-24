// Wave 15 tune: speed streaks fly toward the sprinter and only their starting point was kept out of
// his box, so some crossed his head and shoulders. A streak's far end now stops where its line
// would enter the box. Each old text must occur exactly once.
import fs from 'node:fs';

const FILE = '/Users/billyribeiro/clones/animation-catalog/patterns/pointer/sprint-stride-mash/main.js';
let text = fs.readFileSync(FILE, 'utf8');
const swap = (a, b) => {
  const hits = text.split(a).length - 1;
  if (hits !== 1) throw new Error(`${hits} hits for: ${a.slice(0, 60)}`);
  text = text.replace(a, () => b);
};

swap(
  'function drawStreaks(intensity, runBox) {\n',
  '// distance from a point inside the box to its edge along (ux, uy)\n' +
    'function boxExit(px, py, ux, uy, b) {\n' +
    '  let t = Infinity;\n' +
    '  if (ux !== 0) t = Math.min(t, ((ux > 0 ? b.x1 : b.x0) - px) / ux);\n' +
    '  if (uy !== 0) t = Math.min(t, ((uy > 0 ? b.y1 : b.y0) - py) / uy);\n' +
    '  return Math.max(0, t);\n' +
    '}\n\n' +
    'function drawStreaks(intensity, runBox) {\n'
);
swap(
  '    const r0 = (0.1 + prog * 0.9) * d;\n    const r1 = Math.min(d * 1.05, r0 + s.ln * d * (0.4 + prog));\n',
  '    let r0 = (0.1 + prog * 0.9) * d;\n' +
    '    let r1 = Math.min(d * 1.05, r0 + s.ln * d * (0.4 + prog));\n' +
    '    if (runBox) {\n' +
    '      // a streak never reaches the runner: its far end stops where its line would enter his box\n' +
    '      const limit = d - boxExit(cx, hy, -dx / d, -dy / d, runBox) - 8;\n' +
    '      if (limit <= 0) continue;\n' +
    '      r1 = Math.min(r1, limit);\n' +
    '      r0 = Math.min(r0, Math.max(0, r1 - s.ln * d * 0.6));\n' +
    '    }\n'
);

fs.writeFileSync(FILE, text);
console.log('sprint tuned: two places');
