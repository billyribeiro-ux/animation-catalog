// For each idea of a names file, the closest existing patterns of the SAME category by summary
// text (word overlap weighted by rarity), so a re-skin of an existing mechanism shows up.
//   node /Users/billyribeiro/clones/animation-catalog-work/catalog-curate/sim.mjs <names-file> <category> [first-index] [top=3]
import fs from 'node:fs';
const [file, category, firstArg, topArg] = process.argv.slice(2);
const first = Number(firstArg ?? 0);
const top = Number(topArg ?? 3);
const STOP = new Set('a an and the of to in on with from for by as at into over under through its it is are be that this when where while so one two each every page view pattern click scroll effect element reveal reveals revealing then next old new'.split(' '));
const words = (text) => (text.toLowerCase().match(/[a-z][a-z'-]{2,}/g) ?? []).filter((word) => !STOP.has(word)).map((word) => word.replace(/(ing|s|ed)$/, ''));
const existing = fs.readFileSync(`/Users/billyribeiro/clones/animation-catalog-work/catalog-curate/summaries-${category}.txt`, 'utf8').split('\n').filter(Boolean).map((line) => {
  const id = line.match(/^([a-z]+\.[a-z0-9-]+)/)[1];
  return { id, tokens: words(line.replace(/^[a-z]+\.[a-z0-9-]+\s*—?\s*/, '')) };
});
const frequency = new Map();
for (const row of existing) for (const token of new Set(row.tokens)) frequency.set(token, (frequency.get(token) ?? 0) + 1);
const vector = (tokens) => {
  const weights = new Map();
  for (const token of tokens) weights.set(token, (weights.get(token) ?? 0) + Math.log(existing.length / (frequency.get(token) ?? 1)));
  const norm = Math.sqrt([...weights.values()].reduce((sum, value) => sum + value * value, 0)) || 1;
  return new Map([...weights].map(([token, value]) => [token, value / norm]));
};
const vectors = existing.map((row) => ({ id: row.id, vector: vector(row.tokens) }));
for (const [index, idea] of JSON.parse(fs.readFileSync(file, 'utf8')).entries()) {
  if (index < first) continue;
  const own = vector(words(idea.brief));
  const near = vectors.map((row) => ({ id: row.id.replace(`${category}.`, ''), score: [...own].reduce((sum, [token, value]) => sum + value * (row.vector.get(token) ?? 0), 0) })).sort((a, b) => b.score - a.score).slice(0, top);
  console.log(`${idea.id.padEnd(44)} ${near.map((row) => `${row.id} ${row.score.toFixed(2)}`).join('  |  ')}`);
}
