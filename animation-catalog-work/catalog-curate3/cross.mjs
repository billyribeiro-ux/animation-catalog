// For every new idea in the names files, the closest existing patterns in OTHER categories
// (validate.mjs only compares within the idea's own category).
//   node /Users/billyribeiro/clones/animation-catalog-work/catalog-curate3/cross.mjs [minSimilarity=0.2] [category ...]
import fs from 'node:fs';

const ROOT = '/Users/billyribeiro/clones/animation-catalog';
const DIR = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3';
const MIN = Number(process.argv[2] ?? 0.2);
const categories = process.argv.slice(3);
const backlog = JSON.parse(fs.readFileSync(`${ROOT}/backlog.json`, 'utf8'));
const waveOf = new Map(Object.entries(backlog).flatMap(([category, rows]) => rows.map((row) => [row.id, row.wave])));
const catalog = JSON.parse(fs.readFileSync(`${ROOT}/catalog.json`, 'utf8'));
const STOP = new Set('with that this from into over under while when each their they them then than about across after before behind below above through during within without against between among because where which would should could onto upon along toward towards round around your its have been will would also more most very page scroll hover click drag time mouse pointer reveal effect driven scrub loop grid pattern view still stills frame frames'.split(' '));
const textWords = (text) => new Set((text.toLowerCase().match(/[a-z][a-z]{3,}/g) || []).filter((word) => !STOP.has(word)));
const jaccard = (a, b) => {
  let inter = 0;
  for (const word of a) if (b.has(word)) inter++;
  return inter / (a.size + b.size - inter || 1);
};
const existing = catalog.map((pattern) => ({ id: pattern.id, category: pattern.category, words: textWords(`${pattern.summary} ${(pattern.tags || []).join(' ')}`) }));
const files = fs.readdirSync(DIR).filter((name) => /^names-[a-z]+\.json$/.test(name)).filter((name) => !categories.length || categories.includes(name.slice(6, -5)));
for (const name of files) {
  const category = name.slice(6, -5);
  console.log(`\n== ${category}`);
  JSON.parse(fs.readFileSync(`${DIR}/${name}`, 'utf8')).forEach((row, index) => {
    const words = textWords(row.brief);
    const best = existing.filter((pattern) => pattern.category !== category || waveOf.get(pattern.id) !== 9).map((pattern) => ({ ...pattern, sim: jaccard(words, pattern.words) })).sort((a, b) => b.sim - a.sim).slice(0, 3).filter((pattern) => pattern.sim >= MIN);
    console.log(`${String(index + 1).padStart(2)} ${row.id}${best.length ? '\n     ' + best.map((pattern) => `${pattern.id} (${pattern.category} ${pattern.sim.toFixed(2)})`).join(' | ') : ''}`);
  });
}
