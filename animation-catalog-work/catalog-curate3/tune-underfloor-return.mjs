// Wave 13 tune (curator): a fifth chip, RETURN LEG, at the manifold's return port, so the loop
// chips sum to the circuit's total. Each anchor must occur once.
import fs from 'node:fs';
const F = '/Users/billyribeiro/clones/animation-catalog/patterns/scroll/underfloor-heating-serpentine/main.js';
let s = fs.readFileSync(F, 'utf8');
const once = (a) => {
  if (s.split(a).length !== 2) throw new Error(`anchor not unique: ${a.slice(0, 50)}`);
};
once('let loopMeta = [];\n');
s = s.replace('let loopMeta = [];\n', () => 'let loopMeta = [];\nlet returnMeters = 0; // the leg home to the manifold\n');
once('  for (const l of loopMeta) l.meters = mOf(l.f0, l.f1);\n');
s = s.replace('  for (const l of loopMeta) l.meters = mOf(l.f0, l.f1);\n', () => '  for (const l of loopMeta) l.meters = mOf(l.f0, l.f1);\n  returnMeters = mOf(zoneSpan.study[1], 1);\n');
const anchor = '  });\n\n  // readouts, derived from the same drawing';
once(anchor);
const block = `  });

  // the leg home to the manifold, annotated like the four loops so the chips sum to the total
  {
    const y = manifold.portY(4);
    ctx.globalAlpha = smooth(ANNOT_AT + 0.08, ANNOT_AT + 0.13, p);
    chip(px - 2, y - 10, 182, 20, 4);
    ctx.strokeStyle = inkA(0.7);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(manifold.x + 7, y);
    ctx.lineTo(px - 2, y);
    ctx.stroke();
    ctx.font = \`500 \${Math.round(11 * u)}px 'Inter Var', sans-serif\`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = inkA(0.92);
    ctx.fillText(\`RETURN LEG  \${returnMeters} m\`, px + 8, y + 1);
    ctx.textBaseline = 'alphabetic';
    ctx.globalAlpha = 1;
  }

  // readouts, derived from the same drawing`;
s = s.replace(anchor, () => block);
fs.writeFileSync(F, s);
console.log('underfloor: return chip added');
