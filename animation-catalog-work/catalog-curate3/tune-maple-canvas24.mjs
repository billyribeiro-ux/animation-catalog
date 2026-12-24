// Maple: the finished board is wide enough for its wordmark, which sat on the board's right edge.
import fs from 'node:fs';
const F = '/Users/billyribeiro/clones/animation-catalog/patterns/canvas/maple-sap-tap-evaporate/main.js';
let s = fs.readFileSync(F, 'utf8');
function swap(a, b) {
  const n = s.split(a).length - 1;
  if (n !== 1) throw new Error(`found ${n} times: ${a.slice(0, 60)}`);
  s = s.replace(a, () => b);
}
swap('  rr(-80, -26, 160, 52, 7);', '  rr(-95, -26, 190, 52, 7); // wide enough to hold its wordmark');
swap('  rr(-72, -18, 144, 36, 4);', '  rr(-87, -18, 174, 36, 4);');
swap(`  ctx.font = '700 22px "Mona Sans Var", sans-serif';\n  ctx.textAlign = 'center';\n  ctx.textBaseline = 'middle';\n  ctx.fillText('FINISHED · RICH', 0, 1);`,
     `  ctx.font = '700 21px "Mona Sans Var", sans-serif';\n  ctx.textAlign = 'center';\n  ctx.textBaseline = 'middle';\n  ctx.fillText('FINISHED · RICH', 0, 1);`);
swap(`  ctx.arc(-64, 0, 3, 0, Math.PI * 2);\n  ctx.arc(64, 0, 3, 0, Math.PI * 2);`, `  ctx.arc(-79, 0, 3, 0, Math.PI * 2);\n  ctx.arc(79, 0, 3, 0, Math.PI * 2);`);
fs.writeFileSync(F, s);
console.log('maple tuned: main.js four places');
