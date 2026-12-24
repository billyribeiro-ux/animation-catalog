// Final pass helper: the cross-category pairs of cross-all-view.txt at or over a score, with both briefs.
//   node cross-pairs.mjs [MIN=0.13] [from=0] [count=12]
import fs from 'node:fs';
const ROOT = '/Users/billyribeiro/clones/animation-catalog';
const MIN = Number(process.argv[2] ?? 0.13);
const from = Number(process.argv[3] ?? 0);
const count = Number(process.argv[4] ?? 12);
const view = fs.readFileSync(`${ROOT}-work/catalog-curate3/cross-all-view.txt`, 'utf8').split('\n');
const seen = new Set();
const pairs = [];
for (const l of view) {
  const m = /^([\d.]+)\s+(\S+)\s+\|\|\s+(\S+)\s*$/.exec(l);
  if (!m || Number(m[1]) < MIN) continue;
  const key = [m[2], m[3]].sort().join('|');
  if (seen.has(key)) continue;
  seen.add(key);
  pairs.push({ score: Number(m[1]), a: m[2], b: m[3] });
}
const brief = (id) => {
  const f = `${ROOT}/patterns/${id.replace('.', '/')}/pattern.json`;
  if (!fs.existsSync(f)) return '(not on disk)';
  const p = JSON.parse(fs.readFileSync(f, 'utf8'));
  return (p.summary || '').replace(/\s+/g, ' ');
};
console.log(`${pairs.length} distinct pairs at or over ${MIN}; showing ${from} to ${from + count}`);
for (const p of pairs.slice(from, from + count)) {
  console.log(`\n${p.score.toFixed(2)} ${p.a}\n   A: ${brief(p.a)}\n   || ${p.b}\n   B: ${brief(p.b)}`);
}
