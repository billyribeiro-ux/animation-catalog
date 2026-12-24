// briefpairs: the repeat check before a wave is given out. neighbours.mjs reads only patterns on
// disk, so it cannot see a row that is not written yet and pairrule5 then reports "no pairs" for
// a whole wave however many repeats it holds (wave 7, 2026-12-12). This scores the brief of every
// id named in the given files ("- `id` — brief", the assignment format) against the summary and
// tags of each pattern on disk, and against the other briefs of the same files, by the same
// rarity-weighted word overlap as neighbours.mjs. A brief's words that no pattern on disk shares
// are left out of its vector: they cannot raise a score and would only lower every one.
// Read-only. Prints, for each id, its closest patterns on disk, then the pairs among the ids.
//   node tools/briefpairs.mjs <file>[,<file>...] [min=0.10] [top=3]
//          (files are relative to catalog-curate3; a path with a slash is taken as given)
import fs from 'node:fs';
import path from 'node:path';

const ROOT = '/Users/billyribeiro/clones/animation-catalog';
const WORK = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3';
const [fileArg, minArg, topArg] = process.argv.slice(2);
if (!fileArg) throw new Error('name the assignment or picked files');
const min = Number(minArg ?? 0.1);
const top = Number(topArg ?? 3);
const STOP = new Set('a an and the of to in on with from for by as at into over under through its it is are be that this when where while so one two each every pattern scroll page view image text effect element'.split(' '));
const words = (text) => (text.toLowerCase().match(/[a-z][a-z'-]{2,}/g) ?? []).filter((word) => !STOP.has(word)).map((word) => word.replace(/(ing|s|ed)$/, ''));

const disk = [];
for (const category of fs.readdirSync(`${ROOT}/patterns`)) {
  for (const name of fs.readdirSync(`${ROOT}/patterns/${category}`)) {
    try {
      const pattern = JSON.parse(fs.readFileSync(`${ROOT}/patterns/${category}/${name}/pattern.json`, 'utf8'));
      disk.push({ id: `${category}.${name}`, category, tokens: words(`${pattern.summary} ${(pattern.tags ?? []).join(' ')}`), summaryOf: String(pattern.summary ?? '') });
    } catch {}
  }
}
const frequency = new Map();
for (const row of disk) for (const token of new Set(row.tokens)) frequency.set(token, (frequency.get(token) ?? 0) + 1);
const vector = (tokens) => {
  const weights = new Map();
  for (const token of tokens) weights.set(token, (weights.get(token) ?? 0) + Math.log(disk.length / (frequency.get(token) ?? 1)));
  const norm = Math.sqrt([...weights.values()].reduce((sum, value) => sum + value * value, 0)) || 1;
  return new Map([...weights].map(([token, value]) => [token, value / norm]));
};
const known = (tokens) => tokens.filter((token) => frequency.has(token));
const cosine = (a, b) => {
  let score = 0;
  for (const [token, value] of a) score += value * (b.get(token) ?? 0);
  return score;
};

const fresh = [];
for (const file of fileArg.split(',')) {
  const full = file.includes('/') ? path.resolve(file) : path.join(WORK, file);
  for (const line of fs.readFileSync(full, 'utf8').split('\n')) {
    const match = line.match(/^- `([a-z0-9.-]+)`\s+.?\s+(.*)$/);
    if (match) fresh.push({ id: match[1], category: match[1].slice(0, match[1].indexOf('.')), brief: match[2], onDisk: fs.existsSync(path.join(ROOT, 'patterns', ...match[1].split('.'))) });
  }
}
if (!fresh.length) throw new Error('no "- `id` — brief" lines found');
for (const row of fresh) {
  const nameWords = row.id.slice(row.id.indexOf('.') + 1).split('-');
  row.tokens = known(words(row.brief)).concat(known(nameWords));
  row.vector = vector(row.tokens);
}
const diskVectors = disk.map((row) => ({ ...row, vector: vector(row.tokens) }));

// Name words shared with a pattern on disk. The calibration on wave 6 (2026-12-12) found the
// sandblast stencil repeat at 0.45 and missed the palimpsest one (under 0.19 against the older
// palimpsest row: one subject, two vocabularies), so a rare word shared by two ids is read as
// well. A word that many ids of a category use (hover, split, reveal) says nothing.
const RARE = 8;
const nameWords = new Map();
for (const row of disk) nameWords.set(row.id, [...new Set(words(row.id.slice(row.category.length + 1).replace(/-/g, ' ')))]);
const uses = new Map();
for (const [id, tokens] of nameWords) for (const token of tokens) uses.set(token, (uses.get(token) ?? 0) + 1);

console.log(`${diskVectors.length} patterns on disk; ${fresh.length} briefs read (${fresh.filter((row) => row.onDisk).length} of them already written)`);
let raised = 0;
for (const row of fresh) {
  const marks = [];
  if (!row.tokens.length) marks.push('its brief shares no word with the catalog');
  const near = row.tokens.length
    ? diskVectors.filter((other) => other.id !== row.id).map((other) => ({ id: other.id, score: cosine(row.vector, other.vector), same: other.category === row.category, summaryOf: other.summaryOf })).sort((a, b) => b.score - a.score)
    : [];
  console.log(`${row.id.padEnd(50)} ${near.slice(0, top).map((other) => `${other.same ? '' : '(x) '}${other.id} ${other.score.toFixed(2)}`).join('  |  ')}${marks.length ? `  [${marks.join('; ')}]` : ''}`);
  const mine = new Set(words(row.id.slice(row.category.length + 1).replace(/-/g, ' ')));
  for (const token of mine) {
    if ((uses.get(token) ?? 0) > RARE) continue;
    const others = [...nameWords].filter(([id, tokens]) => id !== row.id && tokens.includes(token)).map(([id]) => id);
    if (!others.length) continue;
    raised++;
    console.log(`    name word "${token}" also in: ${others.slice(0, 6).join(', ')}`);
  }
  for (const other of near) {
    if (other.score < min) break;
    raised++;
    console.log(`    ${other.score.toFixed(2)} ${other.id}`);
    console.log(`      brief:   ${row.brief.slice(0, 240)}`);
    console.log(`      on disk: ${other.summaryOf.slice(0, 240)}`);
  }
}
const pairs = [];
for (const a of fresh) for (const b of fresh) {
  if (a.id >= b.id) continue;
  pairs.push({ a: a.id, b: b.id, score: cosine(a.vector, b.vector) });
}
const list = pairs.filter((pair) => pair.score >= min).sort((x, y) => y.score - x.score);
console.log(`pairs among the ${fresh.length} briefs at ${min} or above: ${list.length}`);
for (const pair of list) {
  raised++;
  console.log(`  ${pair.a}  ${pair.b}  ${pair.score.toFixed(2)}`);
}
console.log(`raised: ${raised}`);
