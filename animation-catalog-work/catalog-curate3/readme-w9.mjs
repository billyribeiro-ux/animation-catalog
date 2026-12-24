// Wave 9 close: exact-match edits of the README's Status section. Each old text must occur exactly once.
//   node readme-w9.mjs
import fs from 'node:fs';

const FILE = '/Users/billyribeiro/clones/animation-catalog/README.md';
let text = fs.readFileSync(FILE, 'utf8');
const swap = (oldText, newText) => {
  const hits = text.split(oldText).length - 1;
  if (hits !== 1) throw new Error(`${hits} hits for: ${oldText.slice(0, 60)}`);
  text = text.replace(oldText, () => newText);
};

swap(
  'By 02:06 UTC on 2026-12-13, 314 had been swapped in over eight\nwaves.',
  'By 05:59 UTC on 2026-12-13, 354 had been swapped in over nine\nwaves.'
);

swap(
  'one; none of them was written.\n',
  `one; none of them was written.
The ninth wave's 40 rows (text 6, pointer 7, scroll 6, transition and gl 6, canvas, image
and ui 3) were swapped in at 05:59 UTC on 2026-12-13, every one good on both reads, and none
was dropped. One row, the cloisonné enamel, stayed pastel through two fix rounds until the
cause was read out of the renderer: a material lit by the scene's environment never reads its
own environment strength, so the fired pools were being whitened by the whole studio room
while every fix turned a setting that nothing read.
`
);

swap(
  'block fills a card and hides the thing to be clicked; each was driven by hand at that size, and\nneither raises an error) and none only on a phone-sized card.\n',
  `block fills a card and hides the thing to be clicked; each was driven by hand at that size, and
neither raises an error) and none only on a phone-sized card; of the next 40, two need the
viewer at every card size (the copy block fills a card and hides the thing to be clicked; each
was driven by hand at that size, and neither raises an error) and one more only on a
phone-sized card (its copy block fills the card).
`
);

fs.writeFileSync(FILE, text);
console.log('README Status edited: three places');
