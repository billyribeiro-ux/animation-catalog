import fs from 'node:fs';
const FILE = '/Users/billyribeiro/clones/animation-catalog/patterns/scroll/letter-postmark-sort-journey/main.js';
const swap = (a, b) => {
  const t = fs.readFileSync(FILE, 'utf8');
  const n = t.split(a).length - 1;
  if (n !== 1) throw new Error(`${n} hits for: ${a}`);
  fs.writeFileSync(FILE, t.replace(a, () => b));
};
// the violet ink goes on top of the stamp, as a cancel does; the later marks keep their multiply
swap(`  // Stage 1: origin postmark, violet, on the stamp's lower corner.
  if (t[0] > 0) {`, `  // Stage 1: origin postmark, violet, on the stamp's lower corner. The ink is laid over the
  // stamp (not multiplied into its dark print), as a real cancel is.
  ctx.globalCompositeOperation = 'source-over';
  if (t[0] > 0) {`);
swap(`  // Stage 2: sorter bars strike across the foot of the envelope.`, `  ctx.globalCompositeOperation = 'multiply';

  // Stage 2: sorter bars strike across the foot of the envelope.`);
console.log('postmark tuned: the violet cancel drawn over the stamp');
