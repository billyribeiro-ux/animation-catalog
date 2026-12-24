// For every new row of a wave, the closest other patterns by summary text (word overlap weighted
// by rarity across the catalog), so a built pattern that drifted onto an existing idea shows up.
//   node /Users/billyribeiro/clones/animation-catalog-work/catalog-curate/neighbours.mjs [wave=8] [min=0.12] [top=3]
import fs from 'node:fs';
const ROOT = '/Users/billyribeiro/clones/animation-catalog';
const [waveArg, minArg, topArg] = process.argv.slice(2).map(Number);
const wave = waveArg ?? 8;
const min = minArg ?? 0.12;
const top = topArg ?? 3;
const STOP = new Set('a an and the of to in on with from for by as at into over under through its it is are be that this when where while so one two each every pattern scroll page view image text effect element'.split(' '));
const words = (text) => (text.toLowerCase().match(/[a-z][a-z'-]{2,}/g) ?? []).filter((word) => !STOP.has(word)).map((word) => word.replace(/(ing|s|ed)$/, ''));
const rows = [];
for (const category of fs.readdirSync(`${ROOT}/patterns`)) {
  for (const name of fs.readdirSync(`${ROOT}/patterns/${category}`)) {
    try {
      const pattern = JSON.parse(fs.readFileSync(`${ROOT}/patterns/${category}/${name}/pattern.json`, 'utf8'));
      rows.push({ id: `${category}.${name}`, category, tokens: words(`${pattern.summary} ${(pattern.tags ?? []).join(' ')}`) });
    } catch {}
  }
}
const backlog = JSON.parse(fs.readFileSync(`${ROOT}/backlog.json`, 'utf8'));
const fresh = new Set(Object.values(backlog).flat().filter((row) => row.wave === wave).map((row) => row.id));
const frequency = new Map();
for (const row of rows) for (const token of new Set(row.tokens)) frequency.set(token, (frequency.get(token) ?? 0) + 1);
const vector = (row) => {
  const weights = new Map();
  for (const token of row.tokens) weights.set(token, (weights.get(token) ?? 0) + Math.log(rows.length / (frequency.get(token) ?? 1)));
  const norm = Math.sqrt([...weights.values()].reduce((sum, value) => sum + value * value, 0)) || 1;
  return new Map([...weights].map(([token, value]) => [token, value / norm]));
};
const vectors = rows.map((row) => ({ ...row, vector: vector(row) }));
console.log(`${vectors.length} patterns, ${fresh.size} new rows of wave ${wave}`);
for (const row of vectors.filter((item) => fresh.has(item.id))) {
  const near = vectors.filter((other) => other.id !== row.id).map((other) => {
    let score = 0;
    for (const [token, value] of row.vector) score += value * (other.vector.get(token) ?? 0);
    return { id: other.id, score, same: other.category === row.category };
  }).sort((a, b) => b.score - a.score);
  const best = near.slice(0, top).filter((other) => other.score >= min);
  if (best.length) console.log(`${row.id.padEnd(48)} ${best.map((other) => `${other.same ? '' : '(x) '}${other.id.replace(row.category + '.', '')} ${other.score.toFixed(2)}`).join('  |  ')}`);
}
