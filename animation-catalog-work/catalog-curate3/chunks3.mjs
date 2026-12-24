// Splits what is left of each strength slice into small chunks, so that each judge reads a
// short list with a small context (a judge that re-sends a long context on every call is
// slow and expensive under the account's rate limit).
//   node /tmp/catalog-curate3/chunks3.mjs <cat>-<n>[,<cat>-<n>...] [chunk=24] [--write]
// With --write: chunk files chunk3-<cat>-<n>-<k>.txt and a dispatch list chunk3-todo.json
// (one entry per judge to launch). Without: prints the counts only.
import fs from 'node:fs';

const args = process.argv.slice(2);
const write = args.includes('--write');
const rest = args.filter((arg) => arg !== '--write');
const slices = rest[0].split(',');
const size = Number(rest[1] ?? 24);
const dir = '/tmp/catalog-curate3';
const todo = [];
for (const slice of slices) {
  const list = fs.readFileSync(`${dir}/older-${slice}.txt`, 'utf8').trim().split(/\s+/).filter(Boolean);
  const findingsFile = `${dir}/strength3-${slice}.txt`;
  const judged = new Set();
  if (fs.existsSync(findingsFile)) {
    for (const line of fs.readFileSync(findingsFile, 'utf8').split('\n')) {
      const id = line.trim().split(/\s+/)[0];
      if (/^[a-z]+\.[a-z0-9-]+$/.test(id)) judged.add(id);
    }
  }
  const remaining = list.filter((id) => !judged.has(id));
  const chunks = [];
  for (let at = 0; at < remaining.length; at += size) chunks.push(remaining.slice(at, at + size));
  console.log(`${slice.padEnd(14)} list ${String(list.length).padStart(3)}  judged ${String(judged.size).padStart(3)}  left ${String(remaining.length).padStart(3)}  chunks ${chunks.length}`);
  chunks.forEach((chunk, index) => {
    const file = `${dir}/chunk3-${slice}-${index + 1}.txt`;
    if (write) fs.writeFileSync(file, `${chunk.join(' ')}\n`);
    todo.push({ slice, category: slice.slice(0, slice.indexOf('-')), file, ids: chunk.length, findingsFile, familiesFile: `${dir}/families3-${slice}.txt` });
  });
}
if (write) {
  fs.writeFileSync(`${dir}/chunk3-todo.json`, `${JSON.stringify(todo, null, 1)}\n`);
  console.log(`wrote ${todo.length} chunk files and chunk3-todo.json (${todo.reduce((sum, item) => sum + item.ids, 0)} ids)`);
}
