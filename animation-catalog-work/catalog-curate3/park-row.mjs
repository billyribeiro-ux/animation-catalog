// Parks one built pattern that passed both reads but has no weak row to stand in for: moves its
// folder out of the catalog, drops its gate report and its backlog row, notes it in parked3.txt.
//   node park-row.mjs <id>
import fs from 'node:fs';
import path from 'node:path';
const ROOT = '/Users/billyribeiro/clones/animation-catalog';
const WORK = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3';
const id = process.argv[2];
if (!id || !/^[a-z]+\.[a-z0-9-]+$/.test(id)) throw new Error('usage: node park-row.mjs <category>.<name>');
const from = path.join(ROOT, 'patterns', ...id.split('.'));
const to = path.join(WORK, 'parked', id);
if (!fs.existsSync(from)) throw new Error(`not on disk: ${from}`);
if (fs.existsSync(to)) throw new Error(`already parked: ${to}`);
fs.mkdirSync(path.dirname(to), { recursive: true });
fs.renameSync(from, to);
const report = path.join(ROOT, 'reports', `${id}.json`);
if (fs.existsSync(report)) fs.rmSync(report);
const backlogFile = path.join(ROOT, 'backlog.json');
const backlog = JSON.parse(fs.readFileSync(backlogFile, 'utf8'));
const [category] = id.split('.');
const before = backlog[category].length;
backlog[category] = backlog[category].filter((row) => row.id !== id);
if (backlog[category].length !== before - 1) throw new Error(`backlog rows for ${id}: ${before - backlog[category].length}`);
fs.writeFileSync(backlogFile, `${JSON.stringify(backlog, null, 2)}\n`);
fs.appendFileSync(`${WORK}/parked3.txt`, `${new Date().toISOString()} ${id} parked/${id}\n`);
console.log(`parked ${id}: folder moved, report removed, backlog ${category} ${before} -> ${backlog[category].length}`);
