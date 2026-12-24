// Wave 16's sweep finished after memory-update-w14.mjs was written: two exact swaps bring its text up to date.
import fs from 'node:fs';
const FILE = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3/memory-update-w14.mjs';
let s = fs.readFileSync(FILE, 'utf8');
const swaps = [
  [
    '**Wave 16 still needs its own sweep before it is built** (against the disk and wave 15\'s assign files: its list was compared only from wave 15\'s side), then ',
    "**Wave 16's list was swept too** (reports vet/w16-sweep-a.txt and vet/w16-sweep-b.txt next to wave 15's; one drop in vet/w12/w16-drops.txt: ui.boiler-safety-valve-steam-lift, a twin of the Bourdon gauge of wave 14 once that row was on disk; its replacement ui.geiger-click-rate-climb was read against its neighbours and swapped in by node), so wave 16 needs only its build when wave 15 closes: ",
  ],
  [
    '**Costs:** authors 1.4M to 3.2M a file',
    "**A top-up by wavepick goes into a scratch wave number and the lines are swapped in by node:** run on the real wave number it rewrites the list with only the rows asked for (a backup taken a minute earlier restored it). **A twin of a row written in the same session shows only once that row is on disk** (a boiler safety valve beside the Bourdon gauge), so every list is swept again at its own turn. **Sweep costs:** wave 15 2.87M and 4.60M for its two halves and 0.95M for four replacement rows; wave 16 2.90M and 2.33M. **Costs:** authors 1.4M to 3.2M a file",
  ],
];
for (const [a, b] of swaps) {
  const hits = s.split(a).length - 1;
  if (hits !== 1) throw new Error(`${hits} hits for: ${a.slice(0, 60)}`);
  s = s.replace(a, () => b);
}
fs.writeFileSync(FILE, s);
console.log('memory script brought up to date: two swaps');
