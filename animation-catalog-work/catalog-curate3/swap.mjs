// Curation round: replaces an unwritten new row with another idea of the same naming file, in
// place: same backlog position, same assignment-file line, same claim. For a row that must not
// be built after all (it repeats a pattern found later).
//   node /tmp/catalog-curate/swap.mjs <drop-id>=<add-id> [<drop-id>=<add-id> ...]
import fs from 'node:fs';

const ROOT = '/Users/billyribeiro/clones/animation-catalog';
const DIR = '/tmp/catalog-curate';
const swaps = process.argv.slice(2).map((arg) => arg.split('=')).filter((pair) => pair.length === 2);
if (!swaps.length) throw new Error('pass <drop-id>=<add-id> pairs');
const read = (file) => fs.readFileSync(file, 'utf8');
const idsOf = (file) => [...read(file).matchAll(/^- `([a-z]+\.[a-z0-9-]+)`/gm)].map((match) => match[1]);
const backlogFile = `${ROOT}/backlog.json`;
const claimsFile = `${ROOT}/reports/claims.json`;
const backlog = JSON.parse(read(backlogFile));
const claims = fs.existsSync(claimsFile) ? JSON.parse(read(claimsFile)) : {};
const index = new Map();
for (const [category, rows] of Object.entries(backlog)) rows.forEach((row, position) => index.set(row.id, { category, position }));
const fileOf = new Map();
const assignDir = `${DIR}/assign`;
if (fs.existsSync(assignDir)) for (const name of fs.readdirSync(assignDir)) for (const id of idsOf(`${assignDir}/${name}`)) fileOf.set(id, `${assignDir}/${name}`);
const named = {};
for (const name of fs.readdirSync(DIR).filter((entry) => /^names-[a-z]+\.json$/.test(entry))) {
  for (const row of JSON.parse(read(`${DIR}/${name}`))) named[row.id] = row;
}

const log = [];
for (const [drop, add] of swaps) {
  if (!index.has(drop)) throw new Error(`${drop} is not in backlog.json`);
  if (index.has(add)) throw new Error(`${add} is already in backlog.json`);
  if (!named[add]) throw new Error(`${add} is not in a naming file`);
  if (fs.existsSync(`${ROOT}/patterns/${drop.replace('.', '/')}`)) throw new Error(`${drop} is already written; swap by hand`);
  const { category, position } = index.get(drop);
  if (named[add].id.split('.')[0] !== category) throw new Error(`${add} is not a ${category} pattern`);
  const { wave } = backlog[category][position];
  backlog[category][position] = { id: add, brief: named[add].brief, wave };
  const file = fileOf.get(drop);
  if (file) {
    const line = new RegExp(`^- \`${drop.replace('.', '\\.')}\` — .*$`, 'm');
    const text = read(file);
    if (!line.test(text)) throw new Error(`${file} holds ${drop} but not as a "- \`id\` — brief" line`);
    fs.writeFileSync(file, text.replace(line, () => `- \`${add}\` — ${named[add].brief}`));
  }
  if (claims[drop] !== undefined) {
    claims[add] = claims[drop];
    delete claims[drop];
  }
  index.delete(drop);
  index.set(add, { category, position });
  log.push(`${drop}  ->  ${add}  (${file ? file.split('/').pop() : 'no assignment file'})`);
}
fs.writeFileSync(backlogFile, JSON.stringify(backlog, null, 2) + '\n');
fs.writeFileSync(claimsFile, JSON.stringify(claims, null, 2) + '\n');
console.log(log.join('\n'));
