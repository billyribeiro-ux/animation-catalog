// Writes w15-build.mjs from w14-build.mjs by exact text swaps; each anchor must be present
// (the plan lines once; the file names wherever they occur, as make-w14-build.mjs did).
import fs from 'node:fs';
const D = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3';
let s = fs.readFileSync(`${D}/w14-build.mjs`, 'utf8');
const range = (prefix, from, to) => Array.from({ length: to - from + 1 }, (_, i) => `'${prefix}-${from + i}'`).join(', ');
const swaps = [
  ['// Wave 14:', '// Wave 15:', 1],
  ['w14-final.txt', 'w15-final.txt', 0],
  ['w14-build.mjs', 'w15-build.mjs', 0],
  ['w14-ids.txt', 'w15-ids.txt', 0],
  ['backup-w14-ids-before-build.txt', 'backup-w15-ids-before-build.txt', 1],
  ["text: ['text-31', 'text-32', 'text-33', 'text-34']", `text: [${range('text', 35, 41)}]`, 1],
  ["pointer: ['pointer-28', 'pointer-29', 'pointer-30']", `pointer: [${range('pointer', 31, 36)}]`, 1],
  ["scroll: ['scroll-28', 'scroll-29', 'scroll-30']", `scroll: [${range('scroll', 31, 35)}]`, 1],
  ["canvas: ['canvas-17', 'canvas-18']", `canvas: [${range('canvas', 19, 23)}]`, 1],
  ["image: ['image-17', 'image-18']", `image: [${range('image', 19, 23)}]`, 1],
  ["ui: ['ui-18']", `ui: [${range('ui', 19, 24)}]`, 1],
  ["  transition: ['transition-23', 'transition-24'],\n", '', 1],
];
for (const [a, b, once] of swaps) {
  const hits = s.split(a).length - 1;
  if (hits < 1 || (once && hits !== 1)) throw new Error(`${hits} hits for: ${a}`);
  s = s.split(a).join(b);
}
fs.writeFileSync(`${D}/w15-build.mjs`, s);
console.log('w15-build.mjs written');
