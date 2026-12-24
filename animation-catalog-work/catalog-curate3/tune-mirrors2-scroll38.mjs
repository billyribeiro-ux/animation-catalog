// Hall of mirrors, second tune: paneBox never returned h, so `pb.h` was undefined, the
// reflection was translated to NaN and nothing was drawn in any wall pane. Return h, and size
// the reflection to the pane's width so no limb is cut off by the frame.
import fs from 'node:fs';
const FILE = '/Users/billyribeiro/clones/animation-catalog/patterns/scroll/hall-of-mirrors-multiply/main.js';
let s = fs.readFileSync(FILE, 'utf8');
const swap = (a, b) => {
  const n = s.split(a).length - 1;
  if (n !== 1) throw new Error(`expected once, found ${n}: ${a.slice(0, 60)}`);
  s = s.replace(a, b);
};
swap('  return { cx, w, bottom, top: bottom - h, s: scale };', '  return { cx, w, bottom, top: bottom - h, h, s: scale };');
swap('    drawDancer(ctx, 0, 0, pb.h * 0.5, pose, -side, rank < 2);', '    drawDancer(ctx, 0, 0, pb.h * 0.34, pose, -side, rank < 2); // fits the pane width: no limb cut by the frame');
fs.writeFileSync(FILE, s);
console.log('mirrors tuned twice');
