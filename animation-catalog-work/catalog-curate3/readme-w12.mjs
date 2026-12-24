// Wave 12 close: exact-match edits of the README's Status section. Each old text must occur exactly once.
//   node readme-w12.mjs "<HH:MM>" "<card-size sentence, without the leading 'of the next 48, '>"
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
  'By 20:27 UTC on 2026-12-18, 430 had been swapped in over eleven\nwaves.',
  `By ${time} UTC on 2026-12-19, 478 had been swapped in over twelve\nwaves.`
);

swap(
  'dropped. One more was tuned by the curator, and the other twenty-eight passed both reads as\nwritten.\n',
  `dropped. One more was tuned by the curator, and the other twenty-eight passed both reads as
written.
The twelfth wave's 48 rows (text, pointer and scroll 9, canvas, image and ui 6, transition 3)
were swapped in at ${time} UTC on 2026-12-19, every one good on both reads. The wave's ideas were
swept against the eleventh wave's rows before any author was dispatched, and one that repeated a
row inside its own list was replaced in place. Thirty-three rows passed both reads as written.
Eleven came back from a read with a defect the gate cannot see: four were cured by one fix round,
one by a second, three by a fix round and a tune of the curator's after it, and three by a tune
alone. Four more were tuned by the curator where a read of the frames found what no reader had
named. The notes the authors read before writing grew by seven from this wave's reads.
`
);

swap(
  'threw a page error in a frame narrower than its padding until its print was given a minimum size\n',
  `threw a page error in a frame narrower than its padding until its print was given a minimum size; of the next 48, ${cards.trim()}
`
);

fs.writeFileSync(FILE, text);
console.log('README Status edited: three places');
