// Lists the cross-category pairs of cross-all-view.txt that name a wave 16 row (both sieves).
//   node cross-w16.mjs [MIN=0.11]
import fs from 'node:fs';
const DIR = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3';
const MIN = Number(process.argv[2] ?? 0.11);
const w16 = new Set(fs.readFileSync(`${DIR}/w16-ids.txt`, 'utf8').split('\n').map((s) => s.trim()).filter(Boolean));
const t = fs.readFileSync(`${DIR}/cross-all-view.txt`, 'utf8').split('\n');
const i = t.findIndex((l) => l.startsWith('## By a'));
const mark = (id) => (w16.has(id) ? `*${id}` : id);
const brief = [];
for (const l of t.slice(0, i)) {
  const m = l.match(/^(\d\.\d+)\s+(\S+)\s+\|\|\s+(\S+)/);
  if (!m) continue;
  if ((w16.has(m[2]) || w16.has(m[3])) && Number(m[1]) >= MIN) brief.push(`${m[1]}  ${mark(m[2])}  ||  ${mark(m[3])}`);
}
const name = [];
for (const l of t.slice(i)) {
  const m = l.match(/^(\S+)\s+(\S+)\s+\|\|\s+(\S+)/);
  if (!m) continue;
  if (w16.has(m[2]) || w16.has(m[3])) name.push(`${m[1].padEnd(12)}${mark(m[2])}  ||  ${mark(m[3])}`);
}
console.log(`## by brief (>= ${MIN}): ${brief.length} pairs naming a wave 16 row`);
console.log(brief.join('\n'));
console.log(`## by name: ${name.length} pairs naming a wave 16 row`);
console.log(name.join('\n'));
