// Joins the two pair verdicts of a category and resolves chains.
//   node /tmp/catalog-curate/agree.mjs <category> [...category]
//   node /tmp/catalog-curate/agree.mjs --firm <category>   prints only the ids to retire
// A pair both rounds call "same" with the same loser is agreed. A loser that also wins another
// agreed pair is still retired (its own beater stays). An id that sits in a contested pair (both
// rounds say same, opposite winner) is not retired by this script: it goes on the look-by-eye list.
import fs from 'node:fs';

const DIR = '/tmp/catalog-curate';
const args = process.argv.slice(2);
const firmOnly = args[0] === '--firm';
const parse = (file) => {
  const map = new Map();
  if (!fs.existsSync(file)) return map;
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const match = line.match(/^([a-z]+\.[a-z0-9-]+) <> ([a-z]+\.[a-z0-9-]+) — (same, keep ([a-z]+\.[a-z0-9-]+)|distinct)/);
    if (!match) continue;
    const [, a, b, , keep] = match;
    if (match[3] === 'distinct') map.set([a, b].sort().join('|'), { a, b, keep: null });
    else if (keep === a || keep === b) map.set([a, b].sort().join('|'), { a, b, keep });
    else console.error(`ignoring a line whose kept id is not one of the pair: ${line}`);
  }
  return map;
};

for (const category of args.filter((arg) => arg !== '--firm')) {
  const one = parse(`${DIR}/pairs-verdict-${category}.txt`);
  const two = fs.existsSync(`${DIR}/pairs-verdict2-${category}.txt`)
    ? parse(`${DIR}/pairs-verdict2-${category}.txt`)
    : [1, 2, 3, 4, 5, 6].reduce((all, part) => {
        const file = `${DIR}/pairs-verdict2-${category}-${part}.txt`;
        return fs.existsSync(file) ? new Map([...all, ...parse(file)]) : all;
      }, new Map());
  const agreed = [];
  const contested = [];
  const distinct = [];
  const oneOnly = [];
  for (const [key, first] of one) {
    const second = two.get(key);
    if (!second) {
      oneOnly.push(first);
      continue;
    }
    if (first.keep && second.keep) {
      if (first.keep === second.keep) agreed.push({ ...first, loser: first.a === first.keep ? first.b : first.a });
      else contested.push(first);
    } else distinct.push({ ...first, rounds: `${first.keep ? 'same' : 'distinct'}+${second.keep ? 'same' : 'distinct'}` });
  }
  const beatenBy = new Map(agreed.map((pair) => [pair.loser, pair.keep]));
  const losers = [...beatenBy.keys()];
  const contestedIds = new Set(contested.flatMap((pair) => [pair.a, pair.b]));
  const firm = losers.filter((id) => !contestedIds.has(id));
  const look = [...contestedIds];
  // a cycle: the beater of a loser is itself beaten, all the way round
  const cycles = [];
  for (const id of firm) {
    const seen = [id];
    let at = beatenBy.get(id);
    while (at && beatenBy.has(at) && !seen.includes(at)) {
      seen.push(at);
      at = beatenBy.get(at);
    }
    if (at && seen.includes(at)) cycles.push([...seen.slice(seen.indexOf(at)), at].join(' -> '));
  }
  if (firmOnly) {
    console.log(firm.join('\n'));
    continue;
  }
  console.log(`\n== ${category}: ${one.size} pairs judged in round one, ${two.size} in round two`);
  console.log(`agreed pairs (${agreed.length}); firm retire list (${firm.length}): ${firm.join(' ')}`);
  console.log(`contested, opposite winner (${contested.length}): ${contested.map((p) => `${p.a} <> ${p.b}`).join('; ')}`);
  console.log(`stay (${distinct.length}): ${distinct.map((p) => `${p.a} <> ${p.b} [${p.rounds}]`).join('; ')}`);
  if (oneOnly.length) console.log(`not yet judged in round two (${oneOnly.length}): ${oneOnly.map((p) => `${p.a} <> ${p.b}`).join('; ')}`);
  if (cycles.length) console.log(`CYCLES, decide by eye: ${cycles.join(' | ')}`);
}
