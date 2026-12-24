// Stage 3: drops a never-written idea for good, so pick3.mjs stops offering it. pick3 flags an
// idea only while it sits in backlog.json, so an idea dropped from the backlog (drop3.mjs) or
// never merged comes back as clean on the next pick. This removes the id from
// names-<category>.json and the three lens files j4/n-<category>-<a|b|c>.json and appends a line
// to catalog-curate3/dropped-ideas3.txt. An idea that is on disk or in backlog.json is refused:
// those go through tools/drop3.mjs first.
//   node dropidea3.mjs <id> -- "<reason>"
import fs from 'node:fs';

const ROOT = '/Users/billyribeiro/clones/animation-catalog';
const DIR = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3';
const [id, dash, ...reason] = process.argv.slice(2);
if (!id || !/^[a-z]+\.[a-z0-9-]+$/.test(id) || dash !== '--' || !reason.length) {
  console.error('node dropidea3.mjs <id> -- "<reason>"');
  process.exit(2);
}
const [category] = id.split('.');
if (fs.existsSync(`${ROOT}/patterns/${id.replace('.', '/')}/pattern.json`)) throw new Error(`${id} is on disk: use tools/drop3.mjs`);
const backlog = JSON.parse(fs.readFileSync(`${ROOT}/backlog.json`, 'utf8'));
if (Object.values(backlog).some((rows) => rows.some((row) => row.id === id))) throw new Error(`${id} is in backlog.json: use tools/drop3.mjs`);

const backup = `${DIR}/backup-names-latest`;
fs.mkdirSync(backup, { recursive: true });
let removed = 0;
for (const rel of [`names-${category}.json`, ...['a', 'b', 'c'].map((lens) => `j4/n-${category}-${lens}.json`)]) {
  const file = `${DIR}/${rel}`;
  if (!fs.existsSync(file)) continue;
  const rows = JSON.parse(fs.readFileSync(file, 'utf8'));
  const keep = rows.filter((row) => row.id !== id);
  if (keep.length === rows.length) continue;
  fs.copyFileSync(file, `${backup}/${rel.replaceAll('/', '__')}`);
  fs.writeFileSync(file, JSON.stringify(keep, null, 2) + '\n');
  removed += rows.length - keep.length;
}
if (!removed) throw new Error(`${id} is in none of the ${category} idea files`);
const line = `${new Date().toISOString()} ${id} ${reason.join(' ')}\n`;
fs.appendFileSync(`${DIR}/dropped-ideas3.txt`, line);
console.log(`${id}: removed from ${removed} idea file(s)`);
