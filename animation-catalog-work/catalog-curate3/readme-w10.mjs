// Wave 10 close: exact-match edits of the README's Status section. Each old text must occur exactly once.
//   node readme-w10.mjs
import fs from 'node:fs';

const FILE = '/Users/billyribeiro/clones/animation-catalog/README.md';
let text = fs.readFileSync(FILE, 'utf8');
const swap = (oldText, newText) => {
  const hits = text.split(oldText).length - 1;
  if (hits !== 1) throw new Error(`${hits} hits for: ${oldText.slice(0, 60)}`);
  text = text.replace(oldText, () => newText);
};

swap(
  'By 05:59 UTC on 2026-12-13, 354 had been swapped in over nine\nwaves.',
  'By 18:17 UTC on 2026-12-18, 394 had been swapped in over ten\nwaves.'
);

swap(
  'while every fix turned a setting that nothing read.\n',
  `while every fix turned a setting that nothing read.
The tenth wave's 40 rows (text 7, pointer 6, scroll 8, canvas, image and ui 4, transition 3,
gl 4) were swapped in at 18:17 UTC on 2026-12-18, every one good on both reads, and none was
dropped. About two rows in three came back from a first read with a defect the gate cannot see:
copy laid over drawing, a readout that disagreed with its picture, a beat the copy names missing
from every still, two stills that were near twins. Those reasons are written up as notes that
every author reads before writing, from the next wave on.
`
);

swap(
  'was driven by hand at that size, and neither raises an error) and one more only on a\nphone-sized card (its copy block fills the card).\n',
  `was driven by hand at that size, and neither raises an error) and one more only on a
phone-sized card (its copy block fills the card); of the next 40, four need the viewer at every
card size (their copy block fills a card and hides the ball, the boards, the chess board or the
photograph; each was driven by hand at that size, and none raises an error) and none only on a
phone-sized card.
`
);

fs.writeFileSync(FILE, text);
console.log('README Status edited: three places');
