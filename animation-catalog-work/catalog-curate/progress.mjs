// Curation round: per assignment file already dispatched, how many patterns are written and
// how many pass the gate.
//   node /tmp/catalog-curate/progress.mjs [finished-file ...]   (names of files whose author reported)
import fs from 'node:fs';

const ROOT = '/Users/billyribeiro/clones/animation-catalog';
const DIR = '/tmp/catalog-curate';
const idsOf = (file) => [...fs.readFileSync(file, 'utf8').matchAll(/^- `([a-z]+\.[a-z0-9-]+)`/gm)].map((match) => match[1]);
const reportOf = (id) => {
  try {
    return JSON.parse(fs.readFileSync(`${ROOT}/reports/${id}.json`, 'utf8'));
  } catch {
    return null;
  }
};
const dispatched = fs.existsSync(`${DIR}/dispatched.txt`) ? fs.readFileSync(`${DIR}/dispatched.txt`, 'utf8').split('\n').filter(Boolean) : [];
const finished = new Set(process.argv.slice(2));
const rows = [];
for (const file of dispatched) {
  const ids = idsOf(file);
  const written = ids.filter((id) => fs.existsSync(`${ROOT}/patterns/${id.replace('.', '/')}/pattern.json`));
  const passing = written.filter((id) => reportOf(id)?.ok === true);
  const stuck = written.filter((id) => reportOf(id)?.ok !== true).map((id) => `${id} (${(reportOf(id)?.problems ?? ['no report']).join('; ').slice(0, 80)})`);
  rows.push({ name: file.split('/').pop(), ids: ids.length, written: written.length, passing: passing.length, stuck, done: finished.has(file) || finished.has(file.split('/').pop()) });
}
const [active, reported] = [rows.filter((row) => !row.done), rows.filter((row) => row.done)];
const total = (list) => list.reduce((sum, row) => sum + row.ids, 0);
const pass = (list) => list.reduce((sum, row) => sum + row.passing, 0);
console.log(`authors still running: ${active.length} (${total(active)} patterns); reported: ${reported.length} (${pass(reported)} of ${total(reported)} passing)`);
for (const row of active) console.log(`  ${row.name.padEnd(20)} ${row.passing} of ${row.ids} passing, ${row.written} written`);
for (const row of reported) {
  const stuck = row.stuck.filter((line) => !line.includes('written by hand'));
  if (stuck.length) console.log(`  reported ${row.name.padEnd(20)} ${row.passing} of ${row.ids} passing`);
  for (const line of stuck) console.log(`    ORPHAN ${line}`);
}
const queue = fs.existsSync(`${DIR}/queue.txt`) ? fs.readFileSync(`${DIR}/queue.txt`, 'utf8').split('\n').filter(Boolean) : [];
console.log(`queue: ${queue.length} files, ${queue.reduce((sum, line) => sum + Number(line.split('\t')[2]), 0)} patterns`);
