// Turns family verdicts into pair lines, so agree3.mjs can join the two rounds.
//   node /Users/billyribeiro/clones/animation-catalog-work/catalog-curate3/famedges3.mjs <category> <1|2>
// Reads the family verdicts of the round: familyverdict3-<cat>-f<k>.txt (the first flow) and
// familyverdict3-<cat>-b<k>.txt (the batches of the one-shot collectors), or the same with 32 for
// round two. Writes pairs-verdict3-<cat>-f<k>.txt for the first and pairs-verdict3-<cat>-fb<k>.txt
// for the second name (never -b<k>: that is a pair verdict file), with one line per dropped member:
// `<dropped> <> <kept> — same, keep <kept> — <sentence>`.
import fs from 'node:fs';
const DIR = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3';
const [category, round] = process.argv.slice(2);
if (!category || !['1', '2'].includes(round)) throw new Error('name a category and the round (1 or 2)');
const tag = round === '1' ? '3' : '32';
const from = new RegExp(`^familyverdict${tag}-${category}-f(\\d+)\\.txt$`);
const fromBatch = new RegExp(`^familyverdict${tag}-${category}-b(\\d+)\\.txt$`);
const ID = /^[a-z]+\.[a-z0-9-]+$/;
let dropped = 0;
for (const name of fs.readdirSync(DIR)) {
  const plain = from.exec(name);
  const batch = fromBatch.exec(name);
  if (!plain && !batch) continue;
  const toName = plain ? `pairs-verdict${tag}-${category}-f${plain[1]}.txt` : `pairs-verdict${tag}-${category}-fb${batch[1]}.txt`;
  const out = [];
  for (const raw of fs.readFileSync(`${DIR}/${name}`, 'utf8').split('\n').map((line) => line.trim()).filter(Boolean)) {
    if (!raw.startsWith('family:')) continue;
    const members = (raw.split(/\s+[—–]\s+/)[0].replace(/^family:\s*/, '')).split(',').map((id) => id.trim().replace(/\.$/, '')).filter((id) => ID.test(id));
    for (const match of raw.matchAll(/([a-z]+\.[a-z0-9-]+)\s*\(of\s+([a-z]+\.[a-z0-9-]+)\)/g)) {
      const [, droppedId, kept] = match;
      if (!members.includes(droppedId) || !members.includes(kept) || droppedId === kept) { console.error(`${name}: ignoring "${match[0]}" (not two members of the family)`); continue; }
      out.push(`${droppedId} <> ${kept} — same, keep ${kept} — a re-skin inside its family (${members.length} members)`);
      dropped++;
    }
  }
  fs.writeFileSync(`${DIR}/${toName}`, out.length ? out.join('\n') + '\n' : '');
}
console.log(`${category}, round ${round}: ${dropped} drop verdicts turned into pair lines`);
