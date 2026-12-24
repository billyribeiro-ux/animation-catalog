// Lists new names of the curation round that read alike ACROSS categories (same idea proposed
// for two categories), by id words and by brief words. Within one category validate.mjs does it.
//   node /Users/billyribeiro/clones/animation-catalog-work/catalog-curate3/overlap.mjs [category ...]   (default: every names-*.json on disk)
import fs from 'node:fs';

const DIR = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3';
const categories = process.argv.slice(2).length ? process.argv.slice(2) : fs.readdirSync(DIR).filter((name) => /^names-[a-z]+\.json$/.test(name)).map((name) => name.slice(6, -5));
const LIBRARY = new Set(['shader', 'three', 'canvas', 'gpu', 'css', 'webgl', 'gl', 'svg', 'dom', 'gsap', 'instanced', 'powered', 'based']);
const nameWords = (id) => new Set(id.split('.').pop().split('-').filter((word) => !LIBRARY.has(word)));
const STOP = new Set('with that this from into over under while when each their they them then than about across after before behind below above through during within without against between among because where which would should could onto upon along toward towards round around your its have been will also more most very page scroll hover click drag time mouse pointer reveal effect driven scrub loop grid pattern view'.split(' '));
const textWords = (text) => new Set((text.toLowerCase().match(/[a-z][a-z]{3,}/g) || []).filter((word) => !STOP.has(word)));
const jaccard = (a, b) => {
  let inter = 0;
  for (const word of a) if (b.has(word)) inter++;
  return inter / (a.size + b.size - inter || 1);
};
const rows = [];
for (const category of categories) {
  const file = `${DIR}/names-${category}.json`;
  if (!fs.existsSync(file)) continue;
  for (const row of JSON.parse(fs.readFileSync(file, 'utf8'))) rows.push({ category, id: row.id, name: nameWords(row.id), brief: textWords(row.brief) });
}
const pairs = [];
for (let a = 0; a < rows.length; a++) {
  for (let b = a + 1; b < rows.length; b++) {
    if (rows[a].category === rows[b].category) continue;
    const sharedWords = [...rows[a].name].filter((word) => rows[b].name.has(word));
    const share = sharedWords.length / Math.min(rows[a].name.size || 1, rows[b].name.size || 1);
    const briefSimilarity = jaccard(rows[a].brief, rows[b].brief);
    if ((sharedWords.length >= 2 && share >= 0.5) || briefSimilarity >= 0.3) pairs.push(`${rows[a].id}  ~  ${rows[b].id}   (name: ${sharedWords.join(', ') || '-'}; brief overlap ${briefSimilarity.toFixed(2)})`);
  }
}
console.log(`${rows.length} new names across ${new Set(rows.map((row) => row.category)).size} categories; ${pairs.length} cross-category pairs to look at:`);
console.log(pairs.join('\n'));
