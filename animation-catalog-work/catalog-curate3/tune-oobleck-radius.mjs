// Wave 13 close: the tray's radii are scaled with the frame, and at the size of a gallery card the
// inner rim asked roundRect for radius - 10, a negative value, which throws. Every radius handed
// to the canvas is now clamped at zero; at full size nothing changes.
//   node tune-oobleck-radius.mjs
import fs from 'node:fs';
const FILE = '/Users/billyribeiro/clones/animation-catalog/patterns/pointer/oobleck-shear-crust/main.js';
let text = fs.readFileSync(FILE, 'utf8');
const swap = (a, b) => {
  const n = text.split(a).length - 1;
  if (n !== 1) throw new Error(`${n} hits for: ${a}`);
  text = text.replace(a, () => b);
};
swap('g.roundRect(x0, y0, x1 - x0, y1 - y0, r);', 'g.roundRect(x0, y0, x1 - x0, y1 - y0, Math.max(0, r));');
swap('g.roundRect(x0 + 3, y0 + 3, x1 - x0 - 6, y1 - y0 - 6, r - 3);', 'g.roundRect(x0 + 3, y0 + 3, x1 - x0 - 6, y1 - y0 - 6, Math.max(0, r - 3));');
swap('g.roundRect(x0 + 24, y0 + 24, x1 - x0 - 48, y1 - y0 - 48, r - 10);', 'g.roundRect(x0 + 24, y0 + 24, x1 - x0 - 48, y1 - y0 - 48, Math.max(0, r - 10));');
swap('g.roundRect(P.x, P.y, P.w, P.h, r);', 'g.roundRect(P.x, P.y, P.w, P.h, Math.max(0, r));');
swap('g.roundRect(P.x + 3, P.y + 3, P.w - 6, P.h - 6, r - 3);', 'g.roundRect(P.x + 3, P.y + 3, P.w - 6, P.h - 6, Math.max(0, r - 3));');
fs.writeFileSync(FILE, text);
console.log('oobleck radii clamped');
