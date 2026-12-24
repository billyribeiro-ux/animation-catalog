// My own mechanism check on new names: for every new id, the existing patterns in OTHER
// categories whose id shares at least two content words with it (after a stop list), so a
// collision of idea that text similarity misses can be read by eye.
//   node /Users/billyribeiro/clones/animation-catalog-work/catalog-curate3/keyword3.mjs <category> [minShared=2]
import fs from 'node:fs';
const [category, minArg] = process.argv.slice(2);
const min = Number(minArg ?? 2);
const STOP = new Set('canvas gl scroll text image transition ui pointer reveal effect animation animated 2d 3d the a an of on in to with and for from into over under out up down by'.split(' '));
const words = (id) => id.split('.')[1].split('-').filter((word) => word.length > 2 && !STOP.has(word));
const catalog = JSON.parse(fs.readFileSync('/Users/billyribeiro/clones/animation-catalog/catalog.json', 'utf8'));
const rows = JSON.parse(fs.readFileSync(`/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3/names-${category}.json`, 'utf8'));
const index = new Map();
for (const pattern of catalog) {
  if (pattern.category === category) continue;
  for (const word of words(pattern.id)) {
    if (!index.has(word)) index.set(word, []);
    index.get(word).push(pattern);
  }
}
let hits = 0;
for (const row of rows) {
  const mine = new Set(words(row.id));
  const shared = new Map();
  for (const word of mine) for (const pattern of index.get(word) ?? []) shared.set(pattern.id, (shared.get(pattern.id) ?? 0) + 1);
  const found = [...shared].filter(([, count]) => count >= min).sort((a, b) => b[1] - a[1]);
  if (found.length) {
    hits++;
    console.log(`${row.id}  <->  ${found.map(([id, count]) => `${id} (${count})`).join(', ')}`);
  }
}
console.log(`${rows.length} new ${category} names, ${hits} with an existing pattern of another category sharing ${min} or more id words`);
