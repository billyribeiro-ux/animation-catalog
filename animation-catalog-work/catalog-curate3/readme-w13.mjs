// Wave 13 close: exact-match edits of the README's Status section. Each old text must occur exactly once.
//   node readme-w13.mjs "<HH:MM>" "<card-size sentence, without the leading 'of the next 51, '>"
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
  'By 00:00 UTC on 2026-12-19, 478 had been swapped in over twelve\nwaves.',
  `By ${time} UTC on 2026-12-19, 529 had been swapped in over thirteen\nwaves.`
);

swap(
  "named. The notes the authors read before writing grew by seven from this wave's reads.\n",
  `named. The notes the authors read before writing grew by seven from this wave's reads.
The thirteenth wave's 51 rows (text, pointer and scroll 9, canvas, image and ui 6, transition 6)
were swapped in at ${time} UTC on 2026-12-19, every one good on both reads. The wave's ideas were
swept against the twelfth wave's rows before any author was dispatched: one that repeated a row
was replaced in place, and one doubtful idea was not taken. Thirty-one rows passed both reads as
written. Eight came back from a read with a defect the gate cannot see: five were cured by one fix
round, one by two, one by two fix rounds and a tune of the curator's after it, and one by a tune
alone. Twelve more were mended by the curator where a read of the frames found what no reader had
named: eleven by a tune and one by a fixer. The notes the authors read before writing grew by
twelve from this wave's reads.
`
);

swap(
  'and none raises an error) and none only on a phone-sized card\n',
  `and none raises an error) and none only on a phone-sized card; of the next 51, ${cards.trim()}\n`
);

fs.writeFileSync(FILE, text);
console.log('README Status edited: three places');
