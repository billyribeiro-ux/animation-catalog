// Rewrites the namers' small lists from the built catalog: every pattern one line, its id and
// the first words of its summary. Run after every swap, before namers are sent.
//   node tiny5.mjs [category ...]
import fs from 'node:fs';

const ROOT = '/Users/billyribeiro/clones/animation-catalog';
const J4 = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3/j4';
const catalog = JSON.parse(fs.readFileSync(`${ROOT}/catalog.json`, 'utf8'));
const wanted = process.argv.slice(2);
const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 13);
for (const category of ['text', 'pointer', 'scroll', 'canvas', 'image', 'ui', 'transition', 'gl']) {
  if (wanted.length && !wanted.includes(category)) continue;
  const file = `${J4}/${category}.tiny.txt`;
  if (fs.existsSync(file)) {
    fs.mkdirSync(`${J4}/backup-tiny-${stamp}`, { recursive: true });
    fs.copyFileSync(file, `${J4}/backup-tiny-${stamp}/${category}.tiny.txt`);
  }
  const lines = catalog.filter((row) => row.category === category)
    .map((row) => `${row.id} — ${row.summary.split(/\s+/).slice(0, 12).join(' ')}`);
  fs.writeFileSync(file, `${lines.join('\n')}\n`);
  console.log(`${category}: ${lines.length} rows`);
}
