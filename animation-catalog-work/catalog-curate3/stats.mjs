// Counts for the report: how many new rows went back to their author at least once, how many
// reads a row needed, per category.
import fs from 'node:fs';
const backlog = JSON.parse(fs.readFileSync('/Users/billyribeiro/clones/animation-catalog/backlog.json', 'utf8'));
const fresh = new Map(Object.entries(backlog).flatMap(([category, list]) => list.filter((row) => row.wave === 9).map((row) => [row.id, category])));
const history = new Map();
for (const line of fs.readFileSync('/Users/billyribeiro/clones/animation-catalog-work/catalog-curate/newrows.md', 'utf8').split('\n')) {
  const match = line.match(/^([a-z]+\.[a-z0-9-]+) — (best|good|weak|broken|open|nearly)(.*)$/);
  if (!match || !fresh.has(match[1])) continue;
  if (!history.has(match[1])) history.set(match[1], []);
  history.get(match[1]).push(match[2]);
}
const per = {};
let sentBack = 0;
let finalGood = 0;
const stillOpen = [];
for (const [id, states] of history) {
  const category = fresh.get(id);
  per[category] ??= { rows: 0, sentBack: 0, reads: 0 };
  per[category].rows++;
  per[category].reads += states.length;
  const bad = ['weak', 'broken', 'open', 'nearly'];
  if (states.slice(0, -1).some((state) => bad.includes(state)) || states.includes('broken') || (states.length > 1 && bad.includes(states[0]))) {
    per[category].sentBack++;
    sentBack++;
  }
  const last = states[states.length - 1];
  if (last === 'good' || last === 'best') finalGood++;
  else stillOpen.push(`${id} (${last})`);
}
console.log(`rows with a read: ${history.size} of ${fresh.size}; final good or best: ${finalGood}; sent back at least once: ${sentBack}; total reads: ${[...history.values()].reduce((n, s) => n + s.length, 0)}`);
for (const [category, counts] of Object.entries(per)) console.log(`  ${category.padEnd(11)} ${counts.rows} rows, ${counts.sentBack} sent back, ${counts.reads} reads`);
console.log(`still open: ${stillOpen.join(', ') || 'none'}`);
