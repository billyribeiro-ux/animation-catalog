// Writes the catalog's card-size.json from the results of the card-size run: the patterns
// that did not run inside a card's live frame. The gallery plays those at full size.
//   node /tmp/catalog-curate3/cardsize3.mjs <label> [--write]
// label is the run's, e.g. 391x220-dpr1 (files cardsmoke-<label>*.jsonl are read together; a
// later file's row for a pattern replaces an earlier one's, so the plain run is read first and
// the same-origin re-probes after it, whatever order the directory lists them in).
import fs from 'node:fs';

const [label, flag] = process.argv.slice(2);
if (!label) {
  console.error('usage: cardsize3.mjs <label> [--write]');
  process.exit(2);
}
const dir = '/tmp/catalog-curate3';
const files = fs.readdirSync(dir).filter((name) => name.startsWith(`cardsmoke-${label}`) && name.endsWith('.jsonl'))
  .sort((a, b) => Number(a.includes('-sameorigin')) - Number(b.includes('-sameorigin')) || a.localeCompare(b));
const latest = new Map();
for (const file of files) {
  for (const line of fs.readFileSync(`${dir}/${file}`, 'utf8').split('\n').filter(Boolean)) {
    const row = JSON.parse(line);
    latest.set(row.id, row);
  }
}
const rows = [...latest.values()].sort((a, b) => a.id.localeCompare(b.id));
const failures = rows.filter((row) => !row.ok);
const out = {
  size: label,
  note: 'Patterns that did not paint, move or answer their interaction inside a gallery card\'s live frame at this size, when every pattern was tried there with the gate\'s own driving. The gallery plays these at full size (1280×720) instead. Re-run the check after fixing one and regenerate this file.',
  checkedAt: new Date().toISOString(),
  tried: rows.length,
  failures: failures.map((row) => row.id),
};
console.log(`${files.length} file(s), ${rows.length} patterns tried at ${label}, ${failures.length} did not run at card size`);
const kinds = new Map();
for (const row of failures) for (const problem of row.problems) {
  const kind = problem.replace(/\(.*$/, '').replace(/:.*$/, '').replace(/coverage [\d.]+/g, 'coverage N').replace(/Radius value [-\d.]+/g, 'Radius value N').slice(0, 80);
  kinds.set(kind, (kinds.get(kind) ?? 0) + 1);
}
for (const [kind, count] of [...kinds].sort((a, b) => b[1] - a[1])) console.log(`${String(count).padStart(4)}  ${kind}`);
if (flag === '--write') {
  if (rows.length < 4800) console.log(`not written: only ${rows.length} of 4800 patterns have been tried (pass --write with a complete run)`);
  else {
    fs.writeFileSync('/Users/billyribeiro/clones/animation-catalog/card-size.json', `${JSON.stringify(out, null, 2)}\n`);
    console.log('wrote card-size.json');
  }
}
