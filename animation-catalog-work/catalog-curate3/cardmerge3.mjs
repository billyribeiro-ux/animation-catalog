// Stage 3: merges card-size probe results into the catalog's card-size.json for rows that were
// not part of the full run of 2026-12-06 (the rows of a stage 3 wave). A row that failed at the
// desktop card size joins `failures` (the gallery plays those at full size at every size); a row
// that failed at the phone card size and is not already there joins `phone.failures` (full size
// only while its card is that small). A row that passes now leaves the list it passed. Names of
// patterns no longer on disk are dropped from both lists. Nothing else in the file is changed.
//   node cardmerge3.mjs --desktop <results.jsonl> [--phone <results.jsonl>] [--write]
// Without --write it only prints what would change.
import fs from 'node:fs';

const ROOT = '/Users/billyribeiro/clones/animation-catalog';
const args = process.argv.slice(2);
const file = (flag) => {
  const at = args.indexOf(flag);
  if (at === -1) return null;
  if (!args[at + 1] || args[at + 1].startsWith('--')) throw new Error(`${flag} needs the path of a results file`);
  return args[at + 1];
};
const desktop = file('--desktop');
const phone = file('--phone');
const write = args.includes('--write');
if (!desktop && !phone) throw new Error('pass --desktop <results.jsonl> and/or --phone <results.jsonl>');
const read = (name) => fs.readFileSync(name, 'utf8').trim().split('\n').filter(Boolean).map((line) => JSON.parse(line));
const onDisk = (id) => fs.existsSync(`${ROOT}/patterns/${id.replace('.', '/')}/pattern.json`);

const cardFile = `${ROOT}/card-size.json`;
const card = JSON.parse(fs.readFileSync(cardFile, 'utf8'));
const full = new Set(card.failures ?? []);
const phoneOnly = new Set(card.phone?.failures ?? []);
const before = { full: full.size, phone: phoneOnly.size };
const added = { full: [], phone: [] };
const removed = { full: [], phone: [] };
const desktopSize = card.size ?? '391x220-dpr1';
const phoneSize = card.phone?.size ?? '358x201-dpr2';

if (desktop) {
  const rows = read(desktop);
  const size = rows.find((row) => row.size)?.size;
  if (size && size !== desktopSize) throw new Error(`the desktop results were taken at ${size}, the list describes ${desktopSize}`);
  for (const row of rows) {
    if (row.ok === true) {
      if (full.delete(row.id)) removed.full.push(row.id);
    } else if (!full.has(row.id)) {
      full.add(row.id);
      added.full.push(row.id);
    }
  }
}
if (phone) {
  const rows = read(phone);
  const size = rows.find((row) => row.size)?.size;
  if (size && size !== phoneSize) throw new Error(`the phone results were taken at ${size}, the list describes ${phoneSize}`);
  for (const row of rows) {
    if (row.ok === true) {
      if (phoneOnly.delete(row.id)) removed.phone.push(row.id);
    } else if (!full.has(row.id) && !phoneOnly.has(row.id)) {
      phoneOnly.add(row.id);
      added.phone.push(row.id);
    }
  }
}
const stale = { full: [...full].filter((id) => !onDisk(id)), phone: [...phoneOnly].filter((id) => !onDisk(id)) };
for (const id of stale.full) full.delete(id);
for (const id of stale.phone) phoneOnly.delete(id);

const stamp = new Date().toISOString().slice(0, 10);
const say = (ids) => (ids.length ? ids.join(' ') : 'none');
console.log(`full size at every size: ${before.full} -> ${full.size} (added ${added.full.length}: ${say(added.full)}; removed ${removed.full.length}: ${say(removed.full)}; retired names dropped: ${stale.full.length})`);
console.log(`full size on a phone-sized card only: ${before.phone} -> ${phoneOnly.size} (added ${added.phone.length}: ${say(added.phone)}; removed ${removed.phone.length}: ${say(removed.phone)}; retired names dropped: ${stale.phone.length})`);
if (!write) {
  console.log('dry run: card-size.json is unchanged');
  process.exit(0);
}
card.failures = [...full].sort();
card.phone = { ...(card.phone ?? {}), failures: [...phoneOnly].sort() };
const line = ` Rows added since (stage 3) were tried the same way; last merged ${stamp}.`;
for (const section of [card, card.phone]) {
  if (section && typeof section.note === 'string' && !section.note.includes('last merged')) section.note += line;
}
fs.writeFileSync(cardFile, JSON.stringify(card, null, 2) + '\n');
console.log(`card-size.json written (${cardFile})`);
