// Wave 10: builds the assign files from the final kept lines of the vetting (vet/w10-final.txt, a line
// `- `id` — brief` each, in the order the rows were ruled), three rows a file, a category's files in
// the order of PLAN. Gives every row its backlog row. Safe to run again: a line already in its file is
// left alone. Nothing is dispatched here.
//   node w10-build.mjs            files and id list only
//   node w10-build.mjs --claim    also set a claim for every row (at dispatch time; a claim goes stale after three hours)
import fs from 'node:fs';

const ROOT = '/Users/billyribeiro/clones/animation-catalog';
const DIR = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3';
const read = (file) => fs.readFileSync(file, 'utf8');
const idOf = (line) => line.split('`')[1];
const briefOf = (line) => line.replace(/^- `[^`]+` — /, '');
const linesOf = (file) => read(file).split('\n').filter(Boolean);

const PLAN = {
  text: ['text-20', 'text-21', 'text-22'],
  pointer: ['pointer-17', 'pointer-18'],
  scroll: ['scroll-16', 'scroll-17', 'scroll-18'],
  canvas: ['canvas-9', 'canvas-10'],
  image: ['image-9', 'image-10'],
  ui: ['ui-10', 'ui-11'],
  transition: ['transition-18'],
  gl: ['gl-19', 'gl-20'],
};
const PER_FILE = 3;

const final = linesOf(`${DIR}/vet/w10-final.txt`);
const rows = final.map((line, i) => {
  const id = idOf(line);
  if (!/^[a-z]+\.[a-z0-9-]+$/.test(id || '')) throw new Error(`line ${i + 1} has no id: ${line.slice(0, 60)}`);
  return { id, brief: briefOf(line), line };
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
    written.push(`${file}: ${Math.max(have.length, 0) + fresh.length} rows`);
  });
  const extra = mine.length - files.length * PER_FILE;
  if (extra > 0) throw new Error(`${category}: ${mine.length} rows, the plan holds ${files.length * PER_FILE}`);
}

const idFile = `${DIR}/w10-ids.txt`;
if (fs.existsSync(idFile)) fs.copyFileSync(idFile, `${DIR}/backup-w10-ids-before-build.txt`);
fs.writeFileSync(idFile, rows.map((row) => row.id).join('\n') + '\n');
console.log(`w10-ids.txt: ${rows.length} rows; ${written.length} files: ${written.join(', ')}`);

const backlogFile = `${ROOT}/backlog.json`;
const backlog = JSON.parse(read(backlogFile));
let added = 0;
let waved = 0;
let updated = 0;
if (process.argv.includes('--write-backlog')) {
  for (const row of rows) {
    const category = row.id.split('.')[0];
    const list = backlog[category] ?? (backlog[category] = []);
    const hit = list.find((entry) => entry.id === row.id);
    if (!hit) {
      list.push({ id: row.id, brief: row.brief, wave: 60 });
      added += 1;
    } else {
      if (hit.wave === undefined) {
        hit.wave = 60;
        waved += 1;
      } else if (hit.wave !== 60) {
        throw new Error(`${row.id} is a wave ${hit.wave} row`);
      }
      if (hit.brief !== row.brief) {
        hit.brief = row.brief;
        updated += 1;
      }
    }
  }
  fs.writeFileSync(backlogFile, JSON.stringify(backlog, null, 2) + '\n');
}
const missing = rows.filter((row) => !(backlog[row.id.split('.')[0]] || []).some((entry) => entry.id === row.id));
console.log(`backlog rows added ${added}, given their wave ${waved}, briefs updated ${updated}; still without a row: ${missing.length}${missing.length ? ` (${missing.map((row) => row.id).join(', ')})` : ''}`);

if (process.argv.includes('--claim')) {
  const claimsFile = `${ROOT}/reports/claims.json`;
  const claims = JSON.parse(read(claimsFile));
  const now = Date.now();
  for (const row of rows) claims[row.id] = now;
  fs.writeFileSync(claimsFile, JSON.stringify(claims, null, 2) + '\n');
  console.log(`claims set for ${rows.length} rows at ${new Date(now).toISOString()}`);
}
