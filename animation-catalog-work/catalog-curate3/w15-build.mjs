// Wave 15: builds the assign files from vet/w12/w15-final.txt, the rows wavepick.mjs chose from the
// craft-swept stock (final-<category>.txt). `- `id` — brief` each, three rows a file, a category's
// files in the order of PLAN. Safe to run again: a line already in its file is left alone. Nothing is
// dispatched here. The rows already have their backlog rows (wave 60), so there is no --write-backlog.
//   node w15-build.mjs            files and id list only
//   node w15-build.mjs --claim    also set a claim for every row (at dispatch time; a claim goes stale after three hours)
import fs from 'node:fs';

const ROOT = '/Users/billyribeiro/clones/animation-catalog';
const DIR = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3';
const read = (file) => fs.readFileSync(file, 'utf8');
const idOf = (line) => line.split('`')[1];
const linesOf = (file) => read(file).split('\n').filter(Boolean);

const PLAN = {
  text: ['text-35', 'text-36', 'text-37', 'text-38', 'text-39', 'text-40', 'text-41'],
  pointer: ['pointer-31', 'pointer-32', 'pointer-33', 'pointer-34', 'pointer-35', 'pointer-36'],
  scroll: ['scroll-31', 'scroll-32', 'scroll-33', 'scroll-34', 'scroll-35'],
  canvas: ['canvas-19', 'canvas-20', 'canvas-21', 'canvas-22', 'canvas-23'],
  image: ['image-19', 'image-20', 'image-21', 'image-22', 'image-23'],
  ui: ['ui-19', 'ui-20', 'ui-21', 'ui-22', 'ui-23', 'ui-24'],
};
const PER_FILE = 3;

const final = linesOf(`${DIR}/vet/w12/w15-final.txt`);
const rows = final.map((line, i) => {
  const id = idOf(line);
  if (!/^[a-z]+\.[a-z0-9-]+$/.test(id || '')) throw new Error(`line ${i + 1} has no id: ${line.slice(0, 60)}`);
  return { id, line };
});
if (new Set(rows.map((row) => row.id)).size !== rows.length) throw new Error('an id is in the final file twice');

const dropped = new Set(['dropped3.txt', 'dropped-ideas3.txt'].flatMap((name) => linesOf(`${DIR}/${name}`).map((l) => l.split(/\s+/)[1]).filter(Boolean)));
const assignPath = (file) => `${DIR}/assign/${file}.txt`;
const elsewhere = new Map();
for (const file of fs.readdirSync(`${DIR}/assign`).filter((f) => f.endsWith('.txt'))) {
  for (const line of linesOf(assignPath(file.replace(/\.txt$/, '')))) elsewhere.set(idOf(line), file);
}

for (const row of rows) {
  const [category, name] = row.id.split('.');
  if (fs.existsSync(`${ROOT}/patterns/${category}/${name}`)) throw new Error(`on disk: ${row.id}`);
  if (dropped.has(row.id)) throw new Error(`dropped for good: ${row.id}`);
  if (!PLAN[category]) throw new Error(`no files planned for ${row.id}`);
  const planned = PLAN[category].map((f) => `${f}.txt`);
  if (elsewhere.has(row.id) && !planned.includes(elsewhere.get(row.id))) throw new Error(`${row.id} is already in ${elsewhere.get(row.id)}`);
}

const written = [];
for (const [category, files] of Object.entries(PLAN)) {
  const mine = rows.filter((row) => row.id.startsWith(`${category}.`));
  files.forEach((file, i) => {
    const share = mine.slice(i * PER_FILE, (i + 1) * PER_FILE);
    const path = assignPath(file);
    const have = fs.existsSync(path) ? linesOf(path) : [];
    const fresh = share.filter((row) => !have.some((line) => idOf(line) === row.id)).map((row) => row.line);
    if (fresh.length) {
      const before = have.length ? read(path) : '';
      fs.writeFileSync(path, (before === '' || before.endsWith('\n') ? before : before + '\n') + fresh.join('\n') + '\n');
    }
    written.push(`${file}: ${have.length + fresh.length} rows`);
  });
  const extra = mine.length - files.length * PER_FILE;
  if (extra > 0) throw new Error(`${category}: ${mine.length} rows, the plan holds ${files.length * PER_FILE}`);
}

const idFile = `${DIR}/w15-ids.txt`;
if (fs.existsSync(idFile)) fs.copyFileSync(idFile, `${DIR}/backup-w15-ids-before-build.txt`);
fs.writeFileSync(idFile, rows.map((row) => row.id).join('\n') + '\n');
console.log(`w15-ids.txt: ${rows.length} rows; ${written.length} files: ${written.join(', ')}`);

const backlog = JSON.parse(read(`${ROOT}/backlog.json`));
const missing = rows.filter((row) => !(backlog[row.id.split('.')[0]] || []).some((entry) => entry.id === row.id));
console.log(`rows without a backlog row: ${missing.length}${missing.length ? ` (${missing.map((row) => row.id).join(', ')})` : ''}`);

if (process.argv.includes('--claim')) {
  const claimsFile = `${ROOT}/reports/claims.json`;
  const claims = JSON.parse(read(claimsFile));
  const now = Date.now();
  for (const row of rows) claims[row.id] = now;
  fs.writeFileSync(claimsFile, JSON.stringify(claims, null, 2) + '\n');
  console.log(`claims set for ${rows.length} rows at ${new Date(now).toISOString()}`);
}
