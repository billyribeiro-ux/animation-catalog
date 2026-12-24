// Streetlight: the stills landed on the sputter's full-size pink bloom and then the full amber,
// the same picture in two colours (0.28% apart). The brief's stills are the lamp dark, the first
// strike sputtering pink-white, the amber flood: the row's clock has all three inside one loop
// (dark to 0.6 s, the bright strike from 2.15 s, full amber from 3.9 s).
import fs from 'node:fs';
const FILE = '/Users/billyribeiro/clones/animation-catalog/patterns/ui/streetlight-dusk-flicker-on/pattern.json';
const raw = fs.readFileSync(FILE, 'utf8');
const swap = (a, b) => {
  const n = raw.split(a).length - 1;
  if (n !== 1) throw new Error(`expected once, found ${n}: ${a}`);
  return raw.replace(a, b);
};
const next = swap('"firstMs": 1200', '"firstMs": 250');
const out = swap.call(null, '"stepMs": 1500', '"stepMs": 1880');
const text = raw.replace('"firstMs": 1200', '"firstMs": 250').replace('"stepMs": 1500', '"stepMs": 1880');
JSON.parse(text);
fs.writeFileSync(FILE, text);
console.log('streetlight retimed: frames at 250 / 2130 / 4010 ms');
