// Re-skin candidates by id alone: two patterns of one category whose ids share most of their
// words (the expansion rounds let a re-skin through under a new prefix: optical-, physics-,
// staggered-). Pairs already judged in stage 1 are left out. Text only, so it is a lead for
// the pair judges, never a verdict.
//   node /Users/billyribeiro/clones/animation-catalog-work/catalog-curate3/reskin3.mjs            counts and the closest pairs per category
//   node /Users/billyribeiro/clones/animation-catalog-work/catalog-curate3/reskin3.mjs --write    also writes reskin3-<cat>.txt and reskin3-ids-<cat>.txt
import fs from 'node:fs';
const ROOT = '/Users/billyribeiro/clones/animation-catalog';
const DIR = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3';
const OLD = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate';
const backlog = JSON.parse(fs.readFileSync(`${ROOT}/backlog.json`, 'utf8'));
const DROP = new Set('shader three canvas gpu css svg webgl gl pointer hover scroll click drag time split stagger staggered reveal image effect'.split(' '));
const words = (id) => new Set(id.split('.')[1].split('-').filter((word) => word.length > 2 && !DROP.has(word)));
const judged = new Set();
for (const name of fs.readdirSync(OLD)) {
  const match = /^pairs-verdict2?-([a-z]+)(?:-\d)?\.txt$/.exec(name);
  if (!match) continue;
  for (const line of fs.readFileSync(`${OLD}/${name}`, 'utf8').split('\n')) {
    const pair = /^([a-z]+\.[a-z0-9-]+) <> ([a-z]+\.[a-z0-9-]+)/.exec(line);
    if (pair) judged.add([pair[1], pair[2]].sort().join('|'));
  }
}
const write = process.argv.includes('--write');
let total = 0;
for (const [category, rows] of Object.entries(backlog)) {
  const ids = rows.map((row) => row.id);
  const w = new Map(ids.map((id) => [id, words(id)]));
  const pairs = [];
  for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
    const [a, b] = [ids[i], ids[j]];
    const wa = w.get(a); const wb = w.get(b);
    if (wa.size < 2 || wb.size < 2) continue;
    let inter = 0;
    for (const word of wa) if (wb.has(word)) inter++;
    const union = wa.size + wb.size - inter;
    const jaccard = inter / union;
    const subset = inter === Math.min(wa.size, wb.size);
    if (jaccard >= 0.5 || (subset && inter >= 2 && jaccard >= 0.34)) {
      if (judged.has([a, b].sort().join('|'))) continue;
      pairs.push([jaccard, a, b]);
    }
  }
  pairs.sort((x, y) => y[0] - x[0]);
  const involved = new Set(pairs.flatMap(([, a, b]) => [a, b]));
  total += pairs.length;
  if (write) {
    fs.writeFileSync(`${DIR}/reskin3-${category}.txt`, pairs.map(([s, a, b]) => `${s.toFixed(2)} ${a} ${b}`).join('\n') + '\n');
    fs.writeFileSync(`${DIR}/reskin3-ids-${category}.txt`, [...involved].join(' ') + '\n');
  }
  console.log(`\n## ${category}: ${pairs.length} candidate pairs on ${involved.size} patterns`);
  for (const [s, a, b] of pairs.slice(0, 8)) console.log(`  ${s.toFixed(2)}  ${a}  <>  ${b}`);
}
console.log(`\ntotal candidate pairs: ${total}`);
