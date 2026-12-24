// Lists new rows I have not read yet: wave-8 patterns that pass the gate and whose report is
// newer than my last read of them (read.txt holds "<id> <verifiedAt>" lines).
//   node /tmp/catalog-curate/toread.mjs            ids to read, one per line
//   node /tmp/catalog-curate/toread.mjs --mark <id...>   record a read (uses the report's verifiedAt)
//   node /tmp/catalog-curate/toread.mjs --status   counts
import fs from 'node:fs';

const ROOT = '/Users/billyribeiro/clones/animation-catalog';
const DIR = '/tmp/catalog-curate';
const READ = `${DIR}/read.txt`;
const args = process.argv.slice(2);
const backlog = JSON.parse(fs.readFileSync(`${ROOT}/backlog.json`, 'utf8'));
const reportOf = (id) => {
  try {
    return JSON.parse(fs.readFileSync(`${ROOT}/reports/${id}.json`, 'utf8'));
  } catch {
    return null;
  }
};
const read = new Map(fs.existsSync(READ) ? fs.readFileSync(READ, 'utf8').split('\n').filter(Boolean).map((line) => line.split(' ')) : []);
if (args[0] === '--mark') {
  const lines = [];
  for (const id of args.slice(1)) {
    const report = reportOf(id);
    if (!report?.ok) throw new Error(`${id} has no passing report`);
    lines.push(`${id} ${report.verifiedAt}`);
  }
  fs.appendFileSync(READ, `${lines.join('\n')}\n`);
  console.log(`recorded ${lines.length} reads`);
  process.exit(0);
}
const rows = backlog.gl.length ? Object.entries(backlog).flatMap(([category, list]) => list.map((row) => ({ ...row, category }))) : [];
const fresh = rows.filter((row) => row.wave === 8);
const passing = fresh.filter((row) => reportOf(row.id)?.ok === true);
const pending = passing.filter((row) => read.get(row.id) !== reportOf(row.id).verifiedAt);
const byCategory = {};
for (const row of fresh) byCategory[row.category] = byCategory[row.category] ?? { rows: 0, passing: 0, read: 0 };
for (const row of fresh) byCategory[row.category].rows++;
for (const row of passing) byCategory[row.category].passing++;
for (const row of passing) if (!pending.includes(row)) byCategory[row.category].read++;
if (args[0] === '--status') {
  console.log(`wave 8: ${fresh.length} rows, ${passing.length} passing, ${passing.length - pending.length} read`);
  for (const [category, counts] of Object.entries(byCategory)) console.log(`  ${category.padEnd(11)} ${counts.read} read of ${counts.passing} passing of ${counts.rows}`);
} else {
  console.log(pending.map((row) => row.id).join('\n'));
}
