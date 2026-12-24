// Builds the craft-sweep file of a category from its vet chunks: every kept line in chunk order,
// then every doubtful line (a candidate that is neither kept nor dropped in its report), so one
// agent can rule the doubtfuls and the twins among the keeps in a single pass.
//   node sweep12.mjs <category ...>        writes vet/w12/sweep-<category>.txt and prints counts
import fs from 'node:fs';
import path from 'node:path';

const VET = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3/vet';
const idOf = (line) => (line.match(/`([a-z]+\.[a-z0-9-]+)`/) || [])[1];
const idsIn = (text) => [...text.matchAll(/`?([a-z]+\.[a-z0-9-]+)`?/g)].map((match) => match[1]);

for (const category of process.argv.slice(2)) {
  const chunks = fs.readdirSync(VET)
    .map((file) => (file.match(new RegExp(`^w[0-9]+-report-${category}-(\\d+)\\.txt$`)) || [])[1])
    .filter(Boolean)
    .map(Number)
    .sort((a, b) => a - b);
  const cands = new Map();
  for (const n of chunks) {
    for (const line of fs.readFileSync(path.join(VET, 'w12', `cands-${category}-${n}.txt`), 'utf8').split('\n')) {
      const id = idOf(line);
      if (id) cands.set(id, line);
    }
  }
  const kept = new Set();
  const dropped = new Set();
  for (const n of chunks) {
    const keptFile = path.join(VET, 'w12', `kept-${category}-${n}.txt`);
    if (fs.existsSync(keptFile)) for (const line of fs.readFileSync(keptFile, 'utf8').split('\n')) { const id = idOf(line); if (id) kept.add(id); }
    const report = fs.readFileSync(path.join(VET, `w12-report-${category}-${n}.txt`), 'utf8');
    const start = report.search(/\n\s*(?:[-*]\s*)?dropped:/);
    const end = report.search(/\n\s*(?:[-*]\s*)?doubtful:/);
    if (start >= 0) for (const id of idsIn(report.slice(start, end > start ? end : undefined))) dropped.add(id);
  }
  const doubtful = [...cands.keys()].filter((id) => !kept.has(id) && !dropped.has(id));
  const out = [
    ...[...kept].map((id) => cands.get(id)),
    '',
    '# doubtful: rule each of these keep or drop before the twin pass',
    ...doubtful.map((id) => cands.get(id)),
  ].filter(Boolean);
  const file = path.join(VET, 'w12', `sweep-${category}.txt`);
  fs.writeFileSync(file, `${out.join('\n')}\n`);
  console.log(`${category}: ${chunks.length} chunks, ${cands.size} candidates, kept ${kept.size}, dropped ${dropped.size}, doubtful ${doubtful.length} -> ${path.basename(file)}`);
}
