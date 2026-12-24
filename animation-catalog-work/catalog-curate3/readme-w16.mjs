// Wave 16 close: exact-match edits of the README's Status section. Each old text must occur exactly once.
//   node readme-w16.mjs --dry '{"time":"HH:MM","date":"YYYY-MM-DD","cards":"...","wave":"..."}'   checks the matches, writes nothing
//   node readme-w16.mjs '{"time":"HH:MM","date":"YYYY-MM-DD","cards":"...","wave":"..."}'          edits the README
// time  the swap time, HH:MM
// date  the swap date, YYYY-MM-DD
// cards the card-size sentence for this wave, without the leading "of the next 92, "
// wave  the sixteenth wave's paragraph; its lines joined with \n, without a trailing newline
import fs from 'node:fs';

const FILE = '/Users/billyribeiro/clones/animation-catalog/README.md';
const args = process.argv.slice(2);
const dry = args[0] === '--dry';
const C = JSON.parse((dry ? args[1] : args[0]) || '{}');
for (const key of ['time', 'date', 'cards', 'wave']) {
  if (!C[key]) throw new Error(`config lacks ${key}`);
}
if (!/^\d\d:\d\d$/.test(C.time)) throw new Error('time is HH:MM');
if (!/^\d{4}-\d\d-\d\d$/.test(C.date)) throw new Error('date is YYYY-MM-DD');
const SWAPPED = 674 + 92;

let text = fs.readFileSync(FILE, 'utf8');
const swap = (oldText, newText) => {
  const hits = text.split(oldText).length - 1;
  if (hits !== 1) throw new Error(`${hits} hits for: ${oldText.slice(0, 60)}`);
  text = text.replace(oldText, () => newText);
};

// 1. the running total in the stage 3 paragraph
swap(
  'By 12:57 UTC on 2026-12-19, 674 had been swapped in over fifteen\nwaves.',
  `By ${C.time} UTC on ${C.date}, ${SWAPPED} had been swapped in over sixteen
waves.`
);

// 2. the wave's paragraph, after the fifteenth wave's
swap(
  "notes the authors read before writing grew by twenty-three from this wave's reads.\n",
  `notes the authors read before writing grew by twenty-three from this wave's reads.
${C.wave.trim()}
`
);

// 3. the card-size sentence of the wave, at the end of the long sentence
swap(
  'button is out of reach; each was driven by hand at that size, and none raises an error\n',
  `button is out of reach; each was driven by hand at that size, and none raises an error; of the next 92, ${C.cards.trim()}
`
);

if (dry) {
  console.log('dry run: the three matches are unique; nothing written');
} else {
  fs.writeFileSync(FILE, text);
  console.log('README Status edited: three places');
}
