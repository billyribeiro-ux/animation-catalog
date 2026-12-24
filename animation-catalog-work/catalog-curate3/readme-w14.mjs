// Wave 14 close: exact-match edits of the README's Status section. Each old text must occur exactly once.
//   node readme-w14.mjs "<HH:MM>" "<card-size sentence, without the leading 'of the next 50, '>"
import fs from 'node:fs';

const FILE = '/Users/billyribeiro/clones/animation-catalog/README.md';
const [time = '', cards = ''] = process.argv.slice(2);
if (!/^\d\d:\d\d$/.test(time)) throw new Error('first argument is the swap time, HH:MM');
if (!cards.trim()) throw new Error('second argument is the card-size sentence');
let text = fs.readFileSync(FILE, 'utf8');
const swap = (oldText, newText) => {
  const hits = text.split(oldText).length - 1;
  if (hits !== 1) throw new Error(`${hits} hits for: ${oldText.slice(0, 60)}`);
  text = text.replace(oldText, () => newText);
};

swap(
  'By 02:43 UTC on 2026-12-19, 529 had been swapped in over thirteen\nwaves.',
  `By ${time} UTC on 2026-12-19, 579 had been swapped in over fourteen\nwaves.`
);

swap(
  "named: eleven by a tune and one by a fixer. The notes the authors read before writing grew by\ntwelve from this wave's reads.\n",
  `named: eleven by a tune and one by a fixer. The notes the authors read before writing grew by
twelve from this wave's reads.
The fourteenth wave's 50 rows (text 12, pointer and scroll 9, canvas and image 6, transition 5,
ui 3) were swapped in at ${time} UTC on 2026-12-19, every one good on both reads. The wave's ideas
were swept against the thirteenth wave's rows before any author was dispatched: two that repeated
a row were replaced in place. Thirty-one rows passed both reads as written. Eight were mended by
the curator where a read of the frames found what no reader had named, each by a tune. Eleven came
back from a read, or from the curator's own read, with a defect the gate cannot see: six were cured
by one fix round, two by a fix round and a tune of the curator's after it, one by a tune alone,
one by two fix rounds, and one by two fix rounds and a tune. The notes the authors read before
writing grew by ten from this wave's reads.
`
);

swap(
  'which is fixed, and it now plays in its card\n',
  `which is fixed, and it now plays in its card; of the next 50, ${cards.trim()}\n`
);

fs.writeFileSync(FILE, text);
console.log('README Status edited: three places');
