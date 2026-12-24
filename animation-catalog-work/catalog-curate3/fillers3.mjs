// The patterns the strength judges called filler without naming a twin, per category, in
// chunks for a second-opinion judge (CONFIRM3-PROMPT.md), who sees no reason and no verdict.
//   node /Users/billyribeiro/clones/animation-catalog-work/catalog-curate3/fillers3.mjs <category> [perJudge=60] [--write]
//   confirm3-ids-<cat>-<k>.txt   the ids of a chunk
//   confirm3-sum-<cat>-<k>.txt   their summaries
//   fillers3-<cat>.txt           every filler line of the category with the judge's reason
// Later: confirm3-<cat>-<k>.txt holds the second opinions.
import fs from 'node:fs';
const DIR = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3';
const args = process.argv.slice(2);
const category = args[0];
if (!category) throw new Error('name a category');
const perJudge = Number(args.find((arg, index) => index > 0 && /^\d+$/.test(arg)) ?? 60);
const write = args.includes('--write');
const ID = /^[a-z]+\.[a-z0-9-]+$/;
const grade = new Map(); const reason = new Map();
for (const name of fs.readdirSync(DIR).filter((item) => new RegExp(`^strength3-${category}-\\d\\.txt$`).test(item))) {
  for (const line of fs.readFileSync(`${DIR}/${name}`, 'utf8').split('\n').map((item) => item.trim())) {
    if (line.startsWith('family:') || !line) continue;
    const parts = line.split(/\s+[—–]\s+|\s+-\s+|:\s+/);
    const id = parts[0];
    if (!ID.test(id)) continue;
    const verdict = parts.slice(1).join(' — ');
    if (/duplicate of/.test(verdict)) grade.set(id, 'dup');
    else if (/filler/.test(verdict)) { grade.set(id, 'filler'); reason.set(id, verdict); }
    else if (/best|good/.test(verdict) && !grade.has(id)) grade.set(id, 'other');
  }
}
const fillers = [...grade.entries()].filter(([, g]) => g === 'filler').map(([id]) => id).sort();
console.log(`${category}: ${fillers.length} patterns called filler without a twin, of ${grade.size} judged (${[...grade.values()].filter((g) => g === 'dup').length} called duplicates)`);
if (!write) process.exit(0);
fs.writeFileSync(`${DIR}/fillers3-${category}.txt`, fillers.map((id) => `${id} — ${reason.get(id)}`).join('\n') + '\n');
fs.readdirSync(DIR).filter((name) => name.startsWith(`confirm3-ids-${category}-`) || name.startsWith(`confirm3-sum-${category}-`)).forEach((name) => fs.rmSync(`${DIR}/${name}`));
const summaries = new Map(fs.readFileSync(`${DIR}/summaries-${category}.txt`, 'utf8').split('\n').filter(Boolean).map((line) => [line.split(' — ')[0], line]));
const chunks = [];
for (let at = 0; at < fillers.length; at += perJudge) chunks.push(fillers.slice(at, at + perJudge));
chunks.forEach((chunk, index) => {
  const k = index + 1;
  fs.writeFileSync(`${DIR}/confirm3-ids-${category}-${k}.txt`, chunk.join(' ') + '\n');
  fs.writeFileSync(`${DIR}/confirm3-sum-${category}-${k}.txt`, chunk.map((id) => summaries.get(id) ?? `${id} — (no summary)`).join('\n') + '\n');
  console.log(`  confirm3-ids-${category}-${k}.txt: ${chunk.length} patterns`);
});
