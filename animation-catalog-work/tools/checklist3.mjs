// Stage 3: writes the checklist of the replacement run from the files on disk, so that what is
// left never depends on anybody's memory. For every category it lists each wave 60 row of
// backlog.json as one of three states:
//   [x] judged good by an independent reviewer and by the lead (good3.txt)
//   [~] assigned to an author (assign/<category>-<n>.txt), still in authoring, fix or review
//   [ ] not assigned yet
// Dropped rows (dropped3.txt) are counted and listed as dropped, never as in work. Old patterns
// retired so far are counted from retired3.txt against the retire lists (retire3-<category>.txt).
//   node checklist3.mjs        writes catalog-curate3/CHECKLIST.md and prints the summary
import fs from 'node:fs';
import path from 'node:path';

const ROOT = '/Users/billyribeiro/clones/animation-catalog';
const WORK = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3';
const read = (name) => (fs.existsSync(path.join(WORK, name)) ? fs.readFileSync(path.join(WORK, name), 'utf8') : '');
const lines = (text) => text.split('\n').map((line) => line.trim()).filter(Boolean);
const idIn = (line) => line.match(/([a-z]+\.[a-z0-9.-]+)/)?.[1];
// A log line is "<time> <id> <reason>" or, for retired3.txt, "<time> <category:><id> <id> …": the
// ids are the whole words shaped like one (a "category:" prefix taken off), so a file name in a
// reason ("main.js") is never taken for them.
const idTokens = (line) => line.split(/\s+/).map((word) => word.replace(/^[a-z]+:/, '')).filter((word) => /^[a-z]+\.[a-z0-9.-]+$/.test(word));
const backlog = JSON.parse(fs.readFileSync(`${ROOT}/backlog.json`, 'utf8'));
const good = new Set(lines(read('good3.txt')));
const dropped = lines(read('dropped3.txt'));
// The first id a dropped line names is the row that was dropped; its reason may name others.
const droppedIds = new Set(dropped.map((line) => line.split(/\s+/).find((word) => /^[a-z]+\.[a-z0-9.-]+$/.test(word))).filter(Boolean));
const assigned = new Map();
for (const file of fs.readdirSync(path.join(WORK, 'assign')).filter((name) => name.endsWith('.txt')).sort()) {
  for (const id of lines(fs.readFileSync(path.join(WORK, 'assign', file), 'utf8')).map(idIn).filter(Boolean)) {
    if (assigned.has(id)) throw new Error(`${id} is in ${assigned.get(id)} and in ${file}`);
    assigned.set(id, file.replace('.txt', ''));
  }
}
const reportOf = (id) => {
  const file = `${ROOT}/reports/${id}.json`;
  if (!fs.existsSync(file)) return 'no gate report yet';
  const report = JSON.parse(fs.readFileSync(file, 'utf8'));
  return report.ok ? 'gate passed, not judged' : 'gate failing';
};
const categories = Object.keys(backlog).filter((category) => backlog[category].some((row) => row.wave === 60));
const wrap = (ids) => {
  const out = [];
  let line = '    ';
  for (const id of ids) {
    if (line.length + id.length + 2 > 118) {
      out.push(line.trimEnd());
      line = '    ';
    }
    line += `${id}, `;
  }
  if (line.trim()) out.push(line.trimEnd().replace(/,$/, ''));
  return out;
};
const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
const summary = ['| category | to replace | good | assigned, not judged | unassigned | dropped | retired so far |', '|---|---|---|---|---|---|---|'];
const body = [];
for (const category of categories) {
  const rows = backlog[category].filter((row) => row.wave === 60);
  const done = rows.filter((row) => good.has(row.id));
  const open = rows.filter((row) => !good.has(row.id) && assigned.has(row.id) && !droppedIds.has(row.id));
  const goneRows = rows.filter((row) => droppedIds.has(row.id));
  const waiting = rows.filter((row) => !good.has(row.id) && !assigned.has(row.id)).map((row) => row.id);
  const gone = dropped.flatMap(idTokens).filter((id) => id.startsWith(`${category}.`)).length;
  const toReplace = lines(read(`retire3-${category}.txt`)).length;
  const retired = lines(read('retired3.txt')).flatMap(idTokens).filter((id) => id.startsWith(`${category}.`)).length;
  summary.push(`| ${category} | ${toReplace} | ${done.length} | ${open.length} | ${waiting.length} | ${gone} | ${retired} |`);
  body.push(`## ${category} (${toReplace} to replace: ${done.length} good, ${open.length} in work, ${waiting.length} unassigned, ${gone} dropped, ${retired} old ones retired)`, '');
  for (const row of done) body.push(`- [x] ${row.id}`);
  for (const row of open) body.push(`- [~] ${row.id} — ${assigned.get(row.id)}; ${reportOf(row.id)}`);
  for (const row of goneRows) body.push(`- [ ] dropped: ${row.id} (its place was taken by another idea)`);
  if (waiting.length) body.push('- [ ] unassigned, in backlog order:', ...wrap(waiting));
  body.push('');
}
const total = (at) => categories.reduce((sum, category) => sum + Number(summary.find((line) => line.startsWith(`| ${category} |`))?.split('|')[at + 1]), 0);
const text = [
  `# Stage 3: replacing ${total(1)} older patterns with new ones (wave 60). Generated ${now} UTC by tools/checklist3.mjs`,
  '',
  'Regenerate with `node /Users/billyribeiro/clones/animation-catalog-work/tools/checklist3.mjs`; edit nothing in this file.',
  'A row is good only when an independent reviewer and the lead both passed its three frames (good3.txt).',
  'Whole-wave rule: the next wave starts when the current one is done and verified, swapped (retire3.mjs) and committed.',
  'Per wave: authors, my read at full size, an independent reviewer (reviewids5.mjs), pair sheets (pairrule5.mjs), fixes',
  '(FIX5-PROMPT.md), then drop3.mjs for what will not make it, retire3.mjs, build, health, commit on main.',
  '',
  `Good so far ${total(2)} of ${total(1)} to replace; old ones retired ${total(6)}.`,
  ...(total(1) === total(2) && total(1) === total(6) && total(3) === 0 ? ['', 'The stage is finished: every old pattern of the retire lists is retired and every place is taken by a row that is good on both reads.'] : []),
  '',
  '## Summary',
  '',
  ...summary,
  '',
  ...body,
].join('\n');
fs.writeFileSync(path.join(WORK, 'CHECKLIST.md'), text);
console.log(`good ${total(2)} of ${total(1)}; retired ${total(6)}`);
for (const category of categories) console.log(summary.find((line) => line.startsWith(`| ${category} |`)).split('|').slice(1, -1).map((cell) => cell.trim()).join(' / '));
