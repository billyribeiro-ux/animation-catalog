// Validates a naming file of the curation round before its rows go into backlog.json.
//   node /Users/billyribeiro/clones/animation-catalog-work/catalog-curate3/validate.mjs <category> [minCount]
// Checks: shape, ASCII kebab id, unique, not in backlog.json, brief length; then near-copies of
// existing ids (word overlap after dropping library words) and briefs that read like an existing
// summary or like another new brief.
import fs from 'node:fs';

const ROOT = '/Users/billyribeiro/clones/animation-catalog';
const [category, minArg = '1'] = process.argv.slice(2);
const MIN = Number(minArg);
const backlog = JSON.parse(fs.readFileSync(`${ROOT}/backlog.json`, 'utf8'));
const catalog = JSON.parse(fs.readFileSync(`${ROOT}/catalog.json`, 'utf8'));
if (!backlog[category]) {
  console.error(`unknown category "${category}"`);
  process.exit(2);
}
const file = `/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3/names-${category}.json`;
let rows;
try {
  rows = JSON.parse(fs.readFileSync(file, 'utf8'));
} catch (error) {
  console.error(`cannot read ${file}: ${error.message}`);
  process.exit(1);
}
const LIBRARY = new Set(['shader', 'three', 'canvas', 'gpu', 'css', 'webgl', 'gl', 'svg', 'dom', 'gsap', 'instanced', 'powered', 'based']);
const nameWords = (id) => id.split('.').pop().split('-').filter((w) => !LIBRARY.has(w));
const STOP = new Set('with that this from into over under while when each their they them then than about across after before behind below above through during within without against between among because where which would should could onto upon along toward towards round around your its have been will would also more most very'.split(' '));
const textWords = (text) => new Set((text.toLowerCase().match(/[a-z][a-z]{3,}/g) || []).filter((w) => !STOP.has(w)));
const existing = new Map(Object.values(backlog).flat().map((row) => [row.id, row.brief]));
const sameCategory = backlog[category].filter((row) => existing.has(row.id));
const existingNames = sameCategory.map((row) => ({ id: row.id, words: new Set(nameWords(row.id)) }));
const summaries = new Map(catalog.filter((p) => p.category === category).map((p) => [p.id, textWords(`${p.summary} ${(p.tags || []).join(' ')}`)]));
const jaccard = (a, b) => {
  let inter = 0;
  for (const w of a) if (b.has(w)) inter++;
  return inter / (a.size + b.size - inter || 1);
};
const problems = [];
const notes = [];
const seen = new Set();
rows.forEach((row, index) => {
  const at = `[${index}]`;
  if (!row || typeof row !== 'object' || Array.isArray(row)) return problems.push(`${at}: not an object`);
  const id = String(row.id ?? '');
  if (!new RegExp(`^${category}\\.[a-z0-9]+(?:-[a-z0-9]+)*$`).test(id)) problems.push(`${at}: id "${id}" is not ${category}.<ascii-kebab-case>`);
  if (existing.has(id)) problems.push(`${at}: "${id}" already exists in backlog.json`);
  if (seen.has(id)) problems.push(`${at}: "${id}" appears twice in this file`);
  seen.add(id);
  const brief = String(row.brief ?? '').trim();
  const words = brief.split(/\s+/).filter(Boolean).length;
  if (words < 14 || brief.length > 260) problems.push(`${at}: brief of "${id}" has ${words} words and ${brief.length} characters (want at least 14 words, at most 260 characters)`);
  if (Object.keys(row).some((key) => !['id', 'brief'].includes(key))) problems.push(`${at}: "${id}" has keys other than id and brief`);
  const mine = new Set(nameWords(id));
  for (const other of existingNames) {
    const sim = jaccard(mine, other.words);
    if (sim >= 0.5) notes.push(`${at}: "${id}" reads like the existing id "${other.id}" (name overlap ${sim.toFixed(2)})`);
  }
  const briefWords = textWords(brief);
  for (const [otherId, otherWords] of summaries) {
    const sim = jaccard(briefWords, otherWords);
    if (sim >= 0.34) notes.push(`${at}: brief of "${id}" reads like the existing pattern "${otherId}" (text overlap ${sim.toFixed(2)})`);
  }
});
for (let i = 0; i < rows.length; i++) for (let j = i + 1; j < rows.length; j++) {
  const a = textWords(String(rows[i]?.brief ?? '')); const b = textWords(String(rows[j]?.brief ?? ''));
  const sim = jaccard(a, b);
  if (sim >= 0.4) notes.push(`[${i}] "${rows[i]?.id}" and [${j}] "${rows[j]?.id}" read alike (text overlap ${sim.toFixed(2)})`);
}
if (rows.length < MIN) problems.push(`${rows.length} rows, need at least ${MIN}`);
if (rows.length) console.log(`"${category}": ${rows.length} rows, first ${MIN} will be used`);
for (const note of notes.slice(0, +(process.env.NOTES || 40))) console.log(`  note ${note}`);
if (notes.length > +(process.env.NOTES || 40)) console.log(`  ... ${notes.length - +(process.env.NOTES || 40)} more notes`);
if (problems.length) {
  for (const problem of problems) console.error(`  PROBLEM ${problem}`);
  process.exit(1);
}
console.log('valid');
