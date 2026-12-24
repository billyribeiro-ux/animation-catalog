// The config of readme-w17.mjs, written as a file so the quoting of the paragraph is safe.
import fs from 'node:fs';
const wrap = (text, width = 95) => {
  const out = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    if (line && line.length + 1 + word.length > width) {
      out.push(line);
      line = '';
    }
    line += `${line ? ' ' : ''}${word}`;
  }
  if (line) out.push(line);
  return out.join('\n');
};
const paragraph = wrap([
  'When the sixteenth wave was closed, the cross-category check of every new row of this stage was',
  'finished (two sieves: the words of the briefs, and a rare word shared by two names; every close pair',
  'seen side by side), since the stage was judged one category at a time and the same scene with the same',
  'action under two categories is a repeat. Three rows repeated a row of another category and were',
  "replaced by three new ideas, each with its own author, the curator's read and an independent reader:",
  'the sorted circles of patterned ground (for a soil liquefaction that repeated the liquefaction ripple),',
  "an Ishihara plate whose numeral melts out of the dots (for an anthotype print that repeated the",
  "cyanotype) and a ship's side launch (for a hump yard that repeated the hump sort). The",
  'three repeats are parked in the stage 3 work folder, and the catalog stays at 4,800 with 600 a category.',
  'Two of the three passed both reads as written; the ship launch took one fix round, its heel chip',
  'having read the ways\' incline as a roll and its deepest roll having fallen between the stills.',
].join(' '));
const config = { paragraph };
if (config.paragraph.includes('PENDING')) throw new Error('fill the paragraph before running this');
fs.writeFileSync('/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3/readme-w17.json', JSON.stringify(config));
console.log(`readme-w17.json written; paragraph ${config.paragraph.length} chars`);
