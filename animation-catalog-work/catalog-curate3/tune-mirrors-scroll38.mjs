// Hall of mirrors: the reflections were near-black on dark navy glass, so the panes showed no
// dancer at all. Silvered glass in a mid tone, a glass fill behind the far mirror's figure, and
// a larger far mirror so the end colonnade answers.
import fs from 'node:fs';
const FILE = '/Users/billyribeiro/clones/animation-catalog/patterns/scroll/hall-of-mirrors-multiply/main.js';
let s = fs.readFileSync(FILE, 'utf8');
const swap = (a, b) => {
  const n = s.split(a).length - 1;
  if (n !== 1) throw new Error(`expected once, found ${n}: ${a.slice(0, 60)}`);
  s = s.replace(a, b);
};
swap("  gr.addColorStop(0, 'rgba(58,66,92,0.93)');", "  gr.addColorStop(0, 'rgba(130,142,176,0.94)');");
swap("  gr.addColorStop(1, 'rgba(42,48,66,0.94)');", "  gr.addColorStop(1, 'rgba(88,100,134,0.95)');");
swap('  const endW = W * 0.055;', '  const endW = W * 0.08;');
swap('  const endH = H * 0.16;', '  const endH = H * 0.24;');
swap(
  "    ctx.globalAlpha = 0.4 * endMix;\n    ctx.fillStyle = '#1d1613';",
  "    ctx.fillStyle = `rgba(122,134,170,${endMix})`; // silvered glass first, so her figure reads on it\n    ctx.fillRect(vpx - endW / 2 + 2, endBottom - endH + 2, endW - 4, endH - 4);\n    ctx.globalAlpha = 0.85 * endMix;\n    ctx.fillStyle = '#181322';"
);
fs.writeFileSync(FILE, s);
console.log('mirrors tuned');
