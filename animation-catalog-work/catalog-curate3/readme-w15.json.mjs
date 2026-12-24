// The config of readme-w15.mjs, written as a file so the quoting of the long strings is safe.
import fs from 'node:fs';
const cards = [
  'eighteen rows need the viewer at every card size and three only on a phone-sized card (an',
  'electroscope, the hybrid image, a foghorn): in every one a copy block sized for the whole page',
  'takes the card at 391×220, so in nine time rows and one scroll row the drawing sits below the',
  'fold, in five pointer rows the pointer lands on the copy or on nothing, and in three ui rows the',
  'button is out of reach; each was driven by hand at that size, and none raises an error',
].join('\n');
const wave = [
  "The fifteenth wave's 95 rows (text 19, pointer 16, scroll 14, canvas and image 15, ui 16)",
  'were swapped in at 12:57 UTC on 2026-12-19, every one good on both reads. The wave\'s ideas',
  'were swept against the fourteenth wave\'s rows before any author was dispatched: four that',
  'repeated a row were replaced in place. One row was dropped, the log flume: three reads failed',
  'its stills as one picture, at half a percent between the dry flume and the first log and at',
  'two percent again after two fix rounds had framed the flume close, and its place was taken',
  'from the canvas stock. Sixty-four rows passed both reads as written. Twelve were tuned by the',
  'curator before any reader saw them. Nineteen came back from a read, or from the curator\'s own',
  'read, with a defect the gate cannot see: thirteen were cured by one fix round, two by two fix',
  'rounds, two by two tunes, one by a tune and then a fix round, and one, the archery target',
  "whose shafts spell the headline, by two fix rounds and three tunes of the curator's. The",
  "notes the authors read before writing grew by twenty-three from this wave's reads.",
].join('\n');
fs.writeFileSync('/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3/readme-w15.json', JSON.stringify({ time: '12:57', cards, wave }));
console.log(`readme-w15.json written; cards lines: ${cards.split('\n').length}, widest ${Math.max(...cards.split('\n').map((l) => l.length))}`);
