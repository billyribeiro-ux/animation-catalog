// Builds the family-judging plan of a category from the family lines of the strength judges
// (families3-<cat>-*.txt, and family lines they wrote into their findings files). A family
// goes to a judge when it has three or more members or at least one member a judge flagged
// filler or duplicate.
//   node /Users/billyribeiro/clones/animation-catalog-work/catalog-curate3/famplan3.mjs <category> [perJudge=35] [--write]
//   famplan3-<cat>-<k>.txt       one family per line: `family: <id>, <id>, ... — <mechanism>`
//   famplan3-ids-<cat>-<k>.txt   the distinct member ids of that chunk, for sheet.mjs
import fs from 'node:fs';
const DIR = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3';
const args = process.argv.slice(2);
const category = args[0];
if (!category) throw new Error('name a category');
const perJudge = Number(args.find((arg, index) => index > 0 && /^\d+$/.test(arg)) ?? 35);
const write = args.includes('--write');
const lines = (file) => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split('\n').map((line) => line.trim()) : []);
const flagged = new Set();
const files = fs.readdirSync(DIR).filter((name) => /^(strength|families)3-/.test(name));
for (const name of files.filter((item) => new RegExp(`^strength3-${category}-\\d\\.txt$`).test(item))) {
  for (const line of lines(`${DIR}/${name}`)) {
    const grade = /^([a-z]+\.[a-z0-9-]+)\s+[—–]\s+(filler|duplicate)/.exec(line);
    if (grade) flagged.add(grade[1]);
  }
}
const families = new Map();
for (const name of files.filter((item) => new RegExp(`^(strength|families)3-${category}-\\d\\.txt$`).test(item))) {
  for (const line of lines(`${DIR}/${name}`)) {
    if (!line.startsWith('family:')) continue;
    const [head, ...rest] = line.replace(/^family:\s*/, '').split(/\s+[—–]\s+/);
    const members = [...new Set(head.split(',').map((id) => id.trim().replace(/\.$/, '')).filter((id) => new RegExp(`^${category}\\.[a-z0-9-]+$`).test(id)))];
    if (members.length < 2) continue;
    const key = [...members].sort().join('|');
    if (!families.has(key)) families.set(key, { members, note: rest.join(' — '), touched: members.some((id) => flagged.has(id)) });
  }
}
const list = [...families.values()].filter((family) => family.members.length >= 3 || family.touched).sort((a, b) => b.members.length - a.members.length);
const ids = [...new Set(list.flatMap((family) => family.members))];
console.log(`${category}: ${families.size} families read, ${list.length} to judge on ${ids.length} patterns (${[...families.values()].filter((family) => !list.includes(family)).length} skipped: two members, none flagged)`);
if (!write) process.exit(0);
fs.readdirSync(DIR).filter((name) => name.startsWith(`famplan3-${category}-`)).forEach((name) => fs.rmSync(`${DIR}/${name}`));
const chunks = [];
for (let at = 0; at < list.length; at += perJudge) chunks.push(list.slice(at, at + perJudge));
chunks.forEach((chunk, index) => {
  const k = index + 1;
  fs.writeFileSync(`${DIR}/famplan3-${category}-${k}.txt`, chunk.map((family) => `family: ${family.members.join(', ')} — ${family.note}`).join('\n') + '\n');
  const chunkIds = [...new Set(chunk.flatMap((family) => family.members))];
  fs.writeFileSync(`${DIR}/famplan3-ids-${category}-${k}.txt`, chunkIds.join(' ') + '\n');
  const summaries = new Map(fs.readFileSync(`${DIR}/summaries-${category}.txt`, 'utf8').split('\n').filter(Boolean).map((line) => [line.split(' — ')[0], line]));
  fs.writeFileSync(`${DIR}/famplan3-sum-${category}-${k}.txt`, chunkIds.map((id) => summaries.get(id) ?? `${id} — (no summary)`).join('\n') + '\n');
  console.log(`  famplan3-${category}-${k}.txt: ${chunk.length} families, ${chunkIds.length} patterns`);
});
