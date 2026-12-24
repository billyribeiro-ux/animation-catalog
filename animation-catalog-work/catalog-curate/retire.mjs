// Curation close: removes the retired patterns from the catalog and gives three kept
// patterns the canonical id of the twin they beat.
//   node /tmp/catalog-curate/retire.mjs            check only (changes nothing)
//   node /tmp/catalog-curate/retire.mjs --apply    do it
// Reads /tmp/catalog-curate/retire-final.txt (one id per line) and rename.txt (lines
// "<kept id> <new id>", where the new id belongs to a retired pattern). After it: re-gate
// every renamed pattern with tools/verify.mjs, then build and commit.
import fs from 'node:fs';
import path from 'node:path';

const ROOT = '/Users/billyribeiro/clones/animation-catalog';
const DIR = '/tmp/catalog-curate';
const apply = process.argv.includes('--apply');
const lines = (name) => fs.readFileSync(`${DIR}/${name}`, 'utf8').split('\n').map((line) => line.trim()).filter((line) => line && !line.startsWith('#'));
const retire = lines('retire-final.txt');
const renames = lines('rename.txt').map((line) => line.split(/\s+/));
const folderOf = (id) => `${ROOT}/patterns/${id.replace('.', '/')}`;
const reportOf = (id) => `${ROOT}/reports/${id}.json`;
const problems = [];
if (new Set(retire).size !== retire.length) problems.push('retire-final.txt lists an id twice');
for (const [kept, name] of renames) {
  if (!retire.includes(name)) problems.push(`rename ${kept} -> ${name}: ${name} is not in retire-final.txt`);
  if (!fs.existsSync(folderOf(kept))) problems.push(`rename ${kept} -> ${name}: the folder of ${kept} does not exist`);
}
const backlogFile = `${ROOT}/backlog.json`;
const backlog = JSON.parse(fs.readFileSync(backlogFile, 'utf8'));
const claimsFile = `${ROOT}/reports/claims.json`;
const claims = fs.existsSync(claimsFile) ? JSON.parse(fs.readFileSync(claimsFile, 'utf8')) : {};
const findRow = (id) => {
  for (const [category, rows] of Object.entries(backlog)) {
    const position = rows.findIndex((row) => row.id === id);
    if (position !== -1) return { category, position };
  }
  return null;
};
const dropRow = (id) => {
  const at = findRow(id);
  if (!at) {
    problems.push(`${id} has no row in backlog.json`);
    return;
  }
  backlog[at.category].splice(at.position, 1);
  delete claims[id];
};
const removePattern = (id) => {
  if (fs.existsSync(folderOf(id))) fs.rmSync(folderOf(id), { recursive: true, force: true });
  else problems.push(`${id}: no folder at ${folderOf(id)}`);
  fs.rmSync(reportOf(id), { force: true });
  fs.rmSync(`${ROOT}/reports/${id}.png`, { force: true });
};

for (const id of retire) {
  const at = findRow(id);
  if (!at) problems.push(`${id} has no row in backlog.json`);
  else if (at.category !== id.split('.')[0]) problems.push(`${id} sits in the ${at.category} list`);
}
console.log(`${retire.length} to retire, ${renames.length} renames${renames.length ? `: ${renames.map(([kept, name]) => `${kept} -> ${name}`).join(', ')}` : ''}`);
// The end state is checked before anything is touched on disk, not after: 600 rows per category
// and a folder for every row that stays (a renamed row under the folder it comes from).
const after = Object.fromEntries(Object.entries(backlog).map(([category, rows]) => [category, rows.filter((row) => !retire.includes(row.id)).map((row) => ({ ...row, id: renames.find(([kept]) => kept === row.id)?.[1] ?? row.id }))]));
for (const [category, rows] of Object.entries(after)) {
  if (rows.length !== 600) problems.push(`after the swap ${category} would have ${rows.length} rows, expected 600`);
  for (const row of rows) {
    const from = renames.find(([, name]) => name === row.id)?.[0] ?? row.id;
    if (!fs.existsSync(folderOf(from))) problems.push(`${row.id} would stay in ${category} but has no folder (${from})`);
  }
}
console.log(problems.length ? `PROBLEMS\n  ${problems.join('\n  ')}` : 'checks pass');
if (problems.length || !apply) process.exit(problems.length ? 1 : 0);

// 1. every retired pattern goes, including the ones whose name a kept pattern takes over
for (const id of retire) {
  removePattern(id);
  dropRow(id);
}
// 2. the kept winners move into the freed names; their reports are dropped so they are
//    gated again under the new id
for (const [kept, name] of renames) {
  const at = findRow(kept);
  backlog[at.category][at.position] = { ...backlog[at.category][at.position], id: name };
  fs.renameSync(folderOf(kept), folderOf(name));
  fs.rmSync(reportOf(kept), { force: true });
  delete claims[kept];
}
const counts = Object.fromEntries(Object.entries(backlog).map(([category, rows]) => [category, rows.length]));
for (const [category, rows] of Object.entries(backlog)) {
  for (const row of rows) {
    if (!fs.existsSync(folderOf(row.id))) problems.push(`${row.id} is in backlog.json but has no folder`);
  }
  if (rows.length !== 600) problems.push(`${category} has ${rows.length} rows, expected 600`);
}
if (problems.length) {
  console.log(`NOT WRITTEN, backlog.json is unchanged\n  ${problems.join('\n  ')}`);
  process.exit(1);
}
fs.writeFileSync(backlogFile, JSON.stringify(backlog, null, 2) + '\n');
fs.writeFileSync(claimsFile, JSON.stringify(claims, null, 2) + '\n');
console.log(`backlog.json written: ${Object.entries(counts).map(([category, n]) => `${category} ${n}`).join(', ')}`);
