// Writes w14-build.mjs from w13-build.mjs by exact text swaps; each anchor must be present.
import fs from 'node:fs';
const D = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3';
let s = fs.readFileSync(`${D}/w13-build.mjs`, 'utf8');
const swaps = [
  ['// Wave 13:', '// Wave 14:'],
  ['w13-final.txt', 'w14-final.txt'],
  ['w13-build.mjs', 'w14-build.mjs'],
  ['w13-ids.txt', 'w14-ids.txt'],
  ['backup-w13-ids-before-build.txt', 'backup-w14-ids-before-build.txt'],
  ["text: ['text-28', 'text-29', 'text-30']", "text: ['text-31', 'text-32', 'text-33', 'text-34']"],
  ["pointer: ['pointer-25', 'pointer-26', 'pointer-27']", "pointer: ['pointer-28', 'pointer-29', 'pointer-30']"],
  ["scroll: ['scroll-25', 'scroll-26', 'scroll-27']", "scroll: ['scroll-28', 'scroll-29', 'scroll-30']"],
  ["canvas: ['canvas-15', 'canvas-16']", "canvas: ['canvas-17', 'canvas-18']"],
  ["image: ['image-15', 'image-16']", "image: ['image-17', 'image-18']"],
  ["ui: ['ui-16', 'ui-17']", "ui: ['ui-18']"],
  ["transition: ['transition-21', 'transition-22']", "transition: ['transition-23', 'transition-24']"],
];
for (const [a, b] of swaps) {
  if (!s.includes(a)) throw new Error(`missing: ${a}`);
  s = s.split(a).join(b);
}
fs.writeFileSync(`${D}/w14-build.mjs`, s);
console.log('w14-build.mjs written');
