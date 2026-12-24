// Joins the two opinions on the fillers of a category and writes the upgraders' assignment
// files: patterns both judges called filler, with the first judge's reason.
//   node /Users/billyribeiro/clones/animation-catalog-work/catalog-curate3/confirmed3.mjs <category> [perUpgrader=5] [--write]
//   upgrade3-<cat>-<k>.txt   `<id> — reason of the first judge` (UPGRADE3-PROMPT.md)
// A pattern the second judge rated best or good keeps its slot as it is.
import fs from 'node:fs';
const DIR = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3';
const args = process.argv.slice(2);
const category = args[0];
if (!category) throw new Error('name a category');
const perUpgrader = Number(args.find((arg, index) => index > 0 && /^\d+$/.test(arg)) ?? 5);
const write = args.includes('--write');
const ID = /^[a-z]+\.[a-z0-9-]+$/;
const first = new Map();
for (const line of fs.readFileSync(`${DIR}/fillers3-${category}.txt`, 'utf8').split('\n').filter(Boolean)) { const id = line.split(/\s+[—–]\s+/)[0].trim(); first.set(id, line); }
const second = new Map();
for (const name of fs.readdirSync(DIR).filter((item) => new RegExp(`^confirm3-${category}-\\d\\.txt$`).test(item))) {
  for (const line of fs.readFileSync(`${DIR}/${name}`, 'utf8').split('\n').map((item) => item.trim())) {
    const parts = line.split(/\s+[—–]\s+|\s+-\s+|:\s+/);
    if (!ID.test(parts[0])) continue;
    const verdict = parts.slice(1).join(' — ');
    second.set(parts[0], { filler: /filler/.test(verdict), verdict });
  }
}
const both = []; const kept = []; const missing = [];
for (const [id] of first) {
  if (!second.has(id)) missing.push(id);
  else if (second.get(id).filler) both.push(id);
  else kept.push(id);
}
console.log(`${category}: ${first.size} called filler by the first judge; ${second.size} judged a second time; ${both.length} confirmed filler, ${kept.length} keep their slot as they are, ${missing.length} waiting for the second opinion`);
if (!write) process.exit(0);
fs.readdirSync(DIR).filter((name) => name.startsWith(`upgrade3-${category}-`)).forEach((name) => fs.rmSync(`${DIR}/${name}`));
fs.writeFileSync(`${DIR}/kept3-${category}.txt`, kept.map((id) => `${first.get(id)} || second: ${second.get(id).verdict}`).join('\n') + '\n');
const chunks = [];
for (let at = 0; at < both.length; at += perUpgrader) chunks.push(both.slice(at, at + perUpgrader));
chunks.forEach((chunk, index) => {
  const k = index + 1;
  fs.writeFileSync(`${DIR}/upgrade3-${category}-${k}.txt`, chunk.map((id) => first.get(id)).join('\n') + '\n');
});
console.log(`written: ${chunks.length} upgrader files of at most ${perUpgrader} patterns (upgrade3-${category}-<k>.txt)`);
