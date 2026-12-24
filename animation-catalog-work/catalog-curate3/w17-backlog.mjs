// Puts the three rows of wave 17 (the replacements for the cross-category repeats) into backlog.json
// as wave 60 rows, so the gallery's header counts them: the header is drawn from the backlog, and a
// pattern on disk without a backlog row is missing from it (the end-to-end check caught 4,797 of 5,139).
// Idempotent: a row that is already there is left alone.
//   node w17-backlog.mjs
import fs from 'node:fs';
const ROOT = '/Users/billyribeiro/clones/animation-catalog';
const DIR = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3';
const backlogFile = `${ROOT}/backlog.json`;
const backlog = JSON.parse(fs.readFileSync(backlogFile, 'utf8'));
const ids = fs.readFileSync(`${DIR}/w17-ids.txt`, 'utf8').split('\n').map((s) => s.trim()).filter(Boolean);
const files = { image: 'image-29', gl: 'gl-22', canvas: 'canvas-29' };
for (const id of ids) {
  const [category] = id.split('.');
  const line = fs.readFileSync(`${DIR}/assign/${files[category]}.txt`, 'utf8').split('\n').find((l) => l.includes('`' + id + '`'));
  if (!line) throw new Error(`no brief line for ${id}`);
  const brief = line.replace(/^- `[a-z0-9.-]+` — /, '').trim();
  if (!brief) throw new Error(`empty brief for ${id}`);
  const rows = backlog[category];
  if (rows.some((row) => row.id === id)) {
    console.log(`${id}: already in backlog`);
    continue;
  }
  rows.push({ id, brief, wave: 60 });
  console.log(`${id}: added to ${category} (now ${rows.length} rows)`);
}
fs.writeFileSync(backlogFile, `${JSON.stringify(backlog, null, 2)}\n`);
