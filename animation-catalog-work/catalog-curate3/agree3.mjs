// Joins the verdicts of stage 3 for a category and resolves chains.
//   node /Users/billyribeiro/clones/animation-catalog-work/catalog-curate3/agree3.mjs <category> [...category]
//   node /Users/billyribeiro/clones/animation-catalog-work/catalog-curate3/agree3.mjs --firm <category>   prints only the ids to retire
//   node /Users/billyribeiro/clones/animation-catalog-work/catalog-curate3/agree3.mjs --contested <category>   prints the contested pairs, one a line: <a> <> <b>
// Round one: every pairs-verdict3-<cat>*.txt (pair judges, and family verdicts through
// famedges3.mjs). Round two: every pairs-verdict32-<cat>*.txt.
// A pair a strength judge named (lead "judge" in the pair plan) is settled by one pair verdict;
// every other pair needs two. Both rounds "same" with the same loser: agreed. Both "same",
// opposite winner: contested, unless the lead has ruled on it in rule/rulings3.txt (the last
// line for a pair wins): "same, keep <id>" retires the other id, "same, retire both" retires
// both, "distinct" keeps both. One round says distinct: stays. A loser that also wins
// another agreed pair is still retired (its own beater stays).
// An id named in exempt3.txt is never retired: its beater is retired in its place.
import fs from 'node:fs';
const DIR = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3';
const args = process.argv.slice(2);
const firmOnly = args[0] === '--firm';
const contestedOnly = args.includes('--contested');
const key = (a, b) => [a, b].sort().join('|');
const rulings = new Map();
const rulingFile = `${DIR}/rule/rulings3.txt`;
if (fs.existsSync(rulingFile)) {
  for (const line of fs.readFileSync(rulingFile, 'utf8').split('\n')) {
    const match = line.match(/^([a-z]+\.[a-z0-9-]+) <> ([a-z]+\.[a-z0-9-]+) — (same, keep ([a-z]+\.[a-z0-9-]+)|same, retire both|distinct)$/);
    if (match) rulings.set(key(match[1], match[2]), { keep: match[4] ?? (match[3] === 'distinct' ? null : 'both') });
  }
}
const parse = (file) => {
  const map = new Map();
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const match = line.match(/^([a-z]+\.[a-z0-9-]+) <> ([a-z]+\.[a-z0-9-]+) — (same, keep ([a-z]+\.[a-z0-9-]+)|distinct)/);
    if (!match) continue;
    const [, a, b, , keep] = match;
    if (match[3] === 'distinct') map.set(key(a, b), { a, b, keep: null });
    else if (keep === a || keep === b) map.set(key(a, b), { a, b, keep });
    else console.error(`ignoring a line whose kept id is not one of the pair: ${line}`);
  }
  return map;
};
const round = (prefix) => fs.readdirSync(DIR).filter((name) => name.startsWith(prefix) && name.endsWith('.txt')).reduce((all, name) => new Map([...all, ...parse(`${DIR}/${name}`)]), new Map());
const leads = (category) => {
  const map = new Map();
  for (const name of fs.readdirSync(DIR).filter((item) => item.startsWith(`pairplan3-${category}-`) && !item.includes('-ids-'))) {
    for (const line of fs.readFileSync(`${DIR}/${name}`, 'utf8').split('\n').filter(Boolean)) {
      const [lead, a, b] = line.trim().split(/\s+/);
      if (a && b) map.set(key(a, b), lead);
    }
  }
  return map;
};
for (const category of args.filter((arg) => !['--firm', '--contested'].includes(arg))) {
  const one = round(`pairs-verdict3-${category}-`);
  const two = round(`pairs-verdict32-${category}-`);
  const leadOf = leads(category);
  const agreed = []; const contested = []; const stayTwice = []; const stayOnce = []; const waiting = [];
  for (const [pairKey, first] of one) {
    const second = two.get(pairKey);
    if (second) {
      if (first.keep && second.keep) (first.keep === second.keep ? agreed : contested).push({ ...first, loser: first.a === first.keep ? first.b : first.a });
      else stayTwice.push(first);
    } else if (first.keep) {
      if (leadOf.get(pairKey) === 'judge') agreed.push({ ...first, loser: first.a === first.keep ? first.b : first.a });
      else waiting.push(first);
    } else stayOnce.push(first);
  }
  const planned = fs.readdirSync(DIR).filter((name) => name.startsWith(`pairplan3-${category}-`) && !name.includes('-ids-')).reduce((sum, name) => sum + fs.readFileSync(`${DIR}/${name}`, 'utf8').split('\n').filter(Boolean).length, 0);
  const contestedAll = contested.slice();
  const ruledKept = []; const ruledBoth = []; const ruledApart = [];
  for (const pair of contested) {
    const ruling = rulings.get(key(pair.a, pair.b));
    if (!ruling) continue;
    if (ruling.keep === 'both') { for (const id of [pair.a, pair.b]) agreed.push({ ...pair, keep: 'retire both', loser: id }); ruledBoth.push(pair); }
    else if (ruling.keep) { agreed.push({ ...pair, keep: ruling.keep, loser: ruling.keep === pair.a ? pair.b : pair.a }); ruledKept.push({ ...pair, keep: ruling.keep }); }
    else ruledApart.push(pair);
  }
  contested.length = 0; contested.push(...contestedAll.filter((pair) => !rulings.has(key(pair.a, pair.b))));
  const beatenBy = new Map(agreed.map((pair) => [pair.loser, pair.keep]));
  if (contestedOnly) { console.log(contestedAll.map((pair) => `${pair.a} <> ${pair.b}`).join('\n')); continue; }
  const contestedIds = new Set(contested.flatMap((pair) => [pair.a, pair.b]));
  const firm = [...beatenBy.keys()].filter((id) => !contestedIds.has(id));
  const cycles = [];
  for (const id of firm) {
    const seen = [id];
    let at = beatenBy.get(id);
    while (at && beatenBy.has(at) && !seen.includes(at)) { seen.push(at); at = beatenBy.get(at); }
    if (at && seen.includes(at)) cycles.push([...seen.slice(seen.indexOf(at)), at].join(' -> '));
  }
  const exempt = new Set(fs.existsSync(`${DIR}/exempt3.txt`) ? fs.readFileSync(`${DIR}/exempt3.txt`, 'utf8').split('\n').map((id) => id.trim()).filter(Boolean) : []);
  const hit = firm.filter((id) => exempt.has(id));
  const retired = new Set(firm.filter((id) => !exempt.has(id)));
  for (const id of hit) { const beater = beatenBy.get(id); if (/^[a-z]+\.[a-z0-9-]+$/.test(beater) && !exempt.has(beater)) retired.add(beater); }
  if (firmOnly) { console.log([...retired].join('\n')); continue; }
  console.log(`\n== ${category}: ${planned} pairs planned, ${leadOf.size} with a lead; round one ${one.size} verdicts, round two ${two.size}`);
  console.log(`agreed or ruled, loser out (${firm.length}): ${firm.join(' ')}`);
  if (hit.length) console.log(`EXEMPT (named in the catalog's own documents) yet on that list, keep it and retire its twin instead: ${hit.map((id) => `${id} (beaten by ${beatenBy.get(id)})`).join('; ')}`);
  console.log(`retire list after the exempt rule (${retired.size})`);
  console.log(`contested, opposite winner, no ruling yet (${contested.length}): ${contested.map((p) => `${p.a} <> ${p.b}`).join('; ')}`);
  if (ruledKept.length) console.log(`ruled by the lead, keep one (${ruledKept.length}): ${ruledKept.map((p) => `${p.a} <> ${p.b} keep ${p.keep}`).join('; ')}`);
  if (ruledBoth.length) console.log(`ruled by the lead, retire both (${ruledBoth.length}): ${ruledBoth.map((p) => `${p.a} <> ${p.b}`).join('; ')}`);
  if (ruledApart.length) console.log(`ruled by the lead, distinct, keep both (${ruledApart.length}): ${ruledApart.map((p) => `${p.a} <> ${p.b}`).join('; ')}`);
  console.log(`stay: ${stayTwice.length} judged twice, ${stayOnce.length} called distinct in round one`);
  console.log(`waiting for a second verdict (${waiting.length}): ${waiting.map((p) => `${p.a} <> ${p.b} [${leadOf.get(key(p.a, p.b))}]`).join('; ')}`);
  const judgedKeys = new Set(one.keys());
  const todo = [...leadOf.entries()].filter(([pairKey]) => !judgedKeys.has(pairKey)).map(([, lead]) => lead);
  console.log(`not yet judged in round one: ${todo.length} (${todo.filter((lead) => lead === 'judge').length} judge leads, ${todo.filter((lead) => lead === 'name').length} name leads)`);
  if (cycles.length) console.log(`CYCLES, decide by eye: ${cycles.join(' | ')}`);
}
