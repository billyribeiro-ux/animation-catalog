// The last line I wrote for each new row decides its state: best | good | weak | broken | open.
//   node /tmp/catalog-curate/openrows.mjs      ids whose last line is weak, broken or open
//   node /tmp/catalog-curate/openrows.mjs --all   every id with its state
import fs from 'node:fs';

const rows = new Map();
for (const line of fs.readFileSync('/tmp/catalog-curate/newrows.md', 'utf8').split('\n')) {
  const match = line.match(/^([a-z]+\.[a-z0-9-]+) — (best|good|weak|broken|open|nearly)(.*)$/);
  if (match) rows.set(match[1], { state: match[2], note: match[3].trim() });
}
const open = [...rows].filter(([, row]) => ['weak', 'broken', 'open', 'nearly'].includes(row.state));
const counts = {};
for (const row of rows.values()) counts[row.state] = (counts[row.state] ?? 0) + 1;
console.log(`${rows.size} rows rated: ${Object.entries(counts).map(([state, n]) => `${state} ${n}`).join(', ')}`);
if (process.argv.includes('--all')) {
  for (const [id, row] of [...rows].sort()) console.log(`${id} — ${row.state} —${row.note.slice(0, 110)}`);
} else {
  for (const [id, row] of open) console.log(`${id} — ${row.state} —${row.note.slice(0, 110)}`);
}
