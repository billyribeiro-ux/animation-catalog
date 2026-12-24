// Wave 14: every callout's leader left its pill by the right edge, so the two labels whose parts sit
// to the left (condensing worm, receiver) had the line drawn straight through their own text.
import fs from 'node:fs';
const FILE = '/Users/billyribeiro/clones/animation-catalog/patterns/canvas/alembic-distillation-drip/main.js';
let text = fs.readFileSync(FILE, 'utf8');
const swap = (a, b) => {
  const hits = text.split(a).length - 1;
  if (hits !== 1) throw new Error(`${hits} hits for: ${a}`);
  text = text.replace(a, b);
};
swap(
  "    ctx.moveTo(it.bx + it.bw, it.by + it.bh / 2);\n    ctx.lineTo(it.tx, it.ty);",
  [
    "    // the leader leaves by the edge nearest its part, so it never crosses the label's own text",
    "    ctx.moveTo(it.tx < it.bx ? it.bx : it.bx + it.bw, it.by + it.bh / 2);",
    "    ctx.lineTo(it.tx, it.ty);",
  ].join('\n'),
);
fs.writeFileSync(FILE, text);
console.log('alembic leader tuned: one swap');
