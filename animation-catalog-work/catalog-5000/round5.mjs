// The 5,000 round: bookkeeping for the new patterns. They are wave 70 rows of backlog.json.
//   node round5.mjs add <ideas file> [...]     put rows into backlog.json as wave 70 (idempotent)
//   node round5.mjs assign <tag> <file>       copy an assignment file to assign/<tag>.txt and claim its ids
//   node round5.mjs claim <file> [...]        refresh the claims of the ids in the files
//   node round5.mjs good <id> [...]           add ids to good5.txt (no duplicates)
//   node round5.mjs checklist                 write CHECKLIST.md and print the summary
// An assignment or ideas file holds lines of the form "- `category.name` — brief".
import fs from 'node:fs';
import path from 'node:path';

const ROOT = '/Users/billyribeiro/clones/animation-catalog';
const WORK = '/Users/billyribeiro/clones/animation-catalog-work/catalog-5000';
const WAVE = 70;
const NEED = 25;
const CATEGORIES = ['scroll', 'gl', 'text', 'image', 'transition', 'canvas', 'pointer', 'ui'];
const [command, ...args] = process.argv.slice(2);
const read = (name) => (fs.existsSync(path.join(WORK, name)) ? fs.readFileSync(path.join(WORK, name), 'utf8') : '');
const lines = (text) => text.split('\n').map((line) => line.trim()).filter(Boolean);
const idIn = (line) => line.match(/([a-z]+\.[a-z0-9.-]+)/)?.[1];
const briefOf = (line) => line.replace(/^- `[a-z]+\.[a-z0-9.-]+` — /, '').trim();
const onDisk = (id) => fs.existsSync(`${ROOT}/patterns/${id.split('.')[0]}/${id.split('.').slice(1).join('.')}/pattern.json`);
const readBacklog = () => JSON.parse(fs.readFileSync(`${ROOT}/backlog.json`, 'utf8'));
const writeBacklog = (backlog) => fs.writeFileSync(`${ROOT}/backlog.json`, JSON.stringify(backlog, null, 2) + '\n');
const readClaims = () => (fs.existsSync(`${ROOT}/reports/claims.json`) ? JSON.parse(fs.readFileSync(`${ROOT}/reports/claims.json`, 'utf8')) : {});
const writeClaims = (claims) => fs.writeFileSync(`${ROOT}/reports/claims.json`, JSON.stringify(claims, null, 2) + '\n');
const ideas = (file) => lines(fs.readFileSync(file, 'utf8')).map((line) => ({ line, id: idIn(line), brief: briefOf(line) })).filter((row) => row.id && row.brief);

if (command === 'add') {
  const backlog = readBacklog();
  let added = 0;
  let kept = 0;
  for (const file of args) {
    for (const { line, id, brief } of ideas(path.resolve(file))) {
      const category = id.split('.')[0];
      if (!CATEGORIES.includes(category)) throw new Error(`${id}: unknown category`);
      if (onDisk(id)) { console.log(`on disk already, not added: ${id}`); continue; }
      if (!backlog[category]) backlog[category] = [];
      const row = backlog[category].find((item) => item.id === id);
      if (row) {
        if (row.wave === WAVE && row.brief === brief) { kept++; continue; }
        if (row.wave === WAVE) throw new Error(`${id}: already a wave ${WAVE} row with another brief`);
        Object.assign(row, { brief, wave: WAVE });
        console.log(`taken over from the old stock: ${id}`);
        added++;
        continue;
      }
      backlog[category].push({ id, brief, wave: WAVE });
      added++;
    }
  }
  writeBacklog(backlog);
  console.log(`backlog.json: ${added} rows added as wave ${WAVE}, ${kept} already there`);
} else if (command === 'assign') {
  const [tag, file] = args;
  if (!tag || !file) throw new Error('name a tag and a file');
  const rows = ideas(path.resolve(file));
  const backlog = readBacklog();
  for (const { id } of rows) {
    const row = backlog[id.split('.')[0]]?.find((item) => item.id === id);
    if (!row) throw new Error(`${id}: not in backlog.json (run add first)`);
  }
  fs.mkdirSync(path.join(WORK, 'assign'), { recursive: true });
  const out = path.join(WORK, 'assign', `${tag}.txt`);
  if (fs.existsSync(out)) throw new Error(`${out} exists`);
  fs.writeFileSync(out, `${rows.map((row) => row.line).join('\n')}\n`);
  const claims = readClaims();
  for (const { id } of rows) claims[id] = Date.now();
  writeClaims(claims);
  console.log(`${out}: ${rows.length} rows, claims set: ${rows.map((row) => row.id).join(', ')}`);
} else if (command === 'claim') {
  const claims = readClaims();
  let n = 0;
  for (const file of args) for (const { id } of ideas(path.resolve(file))) { claims[id] = Date.now(); n++; }
  writeClaims(claims);
  console.log(`claims refreshed for ${n} ids`);
} else if (command === 'good') {
  const file = path.join(WORK, 'good5.txt');
  const have = new Set(lines(read('good5.txt')));
  let n = 0;
  for (const id of args) if (!have.has(id)) { have.add(id); n++; }
  fs.writeFileSync(file, [...have].join('\n') + '\n');
  console.log(`good5.txt: +${n}, ${have.size} ids`);
} else if (command === 'checklist') {
  const backlog = readBacklog();
  const good = new Set(lines(read('good5.txt')));
  const dropped = new Set(lines(read('dropped5.txt')).map(idIn).filter(Boolean));
  const assigned = new Map();
  const assignDir = path.join(WORK, 'assign');
  for (const file of fs.readdirSync(assignDir).filter((name) => name.endsWith('.txt')).sort()) {
    for (const id of lines(fs.readFileSync(path.join(assignDir, file), 'utf8')).map(idIn).filter(Boolean)) assigned.set(id, file.replace('.txt', ''));
  }
  const total = CATEGORIES.reduce((sum, category) => sum + fs.readdirSync(`${ROOT}/patterns/${category}`).length, 0);
  const summary = ['| category | to add | good | assigned, not judged | unassigned | dropped | on disk |', '|---|---|---|---|---|---|---|'];
  const body = [];
  const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
  for (const category of CATEGORIES) {
    const rows = backlog[category].filter((row) => row.wave === WAVE);
    const done = rows.filter((row) => good.has(row.id));
    const open = rows.filter((row) => !good.has(row.id) && assigned.has(row.id) && !dropped.has(row.id));
    const gone = rows.filter((row) => dropped.has(row.id));
    const waiting = rows.filter((row) => !good.has(row.id) && !assigned.has(row.id) && !dropped.has(row.id)).map((row) => row.id);
    const disk = fs.readdirSync(`${ROOT}/patterns/${category}`).length;
    summary.push(`| ${category} | ${NEED} | ${done.length} | ${open.length} | ${waiting.length} | ${gone.length} | ${disk} |`);
    body.push(`## ${category} (${NEED} to add: ${done.length} good, ${open.length} in work, ${waiting.length} unassigned, ${gone.length} dropped; ${disk} on disk)`, '');
    for (const row of done) body.push(`- [x] ${row.id}`);
    for (const row of open) body.push(`- [~] ${row.id} — ${assigned.get(row.id)}`);
    for (const row of gone) body.push(`- [ ] dropped: ${row.id}`);
    if (waiting.length) body.push('- [ ] not assigned yet, in order:', ...waiting.map((id) => `    ${id},`));
    body.push('');
  }
  const sum = (at) => summary.slice(2).reduce((total, line) => total + Number(line.split('|')[at + 1]), 0);
  const state = `The 5,000 round: ${sum(2)} of ${CATEGORIES.length * NEED} new patterns good on both reads; ${total} patterns on disk of ${5000 - CATEGORIES.length * NEED + CATEGORIES.length * NEED}.`;
  const text = [
    `# The 5,000 round: 200 new patterns, 25 a category (wave ${WAVE}). Generated ${now} UTC by round5.mjs`,
    '',
    'Regenerate with `node round5.mjs checklist` in this folder; edit nothing in this file.',
    'A row is good only when an independent reader and the lead both passed its three frames (good5.txt).',
    'The bar is the catalog\'s highest: a signature moment, a real mechanism, three stills that are three pictures, and nothing on disk showing the same scene with the same action.',
    '',
    `**${state}**`,
    '',
    '| category | to add | good | assigned, not judged | unassigned | dropped | on disk |',
    '|---|---|---|---|---|---|---|',
    ...summary.slice(2),
    '',
    ...body,
  ].join('\n');
  fs.writeFileSync(path.join(WORK, 'CHECKLIST.md'), text);
  console.log(state);
  for (const line of summary.slice(2)) console.log(line.split('|').slice(1, -1).map((cell) => cell.trim()).join(' / '));
} else {
  console.log('commands: add <file...> | assign <tag> <file> | claim <file...> | good <id...> | checklist');
}
