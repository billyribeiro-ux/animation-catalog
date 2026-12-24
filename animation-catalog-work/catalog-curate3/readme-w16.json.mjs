// The config of readme-w16.mjs (the README's Status section for wave 16), written as a file so the
// quoting of the long paragraph is safe. Every PENDING mark must be replaced before this is run.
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
const paragraph = [
  "The sixteenth wave's 92 rows (text 18, pointer 15, scroll 14, canvas 15, image 14, ui 16) were swapped",
  'in at TIME UTC on 2026-12-20, every one good on both reads. The wave\'s ideas were swept before any',
  'author was dispatched (two reports; one idea that repeated a row was replaced in place). The runtime',
  'went down on the afternoon of 2026-12-19 with every agent and every background shell; eleven rows',
  'written and gated before it were read as they stood, four were written again, and three fixers and a',
  'reader were sent again. Fifty-four rows passed both reads as written. Ten were tuned by the curator',
  "before any reader saw them. Twenty-eight came back from a read, or from the curator's own read, with a",
  'defect the gate cannot see: sixteen were cured by one fix round, three by two fix rounds, one by two fix',
  "rounds and a tune of the curator's, six by a fix round and a tune or two of the curator's after it, and",
  "two by a tune alone after a reader's fail. One fixer went silent for thirty-eight minutes, wrote",
  "nothing, and its brief was sent again. A reader's fail on a row the curator had passed stood five",
  "times. The cross-category check of this wave's own rows found no repeat. The notes the authors read",
  "before writing grew by eleven from this wave's reads.",
].join(' ');
const TIME = '02:44';
const config = {
  time: TIME,
  date: '2026-12-20',
  cards: 'three need the viewer at every card size and two only on a phone-sized card (in four of them the headline and lede of a full page take the card and the drawing sits below it, and in the loch row the headline takes the card and the click finds no target at the phone size; each was driven by hand at that size, and none raises an error)',
  wave: wrap(paragraph).replace('TIME', TIME),
};
for (const [key, value] of Object.entries(config)) {
  if (String(value).includes('PENDING')) throw new Error(`fill ${key} before running this`);
}
fs.writeFileSync('/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3/readme-w16.json', JSON.stringify(config));
console.log(`readme-w16.json written; wave paragraph ${config.wave.length} chars`);
