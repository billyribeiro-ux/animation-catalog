// Wave 11 close: exact-match edits of the README's Status section. Each old text must occur exactly once.
//   node readme-w11.mjs "<HH:MM>" "<card-size sentence, without the leading 'of the next 36, '>"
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
  'By 18:17 UTC on 2026-12-18, 394 had been swapped in over ten\nwaves.',
  `By ${time} UTC on 2026-12-18, 430 had been swapped in over eleven\nwaves.`
);

swap(
  'every author reads before writing, from the next wave on.\n',
  `every author reads before writing, from the next wave on.
The eleventh wave's 36 rows (text 4, pointer 7, scroll 7, canvas, image and ui 5, transition 3)
were swapped in at ${time} UTC on 2026-12-18, every one good on both reads. One of its
thirty-eight rows, the finger-spelling hands, was dropped: its N handshape did not read true
after three fix rounds, and its place goes back to the text stock. A gl row, the tufting gun, is
built and passed both reads but is held in reserve, since every weak gl row has been replaced and
there was none left for it to stand in for. The wave's ideas were swept against the tenth wave's
rows before any author was dispatched, and three that repeated a row on disk were replaced in
place. With the notes read before writing, eight rows came back from a first read with a defect
the gate cannot see: seven were cured by one fix round or a second, and the eighth is the one that
was dropped. Two more were tuned by the curator, and the other twenty-eight passed both reads as
written.
`
);

swap(
  'photograph; each was driven by hand at that size, and none raises an error) and none only on a\nphone-sized card.\n',
  `photograph; each was driven by hand at that size, and none raises an error) and none only on a
phone-sized card; of the next 36, ${cards.trim()}
`
);

fs.writeFileSync(FILE, text);
console.log('README Status edited: three places');
