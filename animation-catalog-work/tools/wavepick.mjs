// Picks the rows of one wave from the craft-swept stock of each category (vet/w12/final-<category>.txt,
// in file order), skipping every row an earlier wave built from this stock has already taken
// (the other vet/w12/w<N>-final.txt files), and writes vet/w12/w<N>-final.txt with the rows grouped
// by category in a fixed order. Leaves the stock files alone; run it again to add rows.
//   node tools/wavepick.mjs <wave> <category>=<n>[,<category>=<n> ...]
import fs from 'node:fs';

const VET = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3/vet/w12';
const ORDER = ['text', 'pointer', 'scroll', 'canvas', 'image', 'ui', 'transition', 'gl'];
const [wave, spec] = process.argv.slice(2);
if (!wave || !spec) throw new Error('usage: wavepick.mjs <wave> <category>=<n>,...');
const wanted = Object.fromEntries(spec.split(',').map((part) => part.split('=')).map(([category, n]) => [category, Number(n)]));
const idOf = (line) => line.split('`')[1];
const linesOf = (file) => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split('\n').filter(Boolean) : []);
const mine = `${VET}/w${wave}-final.txt`;
// Waves 10 and 11 were picked before this stock's waves and their lists sit one folder up.
const taken = new Set(fs.readdirSync(VET)
  .filter((file) => /^w\d+-final\.txt$/.test(file) && file !== `w${wave}-final.txt`)
  .flatMap((file) => linesOf(`${VET}/${file}`).map(idOf))
  .concat(['w10', 'w11'].flatMap((w) => linesOf(`${VET}/../${w}-final.txt`).map(idOf)))
  // An idea dropped by a sweep (twins of a row on disk or of a row in the same list) is not offered again.
  .concat(fs.readdirSync(VET)
    .filter((file) => /^w\d+-drops(-ideas)?\.txt$/.test(file))
    .flatMap((file) => linesOf(`${VET}/${file}`).map((line) => line.split('|')[0].trim()).filter(Boolean))));
const already = new Set(linesOf(mine).map(idOf));
const out = [];
for (const category of ORDER) {
  const stock = linesOf(`${VET}/final-${category}.txt`);
  if (!(category in wanted)) continue;
  let picked = 0;
  for (const line of stock) {
    if (picked >= wanted[category]) break;
    const id = idOf(line);
    if (taken.has(id) || already.has(id)) continue;
    out.push(line);
    already.add(id);
    picked += 1;
  }
  const left = stock.filter((line) => !taken.has(idOf(line)) && !already.has(idOf(line))).length;
  console.log(`${category}: wanted ${wanted[category]}, picked ${picked}; ${left} left in stock for later waves`);
  if (picked < wanted[category]) console.log(`  ${category}: short by ${wanted[category] - picked}`);
}
if (fs.existsSync(mine)) fs.copyFileSync(mine, `${VET}/backup-w${wave}-final-${Date.now()}.txt`);
fs.writeFileSync(mine, out.join('\n') + '\n');
console.log(`w${wave}-final.txt: ${out.length} rows`);
