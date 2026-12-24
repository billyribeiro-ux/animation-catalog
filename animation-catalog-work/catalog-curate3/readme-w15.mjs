// Wave 15 close: exact-match edits of the README's Status section. Each old text must occur exactly once.
//   node readme-w15.mjs --dry '{"time":"HH:MM","cards":"...","wave":"..."}'   checks the matches, writes nothing
//   node readme-w15.mjs '{"time":"HH:MM","cards":"...","wave":"..."}'          edits the README
// time  the swap time, HH:MM
// cards the card-size sentence for this wave, without the leading "of the next 95, "
// wave  the fifteenth wave's paragraph, one line, without a trailing newline
import fs from 'node:fs';

const FILE = '/Users/billyribeiro/clones/animation-catalog/README.md';
const args = process.argv.slice(2);
const dry = args[0] === '--dry';
const C = JSON.parse((dry ? args[1] : args[0]) || '{}');
for (const key of ['time', 'cards', 'wave']) {
  if (!C[key]) throw new Error(`config lacks ${key}`);
}
if (!/^\d\d:\d\d$/.test(C.time)) throw new Error('time is HH:MM');
const SWAPPED = 579 + 95;

let text = fs.readFileSync(FILE, 'utf8');
const swap = (oldText, newText) => {
  const hits = text.split(oldText).length - 1;
  if (hits !== 1) throw new Error(`${hits} hits for: ${oldText.slice(0, 60)}`);
  text = text.replace(oldText, () => newText);
};

// 1. the running total in the stage 3 paragraph
swap(
  'By 06:17 UTC on 2026-12-19, 579 had been swapped in over fourteen\nwaves.',
  `By ${C.time} UTC on 2026-12-19, ${SWAPPED} had been swapped in over fifteen
waves.`
);

// 2. the wave's paragraph, after the fourteenth wave's
swap(
  "one by two fix rounds, and one by two fix rounds and a tune. The notes the authors read before\nwriting grew by ten from this wave's reads.\n",
  `one by two fix rounds, and one by two fix rounds and a tune. The notes the authors read before
writing grew by ten from this wave's reads.
${C.wave.trim()}
`
);

// 3. the card-size sentence of the wave, at the end of the long sentence
swap(
  'the block and tackle: there the pointer finds no rope); each was driven by hand at that size, and none raises an error\n',
  `the block and tackle: there the pointer finds no rope); each was driven by hand at that size, and none raises an error; of the next 95, ${C.cards.trim()}
`
);

if (dry) {
  console.log('dry run: the three matches are unique; nothing written');
} else {
  fs.writeFileSync(FILE, text);
  console.log('README Status edited: three places');
}
