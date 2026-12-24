// Returns when every strength judge slice of the given categories has a line for each of its
// ids, or when the minutes are up. Run it in the background.
//   node /tmp/catalog-curate3/wait3.mjs <minutes> <category>[,<category>...]
import fs from 'node:fs';
const DIR = '/tmp/catalog-curate3';
const [minutesArg, catsArg] = process.argv.slice(2);
const cats = catsArg.split(',');
const deadline = Date.now() + Number(minutesArg) * 60_000;
const done = () => {
  const open = [];
  for (const cat of cats) for (let n = 1; n <= 5; n++) {
    const list = `${DIR}/older-${cat}-${n}.txt`;
    if (!fs.existsSync(list)) continue;
    const expected = fs.readFileSync(list, 'utf8').trim().split(/\s+/).filter(Boolean);
    const file = `${DIR}/strength3-${cat}-${n}.txt`;
    const judged = fs.existsSync(file) ? new Set(fs.readFileSync(file, 'utf8').split('\n').map((line) => line.trim().split(/\s+/)[0])) : new Set();
    const left = expected.filter((id) => !judged.has(id)).length;
    if (left) open.push(`${cat}-${n}: ${left} left`);
  }
  return open;
};
let open = done();
while (open.length && Date.now() < deadline) {
  await new Promise((resolve) => setTimeout(resolve, 30_000));
  open = done();
}
console.log(`${new Date().toISOString().slice(11, 19)} UTC: ${open.length ? `time is up, still open: ${open.join('; ')}` : `all slices of ${cats.join(', ')} are judged`}`);
