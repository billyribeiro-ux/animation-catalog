// Cross-category neighbours of every new row of stage 3: the stage 3 review ran one category at a
// time, so a repeat across two categories was never judged. Two lists, for the final pass:
//   by brief: Jaccard of the words of summary + tags, rows of different categories, at or over MIN
//   by name:  rows of different categories whose names share a word of four letters or more
//   node cross-all.mjs [MIN=0.1] [RARE=4]
import fs from 'node:fs';
const ROOT = '/Users/billyribeiro/clones/animation-catalog';
const DIR = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3';
const MIN = Number(process.argv[2] ?? 0.1);
const RARE = Number(process.argv[3] ?? 4); // a name word counts when at most this many new rows share it
const ids = [...new Set([...fs.readFileSync(`${DIR}/good3.txt`, 'utf8').split('\n'), ...fs.readFileSync(`${DIR}/w16-ids.txt`, 'utf8').split('\n')].map((s) => s.trim()).filter(Boolean))];
const STOP = new Set(('with that this from into over under while when each their they them then than about across after before behind below above through during within without against between among because where which would should could onto onto your its every have been also onto like ' +
  'scroll hover click press drag effect pattern animation animated page pixel pixels frame frames time drive driven control controls card').split(/\s+/));
const words = (text) => new Set((text.toLowerCase().match(/[a-z][a-z]{3,}/g) || []).filter((w) => !STOP.has(w)));
const rows = [];
for (const id of ids) {
  const file = `${ROOT}/patterns/${id.replace('.', '/')}/pattern.json`;
  if (!fs.existsSync(file)) { rows.push({ id, cat: id.split('.')[0], missing: true }); continue; }
  const p = JSON.parse(fs.readFileSync(file, 'utf8'));
  rows.push({ id, cat: id.split('.')[0], w: words(`${p.summary || ''} ${(p.tags || []).join(' ')}`), n: words(id.split('.')[1].replace(/-/g, ' ')) });
}
const present = rows.filter((r) => !r.missing);
// A name word that many new rows share (card, letter, paper, line ...) says nothing about a scene.
const nameCount = new Map();
for (const r of present) for (const w of r.n) nameCount.set(w, (nameCount.get(w) || 0) + 1);
console.log(`${ids.length} ids, ${present.length} on disk, ${ids.length - present.length} not on disk yet`);
const jac = (a, b) => { let i = 0; for (const w of a) if (b.has(w)) i++; return i / (a.size + b.size - i || 1); };
const byBrief = [];
const byName = [];
for (let i = 0; i < present.length; i++) {
  for (let j = i + 1; j < present.length; j++) {
    const a = present[i]; const b = present[j];
    if (a.cat === b.cat) continue;
    const s = jac(a.w, b.w);
    if (s >= MIN) byBrief.push([s, a.id, b.id]);
    const shared = [...a.n].filter((w) => b.n.has(w) && (nameCount.get(w) || 0) <= RARE);
    if (shared.length) byName.push([shared.join('+'), a.id, b.id]);
  }
}
byBrief.sort((x, y) => y[0] - x[0]);
byName.sort((x, y) => x[0].localeCompare(y[0]));
const out = [];
out.push(`# Cross-category neighbours of stage 3's new rows (${present.length} rows on disk, ${new Date().toISOString().slice(0, 16)})`);
out.push(`\n## By brief words (Jaccard >= ${MIN}): ${byBrief.length} pairs`);
for (const [s, a, b] of byBrief) out.push(`${s.toFixed(2)}  ${a}  ||  ${b}`);
out.push(`\n## By a shared rare name word (at most ${RARE} new rows have it): ${byName.length} pairs`);
for (const [k, a, b] of byName) out.push(`${k}  ${a}  ||  ${b}`);
fs.writeFileSync(`${DIR}/cross-all-view.txt`, out.join('\n') + '\n');
console.log(`by brief: ${byBrief.length} pairs; by name: ${byName.length} pairs; written to cross-all-view.txt`);
console.log(byBrief.slice(0, 40).map(([s, a, b]) => `${s.toFixed(2)} ${a} || ${b}`).join('\n'));
