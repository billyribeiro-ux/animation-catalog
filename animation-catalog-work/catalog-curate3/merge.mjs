// Curation round: merges a validated naming file into backlog.json. The first TAKE rows of
// /Users/billyribeiro/clones/animation-catalog-work/catalog-curate3/names-<category>.json that are not in the backlog yet are appended
// with the given wave.
//   node /Users/billyribeiro/clones/animation-catalog-work/catalog-curate3/merge.mjs <category>=<take>[,<category>=<take> ...] [wave=9]
import fs from 'node:fs';

const ROOT = '/Users/billyribeiro/clones/animation-catalog';
const DIR = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3';
const request = process.argv[2] ?? '';
const WAVE = Number(process.argv[3] ?? 9);
const wanted = request.split(',').map((part) => part.split('=')).filter((pair) => pair.length === 2);
if (!wanted.length) throw new Error('name <category>=<take> pairs, for example gl=7,canvas=10');
const file = `${ROOT}/backlog.json`;
const backlog = JSON.parse(fs.readFileSync(file, 'utf8'));
const known = new Set(Object.values(backlog).flat().map((row) => row.id));
const log = [];
for (const [category, takeArg] of wanted) {
  const TAKE = Number(takeArg);
  if (!backlog[category]) throw new Error(`unknown category "${category}"`);
  const rows = JSON.parse(fs.readFileSync(`${DIR}/names-${category}.json`, 'utf8'));
  const fresh = rows.filter((row) => !known.has(row.id));
  if (fresh.length < TAKE) throw new Error(`${category}: only ${fresh.length} unused rows in its naming file, need ${TAKE}`);
  const chosen = fresh.slice(0, TAKE);
  for (const row of chosen) {
    if (!row.id.startsWith(`${category}.`)) throw new Error(`${row.id} is not a ${category} id`);
    known.add(row.id);
  }
  backlog[category].push(...chosen.map(({ id, brief }) => ({ id, brief, wave: WAVE })));
  log.push(`${category} +${TAKE} -> ${backlog[category].length} rows (${fresh.length - TAKE} reserve ideas left)`);
}
fs.writeFileSync(file, JSON.stringify(backlog, null, 2) + '\n');
console.log(`backlog.json now holds ${Object.values(backlog).flat().length} rows`);
for (const line of log) console.log(`  ${line}`);
