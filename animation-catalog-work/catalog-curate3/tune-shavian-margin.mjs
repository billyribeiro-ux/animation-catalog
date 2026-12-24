// Wave 14: the respelled line ran almost edge to edge (its last letter 30 px from the frame's edge);
// it now keeps the page's own side margins, in line with the kicker and the rule above and below it.
import fs from 'node:fs';
const FILE = '/Users/billyribeiro/clones/animation-catalog/patterns/text/shavian-respell-morph/main.js';
let text = fs.readFileSync(FILE, 'utf8');
const swap = (a, b) => {
  const hits = text.split(a).length - 1;
  if (hits !== 1) throw new Error(`${hits} hits for: ${a.slice(0, 70)}`);
  text = text.replace(a, () => b);
};
swap(
  [
    '  const s = Math.max(0.2, Math.min((BW - 24) / UNITS, (BH * 0.94) / 160));',
    '  const x0 = Math.max(12, (BW - UNITS * s) / 2);',
  ].join('\n'),
  [
    '  // the line keeps the page side margins, clear of the frame edge',
    '  const margin = Math.min(76, BW * 0.06);',
    '  const s = Math.max(0.2, Math.min((BW - margin * 2) / UNITS, (BH * 0.94) / 160));',
    '  const x0 = Math.max(margin, (BW - UNITS * s) / 2);',
  ].join('\n'),
);
fs.writeFileSync(FILE, text);
console.log('shavian margin tuned: one block');
