// Builds the pair-judging plan of a category from three leads:
//   name   two ids that share most of their words (reskin3-<cat>.txt)
//   judge  a strength judge's "duplicate of <id>" line (strength3-<cat>-*.txt)
//   family a judge's family line, but only for pairs where at least one member was itself
//          flagged filler or duplicate (families3-<cat>-*.txt and family lines in the findings)
// Pairs already judged in stage 1 are left out.
//   node /Users/billyribeiro/clones/animation-catalog-work/catalog-curate3/pairplan3.mjs <category> [perJudge=50] [--write]
// With --write it splits the pairs into chunks for the pair judges and writes
//   pairplan3-<cat>-<k>.txt       `<lead> <A> <B>` per line (lead: name | judge | family)
//   pairplan3-ids-<cat>-<k>.txt   the distinct ids of that chunk, for sheet.mjs
import fs from 'node:fs';
const DIR = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3';
const OLD = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate';
const args = process.argv.slice(2);
const category = args[0];
if (!category) throw new Error('name a category');
const perJudge = Number(args.find((arg, index) => index > 0 && /^\d+$/.test(arg)) ?? 50);
const write = args.includes('--write');
const backlog = JSON.parse(fs.readFileSync('/Users/billyribeiro/clones/animation-catalog/backlog.json', 'utf8'));
const all = new Map(Object.entries(backlog).flatMap(([, rows]) => rows.map((row) => [row.id, row.wave])));
const bySuffix = new Map();
for (const id of all.keys()) { const suffix = id.split('.')[1]; if (!bySuffix.has(suffix)) bySuffix.set(suffix, []); bySuffix.get(suffix).push(id); }
// An id a judge wrote without its category, or with the wrong one, is resolved by its name.
const resolve = (id) => {
  if (all.has(id)) return id;
  const suffix = id.includes('.') ? id.split('.').pop() : id;
  const found = (bySuffix.get(suffix) ?? []).filter((candidate) => candidate.startsWith(`${category}.`));
  return found.length === 1 ? found[0] : null;
};
const judged = new Set();
for (const name of fs.readdirSync(OLD)) {
  if (!/^pairs-verdict2?-[a-z]+(-\d)?\.txt$/.test(name)) continue;
  for (const line of fs.readFileSync(`${OLD}/${name}`, 'utf8').split('\n')) {
    const pair = /^([a-z]+\.[a-z0-9-]+) <> ([a-z]+\.[a-z0-9-]+)/.exec(line);
    if (pair) judged.add([pair[1], pair[2]].sort().join('|'));
  }
}
const pairs = new Map(); // key -> { a, b, lead }
const add = (rawA, rawB, lead) => {
  const a = resolve(rawA); const b = resolve(rawB);
  if (!a || !b || a === b) return false;
  const key = [a, b].sort().join('|');
  if (judged.has(key)) return false;
  if (pairs.has(key)) return true;
  pairs.set(key, { a, b, lead });
  return true;
};
// flagged patterns of the category (filler or duplicate), from the strength judges
const flagged = new Set();
const readLines = (file) => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split('\n').map((line) => line.trim()).filter(Boolean) : []);
const judgeFiles = fs.readdirSync(DIR).filter((name) => new RegExp(`^strength3-${category}-\\d\\.txt$`).test(name));
let judgeLeads = 0;
for (const name of judgeFiles) {
  for (const line of readLines(`${DIR}/${name}`)) {
    const grade = /^([a-z]+\.[a-z0-9-]+)\s+[—–]\s+(best|good|filler|duplicate)/.exec(line);
    if (grade && (grade[2] === 'filler' || grade[2] === 'duplicate')) flagged.add(grade[1]);
    const dup = /^([a-z]+\.[a-z0-9-]+)\s+[—–]\s+duplicate of\s+([a-z0-9.-]+)/.exec(line);
    if (dup && add(dup[1], dup[2], 'judge')) judgeLeads++;
  }
}
let nameLeads = 0;
for (const line of readLines(`${DIR}/reskin3-${category}.txt`)) { const [, a, b] = line.split(/\s+/); if (add(a, b, 'name')) nameLeads++; }
let familyLeads = 0;
if (args.includes('--families')) {
const familyFiles = [...fs.readdirSync(DIR).filter((name) => new RegExp(`^families3-${category}-\\d\\.txt$`).test(name)), ...judgeFiles];
for (const name of familyFiles) {
  for (const line of readLines(`${DIR}/${name}`)) {
    if (!line.startsWith('family:')) continue;
    const members = line.replace(/^family:\s*/, '').split(/\s+[—–]\s+/)[0].split(',').map((id) => id.trim()).filter(Boolean);
    for (let i = 0; i < members.length; i++) for (let j = i + 1; j < members.length; j++) {
      if (!flagged.has(resolve(members[i])) && !flagged.has(resolve(members[j]))) continue;
      if (add(members[i], members[j], 'family')) familyLeads++;
    }
  }
}
}
const rank = { name: 0, judge: 1, family: 2 };
const list = [...pairs.values()].sort((x, y) => rank[x.lead] - rank[y.lead] || (x.a < y.a ? -1 : 1));
const ids = [...new Set(list.flatMap((pair) => [pair.a, pair.b]))];
console.log(`${category}: ${list.length} pairs to judge on ${ids.length} patterns (name ${nameLeads}, judge ${judgeLeads}, family ${familyLeads}); ${flagged.size} patterns flagged so far`);
if (!write) process.exit(0);
fs.readdirSync(DIR).filter((name) => name.startsWith(`pairplan3-${category}-`)).forEach((name) => fs.rmSync(`${DIR}/${name}`));
const chunks = [];
for (let at = 0; at < list.length; at += perJudge) chunks.push(list.slice(at, at + perJudge));
chunks.forEach((chunk, index) => {
  const k = index + 1;
  fs.writeFileSync(`${DIR}/pairplan3-${category}-${k}.txt`, chunk.map((pair) => `${pair.lead} ${pair.a} ${pair.b}`).join('\n') + '\n');
  const chunkIds = [...new Set(chunk.flatMap((pair) => [pair.a, pair.b]))];
  fs.writeFileSync(`${DIR}/pairplan3-ids-${category}-${k}.txt`, chunkIds.join(' ') + '\n');
  const summaries = new Map(readLines(`${DIR}/summaries-${category}.txt`).map((line) => [line.split(' — ')[0], line]));
  fs.writeFileSync(`${DIR}/pairplan3-sum-${category}-${k}.txt`, chunkIds.map((id) => summaries.get(id) ?? `${id} — (no summary)`).join('\n') + '\n');
});
console.log(`written: ${chunks.length} chunks of at most ${perJudge} pairs (pairplan3-${category}-<k>.txt, pairplan3-ids-${category}-<k>.txt)`);
