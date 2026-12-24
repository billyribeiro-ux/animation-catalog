// Curation round: claims a category's unwritten rows into assignment files and rewrites the
// dispatch queue /Users/billyribeiro/clones/animation-catalog-work/catalog-curate3/queue.txt (category<TAB>file<TAB>count) from every file
// on disk that has not been dispatched yet (dispatched files are listed in dispatched.txt).
// Lines interleave the categories, so popping from the top keeps the four watchers evenly loaded.
//   node /Users/billyribeiro/clones/animation-catalog-work/catalog-curate3/queue.mjs <category>=<size>[,<size>...] [more categories]
//   node /Users/billyribeiro/clones/animation-catalog-work/catalog-curate3/queue.mjs --rebuild      rebuild the queue only
// Example: node /Users/billyribeiro/clones/animation-catalog-work/catalog-curate3/queue.mjs gl=4,3 canvas=4,3,3
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const ROOT = '/Users/billyribeiro/clones/animation-catalog';
const DIR = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3';
const OUT = `${DIR}/assign`;
const QUEUE = `${DIR}/queue.txt`;
const DISPATCHED = `${DIR}/dispatched.txt`;
const ORDER = ['transition', 'ui', 'image', 'pointer', 'canvas', 'gl', 'scroll', 'text'];
const args = process.argv.slice(2);
const rebuildOnly = args.includes('--rebuild');
const wanted = args.filter((arg) => !arg.startsWith('--')).map((part) => part.split('='));
const idsOf = (file) => [...fs.readFileSync(file, 'utf8').matchAll(/^- `([a-z]+\.[a-z0-9-]+)`/gm)].map((match) => match[1]);
fs.mkdirSync(OUT, { recursive: true });

if (!rebuildOnly) {
  if (!wanted.length) throw new Error('name <category>=<size,size,...>, or pass --rebuild');
  for (const [category, sizes] of wanted) {
    if (!ORDER.includes(category)) throw new Error(`unknown category "${category}"`);
    sizes.split(',').map(Number).forEach((size, index) => {
      const file = `${OUT}/${category}-${index + 1}.txt`;
      if (!fs.existsSync(file)) {
        const text = execFileSync(process.execPath, [`${ROOT}/tools/backlog.mjs`, 'assign', category, String(size), '--all-waves'], { cwd: ROOT, encoding: 'utf8' });
        fs.writeFileSync(file, text);
      }
      const count = idsOf(file).length;
      if (count !== size) throw new Error(`${file}: ${count} patterns, expected ${size}\n${fs.readFileSync(file, 'utf8').slice(0, 300)}`);
    });
  }
}

const dispatched = new Set(fs.existsSync(DISPATCHED) ? fs.readFileSync(DISPATCHED, 'utf8').split('\n').filter(Boolean) : []);
const lines = [];
const listed = [];
for (let round = 0; round < 40; round++) {
  for (const category of ORDER) {
    const file = `${OUT}/${category}-${round + 1}.txt`;
    if (!fs.existsSync(file)) continue;
    const ids = idsOf(file);
    listed.push(...ids);
    if (!dispatched.has(file)) lines.push(`${category}\t${file}\t${ids.length}`);
  }
}
if (new Set(listed).size !== listed.length) throw new Error('a pattern is listed in two assignment files');
fs.writeFileSync(QUEUE, lines.length ? `${lines.join('\n')}\n` : '');
const byCategory = {};
for (const [category, , count] of lines.map((line) => line.split('\t'))) byCategory[category] = (byCategory[category] ?? 0) + Number(count);
console.log(`queue: ${lines.length} files, ${Object.values(byCategory).reduce((a, b) => a + b, 0)} patterns (${Object.entries(byCategory).map(([category, n]) => `${category} ${n}`).join(', ') || 'empty'}); ${dispatched.size} files dispatched`);
