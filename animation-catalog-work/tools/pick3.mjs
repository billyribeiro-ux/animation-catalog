// Stage 3: chooses the ideas that will replace a category's retired patterns, without an agent in
// the loop. For every idea it computes, by the thresholds of the four naming scripts, whether its
// name or brief reads like an existing pattern of its own category (validate.mjs) or of another
// (cross.mjs, keyword3.mjs), or like another new idea (validate.mjs within a category,
// overlap.mjs across categories). Ideas are read lens by lens in turn (a, b, c) so the three
// namers contribute evenly. An idea without a flag is taken first; a flagged idea only when the
// clean ones do not fill the need, and every flagged idea is listed for the lead's eye.
//   node pick3.mjs <category>=<need>[,<category>=<need> ...] [--write]
// Writes picked-<category>.txt (the order taken) and flagged-<category>.txt next to the names
// files; with --write also rewrites names-<category>.json in that order (taken, clean rest,
// flagged rest), so merge.mjs takes the first rows.
import fs from 'node:fs';

const ROOT = '/Users/billyribeiro/clones/animation-catalog';
const WORK = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3';
const args = process.argv.slice(2);
const write = args.includes('--write');
const wanted = args.filter((arg) => !arg.startsWith('--')).flatMap((arg) => arg.split(',')).filter((part) => part.includes('=')).map((part) => part.split('=')).map(([category, need]) => [category, Number(need)]);
if (!wanted.length) throw new Error('name <category>=<need> pairs, for example gl=63,transition=81');
const backlog = JSON.parse(fs.readFileSync(`${ROOT}/backlog.json`, 'utf8'));
const catalog = JSON.parse(fs.readFileSync(`${ROOT}/catalog.json`, 'utf8'));
const LIBRARY = new Set(['shader', 'three', 'canvas', 'gpu', 'css', 'webgl', 'gl', 'svg', 'dom', 'gsap', 'instanced', 'powered', 'based']);
const STOP = new Set('with that this from into over under while when each their they them then than about across after before behind below above through during within without against between among because where which would should could onto upon along toward towards round around your its have been will would also more most very'.split(' '));
const GENERIC = new Set('canvas gl scroll text image transition ui pointer reveal effect animation animated 2d 3d the a an of on in to with and for from into over under out up down by'.split(' '));
const nameWords = (id) => new Set(id.split('.').pop().split('-').filter((word) => !LIBRARY.has(word) && !GENERIC.has(word)));
const textWords = (text) => new Set((text.toLowerCase().match(/[a-z][a-z]{3,}/g) || []).filter((word) => !STOP.has(word)));
const jaccard = (a, b) => { let inter = 0; for (const word of a) if (b.has(word)) inter++; return inter / (a.size + b.size - inter || 1); };
const shared = (a, b) => [...a].filter((word) => b.has(word)).length;
const existing = Object.entries(backlog).flatMap(([category, rows]) => rows.map((row) => ({ ...row, category })));
const known = new Set(existing.map((row) => row.id));
const existingNames = existing.map((row) => ({ id: row.id, category: row.category, words: nameWords(row.id) }));
const summaries = catalog.map((pattern) => ({ id: pattern.id, category: pattern.category, words: textWords(`${pattern.summary} ${(pattern.tags || []).join(' ')}`) }));
const ideasOf = (category) => {
  const lenses = ['a', 'b', 'c'].map((lens) => `${WORK}/j4/n-${category}-${lens}.json`).filter((file) => fs.existsSync(file)).map((file) => JSON.parse(fs.readFileSync(file, 'utf8')));
  if (lenses.length !== 3) return JSON.parse(fs.readFileSync(`${WORK}/names-${category}.json`, 'utf8')).map((row) => ({ ...row, lens: 'merged' }));
  const out = [];
  const seen = new Set();
  const longest = Math.max(...lenses.map((list) => list.length));
  for (let index = 0; index < longest; index++) {
    lenses.forEach((list, lensIndex) => {
      const row = list[index];
      if (row && !seen.has(row.id)) { seen.add(row.id); out.push({ ...row, lens: 'abc'[lensIndex] }); }
    });
  }
  return out;
};
// The new ideas already taken, for the cross-category check between new ideas.
const newTaken = [];
for (const [category, need] of wanted) {
  const rows = ideasOf(category);
  const scored = rows.map((row) => {
    const id = String(row?.id ?? '');
    const brief = String(row?.brief ?? '').trim();
    const name = nameWords(id);
    const words = textWords(brief);
    const flags = [];
    if (!new RegExp(`^${category}\\.[a-z0-9]+(?:-[a-z0-9]+)*$`).test(id)) flags.push('id shape');
    if (known.has(id)) flags.push('already in backlog');
    const count = brief.split(/\s+/).filter(Boolean).length;
    if (count < 14 || brief.length > 260) flags.push(`brief ${count} words, ${brief.length} characters`);
    for (const other of existingNames) {
      const sim = jaccard(name, other.words);
      const both = shared(name, other.words);
      if (sim >= 0.5 || both >= 2) flags.push(`name like ${other.id}${other.category === category ? '' : ' (other category)'} (${sim >= 0.5 ? sim.toFixed(2) : `${both} shared words`})`);
    }
    for (const other of summaries) {
      const sim = jaccard(words, other.words);
      const same = other.category === category;
      if (sim >= (same ? 0.34 : 0.25)) flags.push(`brief like ${other.id} (${sim.toFixed(2)}${same ? '' : ', other category'})`);
    }
    for (const other of newTaken) {
      const sim = jaccard(name, other.name);
      const both = shared(name, other.name);
      const text = jaccard(words, other.words);
      if (sim >= 0.5 || both >= 2 || text >= 0.4) flags.push(`like new idea ${other.id}${other.category === category ? '' : ' (other category)'} (${sim >= 0.5 ? `name ${sim.toFixed(2)}` : both >= 2 ? `${both} shared name words` : `brief ${text.toFixed(2)}`})`);
    }
    return { id, brief, name, words, flags, lens: row?.lens };
  });
  for (let i = 0; i < scored.length; i++) for (let j = 0; j < i; j++) {
    const text = jaccard(scored[i].words, scored[j].words);
    const sim = jaccard(scored[i].name, scored[j].name);
    const both = shared(scored[i].name, scored[j].name);
    if (text >= 0.4 || sim >= 0.5 || both >= 2) scored[i].flags.push(`reads like new idea ${scored[j].id} (${text >= 0.4 ? `brief ${text.toFixed(2)}` : sim >= 0.5 ? `name ${sim.toFixed(2)}` : `${both} shared name words`})`);
  }
  const clean = scored.filter((row) => !row.flags.length);
  const flagged = scored.filter((row) => row.flags.length);
  const taken = clean.slice(0, need);
  const extra = clean.length < need ? flagged.slice(0, need - taken.length) : [];
  taken.push(...extra);
  for (const row of taken) newTaken.push({ id: row.id, category, name: row.name, words: row.words });
  const mix = {};
  for (const row of taken) mix[row.lens] = (mix[row.lens] ?? 0) + 1;
  fs.writeFileSync(`${WORK}/picked-${category}.txt`, taken.map((row) => `- \`${row.id}\` — ${row.brief}`).join('\n') + '\n');
  fs.writeFileSync(`${WORK}/flagged-${category}.txt`, flagged.map((row) => `${taken.includes(row) ? 'TAKEN ' : '      '}${row.id} — ${row.flags.join('; ')}`).join('\n') + (flagged.length ? '\n' : ''));
  if (write) {
    const rest = [...clean.slice(need), ...flagged.filter((row) => !taken.includes(row))];
    fs.writeFileSync(`${WORK}/names-${category}.json`, JSON.stringify([...taken, ...rest].map(({ id, brief }) => ({ id, brief })), null, 2) + '\n');
  }
  console.log(`${category}: need ${need}; ideas ${rows.length}; clean ${clean.length}, flagged ${flagged.length}; taken ${taken.length} (${taken.length - extra.length} clean, ${extra.length} flagged); lenses ${JSON.stringify(mix)}${write ? '; names file rewritten' : ''}`);
}
