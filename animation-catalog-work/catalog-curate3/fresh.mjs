// Lists wave-9 rows whose passing report is missing, failed, or older than their files.
import fs from 'node:fs';
import path from 'node:path';
const ROOT = '/Users/billyribeiro/clones/animation-catalog';
const backlog = JSON.parse(fs.readFileSync(`${ROOT}/backlog.json`, 'utf8'));
const rows = Object.entries(backlog).flatMap(([category, list]) => list.filter((row) => row.wave === 9).map((row) => row.id));
const bad = [];
for (const id of rows) {
  const file = `${ROOT}/reports/${id}.json`;
  if (!fs.existsSync(file)) { bad.push(`${id}: no report`); continue; }
  const report = JSON.parse(fs.readFileSync(file, 'utf8'));
  const dir = `${ROOT}/patterns/${id.replace('.', '/')}`;
  const edited = Math.max(...fs.readdirSync(dir).filter((name) => !/^(preview|thumb)-\d\.(jpg|png)$/.test(name)).map((name) => fs.statSync(path.join(dir, name)).mtimeMs));
  const at = Date.parse(report.verifiedAt);
  if (!report.ok) bad.push(`${id}: report not ok`);
  else if (edited > at) bad.push(`${id}: edited ${((edited - at) / 1000).toFixed(0)} s after its pass`);
}
console.log(`${rows.length} wave-9 rows; ${bad.length} not fresh`);
for (const line of bad) console.log(`  ${line}`);
