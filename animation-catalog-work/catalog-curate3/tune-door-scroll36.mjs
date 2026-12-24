// Doorframe: graphite on dark paint reads as a pale silvery line, so every mark is seen at a glance;
// the sheen and the dated labels are a step brighter.
import fs from 'node:fs';
const F = '/Users/billyribeiro/clones/animation-catalog/patterns/scroll/doorframe-pencil-height-years/main.js';
let s = fs.readFileSync(F, 'utf8');
function swap(a, b) {
  const n = s.split(a).length - 1;
  if (n !== 1) throw new Error(`found ${n} times: ${a}`);
  s = s.replace(a, () => b);
}
swap("    ctx.globalAlpha = fresh ? 0.95 : 0.55;\n    ctx.strokeStyle = fresh ? '#232326' : '#4c4c50';",
     "    // graphite on dark paint: a pale silvery line, brighter while fresh\n    ctx.globalAlpha = fresh ? 1 : 0.9;\n    ctx.strokeStyle = fresh ? '#d2d2d8' : '#a2a2aa';");
swap("    ctx.globalAlpha = fresh ? 0.5 : 0.2;\n    ctx.strokeStyle = '#9a9aa0';",
     "    ctx.globalAlpha = fresh ? 0.75 : 0.5;\n    ctx.strokeStyle = '#f6f6fa';");
swap("      ctx.globalAlpha = clamp01((f - 0.65) / 0.35) * (fresh ? 0.95 : 0.6);",
     "      ctx.globalAlpha = clamp01((f - 0.65) / 0.35) * (fresh ? 1 : 0.85);");
fs.writeFileSync(F, s);
console.log('doorframe tuned: main.js three places');
