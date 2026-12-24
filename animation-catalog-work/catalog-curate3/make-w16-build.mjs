// Writes w16-build.mjs from w15-build.mjs by exact text swaps; each anchor must be present
// (the plan lines once; the file names wherever they occur).
import fs from 'node:fs';
const D = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3';
let s = fs.readFileSync(`${D}/w15-build.mjs`, 'utf8');
const range = (prefix, from, to) => Array.from({ length: to - from + 1 }, (_, i) => `'${prefix}-${from + i}'`).join(', ');
const swaps = [
  ['// Wave 15:', '// Wave 16:', 1],
  ['w15-final.txt', 'w16-final.txt', 0],
  ['w15-build.mjs', 'w16-build.mjs', 0],
  ['w15-ids.txt', 'w16-ids.txt', 0],
  ['backup-w15-ids-before-build.txt', 'backup-w16-ids-before-build.txt', 1],
  [`text: [${range('text', 35, 41)}]`, `text: [${range('text', 42, 47)}]`, 1],
  [`pointer: [${range('pointer', 31, 36)}]`, `pointer: [${range('pointer', 37, 41)}]`, 1],
  [`scroll: [${range('scroll', 31, 35)}]`, `scroll: [${range('scroll', 36, 40)}]`, 1],
  [`canvas: [${range('canvas', 19, 23)}]`, `canvas: [${range('canvas', 24, 28)}]`, 1],
  [`image: [${range('image', 19, 23)}]`, `image: [${range('image', 24, 28)}]`, 1],
  [`ui: [${range('ui', 19, 24)}]`, `ui: [${range('ui', 25, 30)}]`, 1],
];
for (const [a, b, once] of swaps) {
  const hits = s.split(a).length - 1;
  if (hits < 1 || (once && hits !== 1)) throw new Error(`${hits} hits for: ${a}`);
  s = s.split(a).join(b);
}
fs.writeFileSync(`${D}/w16-build.mjs`, s);
console.log('w16-build.mjs written');
