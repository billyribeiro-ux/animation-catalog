// One-shot batch judges for stage 3, written after the model limit of 2026-12-06. A judge reads
// every file of a batch in one batch of parallel reads and answers once, instead of working
// pattern by pattern over many turns; each turn of a judge sends its whole context again, so
// turns, not patterns, were the cost.
//   node judge4.mjs strength <category> [--per 24] [--batches 3] [--write]
//     lists the older patterns of the category that have no grade yet, cuts them into batches of
//     `per`, writes j4/s-<cat>-<k>.sum.txt (one line per pattern: its row number, id and summary)
//     and j4/s-<cat>-<k>-<n>.png (three rows of three frames per image at 512×288, the row
//     number in the margin; frames are cut once from the previews with sips into j4/frames/),
//     groups `batches` batches (three by default) into one job for one judge. Without --write it only counts.
//   node judge4.mjs messages <category> [--batches 3]
//     prints the message of every judge's job from the batch list.
//   node judge4.mjs status [<category>]
//     which batches are built, answered (j4/s-<cat>-<k>.out.txt) and collected.
//   node judge4.mjs collect [<category>]
//     appends the lines of every answered batch not collected yet to the slice files
//     strength3-<cat>-<n>.txt and families3-<cat>-<n>.txt; an id is never written twice.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { load } from '/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs';

const WORK = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3';
const CATALOG = '/Users/billyribeiro/clones/animation-catalog';
const J4 = path.join(WORK, 'j4');
const ID = /^[a-z]+\.[a-z0-9-]+$/;
const CATEGORIES = ['canvas', 'gl', 'image', 'pointer', 'scroll', 'text', 'transition', 'ui'];
const [command, categoryArgument, ...flags] = process.argv.slice(2);
const number = (name, fallback) => { const at = flags.indexOf(name); return at === -1 ? fallback : Number(flags[at + 1]); };
const read = (file) => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '');
const lines = (file) => read(file).split('\n').map((line) => line.trim()).filter(Boolean);
const slicesOf = (category) => fs.readdirSync(WORK).filter((name) => new RegExp(`^older-${category}-\\d+\\.txt$`).test(name)).sort()
  .map((name) => ({ n: /(\d+)\.txt$/.exec(name)[1], ids: read(path.join(WORK, name)).split(/\s+/).filter(Boolean) }));
const sliceOf = (category, id) => slicesOf(category).find((slice) => slice.ids.includes(id))?.n;
const graded = (category) => new Set(slicesOf(category).flatMap((slice) => lines(path.join(WORK, `strength3-${category}-${slice.n}.txt`)).map((line) => line.split(/\s+/)[0]).filter((id) => ID.test(id))));
const batchesBuilt = (category) => (fs.existsSync(J4) ? fs.readdirSync(J4) : []).filter((name) => new RegExp(`^s-${category}-\\d+\\.sum\\.txt$`).test(name)).map((name) => Number(/-(\d+)\.sum/.exec(name)[1])).sort((a, b) => a - b);
const batchIds = (category, k) => lines(path.join(J4, `s-${category}-${k}.sum.txt`)).map((line) => /(?:^|\.)\s*([a-z]+\.[a-z0-9-]+)\s+—/.exec(line)?.[1]).filter(Boolean);
const done = new Set(lines(path.join(J4, 'collected.txt')));
const jobsOf = (category, perJob) => lines(path.join(J4, `jobs-strength-${category}.txt`)).map((line) => JSON.parse(line)).filter((job) => job.category === category)
  .map((job, at, all) => ({ ...job, group: Math.floor(at / perJob), first: all[Math.floor(at / perJob) * perJob].name, last: all[Math.min(all.length, (Math.floor(at / perJob) + 1) * perJob) - 1].name }));
// A judge's message stays short: the files of its batches are in a job file it reads first.
const jobFileOf = (group) => path.join(J4, `job-${group[0].name}.txt`);
const writeJobFile = (group) => {
  fs.writeFileSync(jobFileOf(group), [`Category: ${group[0].category}`, 'Your batches, one after the other. For each batch read its list and all its images in ONE message:', '', ...group.flatMap((item) => [`Batch ${item.name}`, `  list: ${item.name}.sum.txt`, `  images: ${item.images.join(', ')}`, `  answer file: ${item.name}.out.txt`, ''])].join('\n'));
  return jobFileOf(group);
};
const messageOf = (group) => `Read ${WORK}/JUDGE4-PROMPT.md first and follow it exactly. Category: ${group[0].category}. Your job file lists your batches and every file to read for each: ${jobFileOf(group)}. Read it in the same message as the category's tiny list. Your final message: the counts line only.`;

if (command === 'strength') {
  const category = categoryArgument;
  const per = number('--per', 24);
  const write = flags.includes('--write');
  const summaries = new Map(read(path.join(WORK, `summaries-${category}.txt`)).split('\n').map((line) => line.trim()).filter(Boolean).map((line) => [line.split(/\s+[—–]\s+/)[0].trim(), line.split(/\s+[—–]\s+/).slice(1).join(' — ').trim()]));
  const already = batchesBuilt(category).flatMap((k) => batchIds(category, k));
  const gradedIds = graded(category);
  const todo = slicesOf(category).flatMap((slice) => slice.ids).filter((id) => !gradedIds.has(id) && !already.includes(id));
  // The whole category as one small file: every id with the first words of its summary, so a
  // judge can name a twin anywhere in the category without reading all 600 summaries in full.
  const tiny = read(path.join(WORK, `summaries-${category}.txt`)).split('\n').map((line) => line.trim()).filter(Boolean)
    .map((line) => { const [id, ...words] = line.split(/\s+/); return `${id} — ${words.filter((word) => !/^[—–]$/.test(word)).slice(0, 10).join(' ')}`; });
  fs.writeFileSync(path.join(J4, `${category}.tiny.txt`), `${tiny.join('\n')}\n`);
  console.log(`${category}: ${slicesOf(category).reduce((sum, slice) => sum + slice.ids.length, 0)} older patterns, ${gradedIds.size} graded, ${already.length} in built batches, ${todo.length} to judge (${Math.ceil(todo.length / per)} batches of at most ${per})`);
  if (!write || !todo.length) process.exit(0);
  fs.mkdirSync(J4, { recursive: true });
  const { PNG } = await load('pngjs');
  const DIGITS = { 0: ['111', '101', '101', '101', '111'], 1: ['010', '110', '010', '010', '111'], 2: ['111', '001', '111', '100', '111'], 3: ['111', '001', '111', '001', '111'], 4: ['101', '101', '111', '001', '001'], 5: ['111', '100', '111', '001', '111'], 6: ['111', '100', '111', '101', '111'], 7: ['111', '001', '010', '010', '010'], 8: ['111', '101', '111', '101', '111'], 9: ['111', '101', '111', '001', '111'] };
  const GAP = 4;
  const MARGIN = 34;
  const SCALE = 3;
  const ROWS = 3;
  const W = 512;
  const H = 288;
  // A half-size frame cut once from the gate's preview; the previews are JPEG, which only an
  // image tool decodes here, so the system's own does it.
  const frame = (id, column) => {
    const file = path.join(J4, 'frames', `${id.replace('.', '/')}-${column}.png`);
    if (!fs.existsSync(file)) {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      execFileSync('/usr/bin/sips', ['-s', 'format', 'png', '--resampleHeightWidth', String(H), String(W), path.join(CATALOG, 'patterns', ...id.split('.'), `preview-${column}.jpg`), '--out', file], { stdio: 'ignore' });
    }
    return PNG.sync.read(fs.readFileSync(file));
  };
  const sheet = (ids, start) => {
    const image = new PNG({ width: MARGIN + 3 * (W + GAP), height: GAP + ids.length * (H + GAP) });
    for (let i = 0; i < image.data.length; i += 4) { image.data[i] = 20; image.data[i + 1] = 20; image.data[i + 2] = 22; image.data[i + 3] = 255; }
    const put = (x, y) => { const at = (y * image.width + x) * 4; image.data[at] = 235; image.data[at + 1] = 235; image.data[at + 2] = 235; image.data[at + 3] = 255; };
    ids.forEach((id, row) => {
      const y0 = GAP + row * (H + GAP);
      for (const column of [0, 1, 2]) {
        const thumb = frame(id, column);
        for (let y = 0; y < Math.min(H, thumb.height); y++) for (let x = 0; x < Math.min(W, thumb.width); x++) {
          const from = (y * thumb.width + x) * 4;
          const to = ((y0 + y) * image.width + MARGIN + GAP + column * (W + GAP) + x) * 4;
          image.data[to] = thumb.data[from]; image.data[to + 1] = thumb.data[from + 1]; image.data[to + 2] = thumb.data[from + 2]; image.data[to + 3] = 255;
        }
      }
      // The row number, so a judge can name a row without counting.
      String(start + row + 1).split('').forEach((digit, at) => DIGITS[digit].forEach((bits, gy) => [...bits].forEach((bit, gx) => { if (bit === '1') for (let sy = 0; sy < SCALE; sy++) for (let sx = 0; sx < SCALE; sx++) put(6 + at * (4 * SCALE) + gx * SCALE + sx, y0 + 6 + gy * SCALE + sy); })));
    });
    return PNG.sync.write(image);
  };
  const existing = batchesBuilt(category);
  let k = existing.length ? existing.at(-1) : 0;
  // The list of batches keeps one entry per batch whose files exist.
  const jobs = [...new Map(lines(path.join(J4, `jobs-strength-${category}.txt`)).map((line) => JSON.parse(line)).filter((job) => fs.existsSync(path.join(J4, `${job.name}.sum.txt`))).map((job) => [job.name, job])).values()];
  for (let first = 0; first < todo.length; first += per) {
    const ids = todo.slice(first, first + per);
    k++;
    const name = `s-${category}-${k}`;
    fs.writeFileSync(path.join(J4, `${name}.sum.txt`), `${ids.map((id, index) => `${index + 1}. ${id} — ${summaries.get(id) ?? '(no summary)'}`).join('\n')}\n`);
    const images = [];
    for (let row = 0; row < ids.length; row += ROWS) {
      // The sheet as a JPEG: a PNG of photographs is ten times the file for the same pixels.
      const png = path.join(J4, `${name}-${images.length + 1}.png`);
      fs.writeFileSync(png, sheet(ids.slice(row, row + ROWS), row));
      images.push(`${name}-${images.length + 1}.jpg`);
      execFileSync('/usr/bin/sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '82', png, '--out', path.join(J4, images.at(-1))], { stdio: 'ignore' });
      fs.rmSync(png);
    }
    jobs.push({ name, category, ids: ids.length, images });
  }
  fs.writeFileSync(path.join(J4, `jobs-strength-${category}.txt`), `${jobs.map((job) => JSON.stringify(job)).join('\n')}\n`);
  console.log(`${jobs.length} batches built for ${category}: ${jobs.slice(-Math.ceil(todo.length / per)).map((job) => `${job.name} (${job.ids})`).join(', ')}`);
} else if (command === 'messages') {
  const perJob = number('--batches', 3);
  const jobs = jobsOf(categoryArgument, perJob).filter((job) => !done.has(job.name));
  const groups = new Map();
  for (const job of jobs) groups.set(job.group, [...(groups.get(job.group) ?? []), job]);
  for (const group of groups.values()) {
    const file = writeJobFile(group);
    console.log(`${group[0].first}${group.length > 1 ? ` to ${group.at(-1).name}` : ''}\t${messageOf(group)}`);
  }
} else if (command === 'status') {
  for (const category of (categoryArgument ? [categoryArgument] : CATEGORIES)) {
    const built = batchesBuilt(category);
    if (!built.length) continue;
    const answered = built.filter((k) => fs.existsSync(path.join(J4, `s-${category}-${k}.out.txt`)));
    console.log(`${category}: ${built.length} batches (${built[0]} to ${built.at(-1)}), ${answered.length} answered, ${built.filter((k) => done.has(`s-${category}-${k}`)).length} collected; graded ${graded(category).size}`);
  }
} else if (command === 'collect') {
  let wrote = 0;
  const problems = [];
  for (const category of (categoryArgument ? [categoryArgument] : CATEGORIES)) {
    for (const k of batchesBuilt(category)) {
      const name = `s-${category}-${k}`;
      if (done.has(name) || !fs.existsSync(path.join(J4, `${name}.out.txt`))) continue;
      const expected = batchIds(category, k);
      const seen = new Set();
      const bySlice = new Map();
      const families = [];
      for (const raw of lines(path.join(J4, `${name}.out.txt`))) {
        const body = raw.replace(/^\d+\.\s*/, '');
        if (body.startsWith('family:')) {
          // The same for every member of a family line.
          families.push(body.replace(/(^|,\s*)([a-z0-9][a-z0-9-]*)(?=,|\s|$)/g, (whole, lead, name) => `${lead}${category}.${name}`));
          continue;
        }
        const match = /^(?:\d+\.\s*)?([a-z][a-z0-9-]*(?:\.[a-z0-9-]+)?)\s*[—–]\s*(.+)$/.exec(raw);
        if (!match) { problems.push(`${name}: not understood: ${raw.slice(0, 120)}`); continue; }
        const [, bareId, verdict] = match;
        // A judge now and then writes the name without the category prefix.
        const id = ID.test(bareId) ? bareId : `${category}.${bareId}`;
        const row = Number(raw.match(/^(\d+)\./)?.[1]);
        if (!expected.includes(id)) { problems.push(`${name}: not in this batch: ${bareId}`); continue; }
        if (row && expected[row - 1] !== id) problems.push(`${name}: row ${row} is ${expected[row - 1]}, not ${id}`);
        if (!/duplicate of\s+[a-z]+\.[a-z0-9-]+/.test(verdict) && !/\b(best|good|filler)\b/i.test(verdict)) { problems.push(`${name}: no grade in: ${raw.slice(0, 120)}`); continue; }
        seen.add(id);
        const n = sliceOf(category, id);
        if (!bySlice.has(n)) bySlice.set(n, []);
        bySlice.get(n).push(`${id} — ${verdict.trim()}`);
      }
      const missing = expected.filter((id) => !seen.has(id));
      // An answer file that is still being written is left alone: it is read again later.
      if (missing.length && Date.now() - fs.statSync(path.join(J4, `${name}.out.txt`)).mtimeMs < 180_000) continue;
      if (missing.length) problems.push(`${name}: ${missing.length} of ${expected.length} ids without a grade: ${missing.slice(0, 6).join(', ')}${missing.length > 6 ? '…' : ''}`);
      if (!seen.size) continue;
      // An id keeps the grade it already has.
      const existing = graded(category);
      for (const [n, list] of bySlice) {
        const fresh = list.filter((line) => !existing.has(line.split(/\s+/)[0]));
        if (fresh.length) { fs.appendFileSync(path.join(WORK, `strength3-${category}-${n}.txt`), `${fresh.join('\n')}\n`); wrote += fresh.length; }
      }
      for (const family of families) {
        const member = /([a-z]+\.[a-z0-9-]+)/.exec(family)?.[1];
        const n = member ? sliceOf(category, member) : null;
        const file = path.join(WORK, `families3-${category}-${n}.txt`);
        if (n && !lines(file).includes(family)) fs.appendFileSync(file, `${family}\n`);
      }
      fs.appendFileSync(path.join(J4, 'collected.txt'), `${name}\n`);
      done.add(name);
    }
  }
  console.log(`collected: ${wrote} grades added to the slice files; ${done.size} batches collected in all`);
  for (const problem of problems) console.log(`  ${problem}`);
} else {
  console.log('usage: judge4.mjs strength <category> [--per 24] [--batches 3] [--write] | messages <category> [--batches 3] | status [<category>] | collect [<category>]');
}
