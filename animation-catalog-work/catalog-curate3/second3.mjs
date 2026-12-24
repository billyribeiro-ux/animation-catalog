// After round one: what round two still has to look at.
//   node /Users/billyribeiro/clones/animation-catalog-work/catalog-curate3/second3.mjs <category> [perJudge=50] [--write]
// Pairs: round one said "same" and no second verdict exists and the lead is not "judge"
//        -> pairplan32-<cat>-<k>.txt + pairplan32-ids-<cat>-<k>.txt (PAIR32-PROMPT.md)
// Families: round one dropped a member -> famplan32-<cat>-<k>.txt + famplan32-ids-<cat>-<k>.txt (FAMILY32-PROMPT.md)
import fs from 'node:fs';
const DIR = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3';
const args = process.argv.slice(2);
const category = args[0];
if (!category) throw new Error('name a category');
const perJudge = Number(args.find((arg, index) => index > 0 && /^\d+$/.test(arg)) ?? 50);
const write = args.includes('--write');
const files = (prefix) => fs.readdirSync(DIR).filter((name) => name.startsWith(prefix) && name.endsWith('.txt'));
const read = (file) => fs.readFileSync(file.startsWith(DIR) ? file : `${DIR}/${file}`, 'utf8').split('\n').map((line) => line.trim()).filter(Boolean);
// Family verdict files come under two names: -f<k> from the first flow and -b<k> (batch) from the
// one-shot collectors. Both are read.
const familyFiles = (tag) => files(`familyverdict${tag}-${category}-`).filter((name) => new RegExp(`^familyverdict${tag}-${category}-[fb]\\d+\\.txt$`).test(name));
const leads = new Map();
for (const name of files(`pairplan3-${category}-`).filter((name) => !name.includes('-ids-'))) for (const line of read(`${DIR}/${name}`)) { const [lead, a, b] = line.split(/\s+/); if (a && b) leads.set([a, b].sort().join('|'), { lead, a, b }); }
const verdict = (line) => { const m = /^([a-z]+\.[a-z0-9-]+) <> ([a-z]+\.[a-z0-9-]+) — (same, keep ([a-z]+\.[a-z0-9-]+)|distinct)/.exec(line); return m ? { key: [m[1], m[2]].sort().join('|'), keep: m[4] ?? null } : null; };
const one = new Map(); const two = new Map();
for (const name of files(`pairs-verdict3-${category}-`)) for (const line of read(`${DIR}/${name}`)) { const v = verdict(line); if (v) one.set(v.key, v); }
for (const name of files(`pairs-verdict32-${category}-`)) for (const line of read(`${DIR}/${name}`)) { const v = verdict(line); if (v) two.set(v.key, v); }
const pairs = [...leads.entries()].filter(([key, pair]) => one.get(key)?.keep && !two.has(key) && pair.lead !== 'judge').map(([, pair]) => pair);
const droppedFamilies = new Set();
for (const name of familyFiles('3')) for (const line of read(`${DIR}/${name}`)) if (/\(of [a-z]+\.[a-z0-9-]+\)/.test(line)) droppedFamilies.add(line.split(/\s+[—–]\s+/)[0]);
const families = [];
for (const name of files(`famplan3-${category}-`).filter((name) => !name.includes('-ids-'))) for (const line of read(`${DIR}/${name}`)) if (droppedFamilies.has(line.split(/\s+[—–]\s+/)[0]) && !families.includes(line)) families.push(line);
const judged2 = new Set();
for (const name of familyFiles('32')) for (const line of read(`${DIR}/${name}`)) judged2.add(line.split(/\s+[—–]\s+/)[0]);
const familiesLeft = families.filter((line) => !judged2.has(line.split(/\s+[—–]\s+/)[0]));
console.log(`${category}: round two on ${pairs.length} pairs (${new Set(pairs.flatMap((p) => [p.a, p.b])).size} patterns) and ${familiesLeft.length} families that round one thinned (${new Set(familiesLeft.flatMap((line) => line.split(/\s+[—–]\s+/)[0].replace(/^family:\s*/, '').split(',').map((id) => id.trim()))).size} patterns)`);
if (!write) process.exit(0);
files(`pairplan32-${category}-`).concat(files(`famplan32-${category}-`)).forEach((name) => fs.rmSync(`${DIR}/${name}`));
const chunkify = (list, size) => { const out = []; for (let at = 0; at < list.length; at += size) out.push(list.slice(at, at + size)); return out; };
chunkify(pairs, perJudge).forEach((chunk, index) => {
  const k = index + 1;
  fs.writeFileSync(`${DIR}/pairplan32-${category}-${k}.txt`, chunk.map((pair) => `${pair.a} ${pair.b}`).join('\n') + '\n');
  fs.writeFileSync(`${DIR}/pairplan32-ids-${category}-${k}.txt`, [...new Set(chunk.flatMap((pair) => [pair.a, pair.b]))].join(' ') + '\n');
  console.log(`  pairplan32-${category}-${k}.txt: ${chunk.length} pairs`);
});
chunkify(familiesLeft, 35).forEach((chunk, index) => {
  const k = index + 1;
  fs.writeFileSync(`${DIR}/famplan32-${category}-${k}.txt`, chunk.join('\n') + '\n');
  fs.writeFileSync(`${DIR}/famplan32-ids-${category}-${k}.txt`, [...new Set(chunk.flatMap((line) => line.split(/\s+[—–]\s+/)[0].replace(/^family:\s*/, '').split(',').map((id) => id.trim())))].join(' ') + '\n');
  console.log(`  famplan32-${category}-${k}.txt: ${chunk.length} families`);
});
