// Progress and verdicts of the stage 3 strength judges.
//   node /tmp/catalog-curate3/tally3.mjs            counts per slice, then every filler and duplicate line
//   node /tmp/catalog-curate3/tally3.mjs --brief    counts only
//   node /tmp/catalog-curate3/tally3.mjs --best <category>   the "best" lines of a category
import fs from 'node:fs';
const DIR = '/tmp/catalog-curate3';
const args = process.argv.slice(2);
const brief = args.includes('--brief');
const bestOf = args.includes('--best') ? args[args.indexOf('--best') + 1] : null;
const ID = /^[a-z]+\.[a-z0-9-]+$/;
const rows = new Map(); // id -> { grade, note, slice, dup }
const slices = [];
for (const name of fs.readdirSync(DIR).sort()) {
  const match = /^strength3-([a-z]+)-(\d)\.txt$/.exec(name);
  if (!match) continue;
  const [, cat, n] = match;
  const expected = fs.readFileSync(`${DIR}/older-${cat}-${n}.txt`, 'utf8').trim().split(/\s+/).filter(Boolean);
  const lines = fs.readFileSync(`${DIR}/${name}`, 'utf8').split('\n').map((line) => line.trim()).filter(Boolean);
  const count = { best: 0, good: 0, filler: 0, dup: 0, other: 0 };
  const seen = new Set();
  for (const line of lines) {
    if (line.startsWith('family:')) continue; // a family line a judge wrote into its findings file
    const parts = line.split(/\s+[—–]\s+|\s+-\s+|:\s+/);
    const id = parts[0];
    if (!ID.test(id)) { count.other++; continue; }
    const verdict = parts.slice(1).join(' — ');
    const dup = /duplicate of\s+([a-z]+\.[a-z0-9-]+)/.exec(verdict);
    const grade = dup ? 'dup' : /filler/.test(verdict) ? 'filler' : /best/.test(verdict) ? 'best' : /good/.test(verdict) ? 'good' : 'other';
    count[grade]++;
    seen.add(id);
    if (!rows.has(id)) rows.set(id, { id, cat, slice: `${cat}-${n}`, grade, note: verdict, dup: dup ? dup[1] : null });
    else if (grade === 'dup') Object.assign(rows.get(id), { grade: 'dup', dup: dup[1], note: verdict });
  }
  const missing = expected.filter((id) => !seen.has(id));
  slices.push({ name: `${cat}-${n}`, expected: expected.length, judged: seen.size, ...count, missing });
}
let all = { best: 0, good: 0, filler: 0, dup: 0, other: 0 };
for (const s of slices) {
  for (const key of Object.keys(all)) all[key] += s[key];
  console.log(`${s.name.padEnd(14)} judged ${String(s.judged).padStart(3)}/${s.expected}  best ${String(s.best).padStart(2)}  good ${String(s.good).padStart(3)}  filler ${String(s.filler).padStart(2)}  dup ${String(s.dup).padStart(2)}${s.other ? `  unparsed ${s.other}` : ''}${s.judged < s.expected ? `  (not yet: ${s.missing.length})` : ''}`);
}
console.log(`total judged ${slices.reduce((sum, s) => sum + s.judged, 0)} of ${slices.reduce((sum, s) => sum + s.expected, 0)}: best ${all.best}, good ${all.good}, filler ${all.filler}, duplicate ${all.dup}${all.other ? `, unparsed ${all.other}` : ''}`);
const families = fs.readdirSync(DIR).filter((name) => /^(families|strength)3-/.test(name)).reduce((sum, name) => sum + fs.readFileSync(`${DIR}/${name}`, 'utf8').split('\n').filter((line) => line.trim().startsWith('family:')).length, 0);
console.log(`family lines: ${families}`);
if (bestOf) for (const row of rows.values()) if (row.cat === bestOf && row.grade === 'best') console.log(`  ${row.id} — ${row.note}`);
if (brief) process.exit(0);
console.log('\nfiller:');
for (const row of rows.values()) if (row.grade === 'filler') console.log(`  [${row.slice}] ${row.id} — ${row.note}`);
console.log('\nduplicate:');
for (const row of rows.values()) if (row.grade === 'dup') console.log(`  [${row.slice}] ${row.id} — ${row.note}`);
if (rows.size && [...rows.values()].some((row) => row.grade === 'other')) {
  console.log('\nunparsed:');
  for (const row of rows.values()) if (row.grade === 'other') console.log(`  [${row.slice}] ${row.id} — ${row.note}`);
}
