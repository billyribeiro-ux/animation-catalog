// One-shot pair and family verdicts for stage 3, on the plan files of the earlier round (the
// plan decides what is judged and which pairs need a second verdict; agree3.mjs joins the
// rounds). A judge reads every file of a batch in one message and writes one answer file.
//   node verdict4.mjs pairs <category> <1|2> [--per 24] [--batches 2] [--write]
//     every pair of the round's plan without a verdict yet, in batches of `per` pairs ordered so
//     that pairs sharing a pattern sit together; writes j4/p-<cat>-<r>-<k>.sum.txt (row number,
//     id and summary of every pattern in the batch), j4/p-<cat>-<r>-<k>.pairs.txt (the pairs
//     with their row numbers) and j4/p-<cat>-<r>-<k>-<n>.jpg (three rows per image).
//   node verdict4.mjs families <category> <1|2> [--per 8] [--batches 2] [--write]
//     the same for families: j4/f-<cat>-<r>-<k>.{sum,families}.txt and images.
//   node verdict4.mjs messages <pairs|families> <category> <round> [--batches 2]
//   node verdict4.mjs status <category>
//   node verdict4.mjs collect <category>
//     appends each answered batch's lines to pairs-verdict<3|32>-<cat>-b<k>.txt or
//     familyverdict<3|32>-<cat>-b<k>.txt, once.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { load } from '/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs';

const WORK = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3';
const CATALOG = '/Users/billyribeiro/clones/animation-catalog';
const J4 = path.join(WORK, 'j4');
const ID = /^[a-z]+\.[a-z0-9-]+$/;
const ids = (text) => [...String(text).matchAll(/[a-z]+\.[a-z0-9-]+/g)].map((match) => match[0]);
// Words that are not flags are the positional arguments; a flag's number follows it in `flags`.
const flags = [];
const words = [];
let numberTaken = false; // the number after --per or --batches belongs to the flag, not to the positions
for (const token of process.argv.slice(2)) {
  if (numberTaken) { numberTaken = false; continue; }
  if (token.startsWith('--')) {
    flags.push(token);
    const next = process.argv[process.argv.indexOf(token) + 1];
    if (/^--(per|batches|skip)$/.test(token) && next !== undefined && /^\d+$/.test(next)) { flags.push(next); numberTaken = true; }
  } else words.push(token);
}
const [command, kindArgument, categoryArgument, roundArgument] = words;
const number = (name, fallback) => { const at = flags.indexOf(name); return at === -1 ? fallback : Number(flags[at + 1]); };
const read = (file) => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '');
const lines = (file) => read(file).split('\n').map((line) => line.trim()).filter(Boolean);
const sorted = (list) => [...list].sort((a, b) => Number(/(\d+)\.txt$/.exec(a)?.[1] ?? 0) - Number(/(\d+)\.txt$/.exec(b)?.[1] ?? 0) || a.localeCompare(b)).sort((a, b) => (a.includes('-f') ? 1 : 0) - (b.includes('-f') ? 1 : 0));
const files = (prefix) => sorted(fs.readdirSync(WORK).filter((name) => name.startsWith(prefix) && name.endsWith('.txt')));

// ---- sheets (the same as judge4.mjs: three rows of three frames at 512×288, row numbers in the margin)
const DIGITS = { 0: ['111', '101', '101', '101', '111'], 1: ['010', '110', '010', '010', '111'], 2: ['111', '001', '111', '100', '111'], 3: ['111', '001', '111', '001', '111'], 4: ['101', '101', '111', '001', '001'], 5: ['111', '100', '111', '001', '111'], 6: ['111', '100', '111', '101', '111'], 7: ['111', '001', '010', '010', '010'], 8: ['111', '101', '111', '101', '111'], 9: ['111', '101', '111', '001', '111'] };
const GAP = 4;
const MARGIN = 34;
const SCALE = 3;
const ROWS = 3;
const W = 512;
const H = 288;
let PNG;
const frame = (id, column) => {
  const file = path.join(J4, 'frames', `${id.replace('.', '/')}-${column}.png`);
  if (!fs.existsSync(file)) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    execFileSync('/usr/bin/sips', ['-s', 'format', 'png', '--resampleHeightWidth', String(H), String(W), path.join(CATALOG, 'patterns', ...id.split('.'), `preview-${column}.jpg`), '--out', file], { stdio: 'ignore' });
  }
  return PNG.sync.read(fs.readFileSync(file));
};
// Returns the JPEG file names written.
const sheets = async (name, list) => {
  PNG ??= (await load('pngjs')).PNG;
  const out = [];
  for (let row = 0; row < list.length; row += ROWS) {
    const group = list.slice(row, row + ROWS);
    const image = new PNG({ width: MARGIN + 3 * (W + GAP), height: GAP + group.length * (H + GAP) });
    for (let i = 0; i < image.data.length; i += 4) { image.data[i] = 20; image.data[i + 1] = 20; image.data[i + 2] = 22; image.data[i + 3] = 255; }
    const put = (x, y) => { const at = (y * image.width + x) * 4; image.data[at] = 235; image.data[at + 1] = 235; image.data[at + 2] = 235; image.data[at + 3] = 255; };
    group.forEach((id, index) => {
      const y0 = GAP + index * (H + GAP);
      for (const column of [0, 1, 2]) {
        const thumb = frame(id, column);
        for (let y = 0; y < Math.min(H, thumb.height); y++) for (let x = 0; x < Math.min(W, thumb.width); x++) {
          const from = (y * thumb.width + x) * 4;
          const to = ((y0 + y) * image.width + MARGIN + GAP + column * (W + GAP) + x) * 4;
          image.data[to] = thumb.data[from]; image.data[to + 1] = thumb.data[from + 1]; image.data[to + 2] = thumb.data[from + 2]; image.data[to + 3] = 255;
        }
      }
      String(row + index + 1).split('').forEach((digit, at) => DIGITS[digit].forEach((bits, gy) => [...bits].forEach((bit, gx) => { if (bit === '1') for (let sy = 0; sy < SCALE; sy++) for (let sx = 0; sx < SCALE; sx++) put(6 + at * (4 * SCALE) + gx * SCALE + sx, y0 + 6 + gy * SCALE + sy); })));
    });
    const png = path.join(J4, `${name}-${out.length + 1}.png`);
    fs.writeFileSync(png, PNG.sync.write(image));
    const jpg = `${name}-${out.length + 1}.jpg`;
    execFileSync('/usr/bin/sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '82', png, '--out', path.join(J4, jpg)], { stdio: 'ignore' });
    fs.rmSync(png);
    out.push(jpg);
  }
  return out;
};

const summariesOf = (category) => new Map(read(path.join(WORK, `summaries-${category}.txt`)).split('\n').map((line) => line.trim()).filter(Boolean).map((line) => [line.split(/\s+[—–]\s+/)[0].trim(), line.split(/\s+[—–]\s+/).slice(1).join(' — ').trim()]));
const roundTag = (round) => (round === '2' ? '32' : '3');
const built = (letter, category, round) => (fs.existsSync(J4) ? fs.readdirSync(J4) : []).filter((name) => new RegExp(`^${letter}-${category}-${round}-\\d+\\.list\\.txt$`).test(name)).map((name) => Number(/-(\d+)\.list/.exec(name)[1])).sort((a, b) => a - b);
const collected = new Set(lines(path.join(J4, 'collected.txt')));

if (command === 'pairs' || command === 'families') {
  const letter = command === 'pairs' ? 'p' : 'f';
  const per = number('--per', command === 'pairs' ? 24 : 8);
  const write = flags.includes('--write');
  // `pairs <category> <round>`: the kind is the first word, so the category is the second.
  const category = kindArgument;
  // The round is the third word (`pairs canvas 2`), unless a fourth word gives one.
  const round = roundArgument ?? (categoryArgument === '2' ? '2' : '1');
  const tag = roundTag(round);
  // What is judged, and what is settled already.
  let todo;
  if (command === 'pairs') {
    // A plan line is `<lead> <a> <b>`; second3.mjs writes the second round without a lead.
    const plan = files(`pairplan${tag === '3' ? '3' : '32'}-${category}-`).filter((name) => !/-ids-|-sum-/.test(name)).flatMap((name) => lines(path.join(WORK, name)).map((line) => { const tokens = line.split(/\s+/); const [lead, a, b] = tokens.length === 2 ? ['second', ...tokens] : tokens; return { lead, a, b, key: [a, b].sort().join('|') }; }).filter((pair) => ID.test(pair.a) && ID.test(pair.b)));
    const settled = new Set(files(`pairs-verdict${tag}-${category}-`).flatMap((name) => lines(path.join(WORK, name)).map((line) => { const [a, , b] = line.split(/\s+/); return ID.test(a) && ID.test(b) ? [a, b].sort().join('|') : null; }).filter(Boolean)));
    const queued = built(letter, category, round).flatMap((k) => lines(path.join(J4, `p-${category}-${round}-${k}.list.txt`)).map((line) => line.split(/\s+/).slice(1, 3).sort().join('|')));
    todo = plan.filter((pair) => !settled.has(pair.key) && !queued.includes(pair.key)).sort((x, y) => x.a.localeCompare(y.a) || x.b.localeCompare(y.b));
    console.log(`${category} pairs round ${round}: ${plan.length} planned (${plan.filter((pair) => pair.lead === 'judge').length} from a judge, ${plan.filter((pair) => pair.lead === 'name').length} from a name search, ${plan.filter((pair) => !['judge', 'name'].includes(pair.lead)).length} ${[...new Set(plan.map((pair) => pair.lead))].filter((l) => !['judge', 'name'].includes(l)).join('/') || 'family'}), ${settled.size} with a verdict, ${todo.length} to judge (${Math.ceil(todo.length / per)} batches of at most ${per})`);
  } else {
    const families = files(`famplan${tag === '3' ? '3' : '32'}-${category}-`).filter((name) => !/-ids-|-sum-/.test(name)).flatMap((name) => lines(path.join(WORK, name)).filter((line) => line.startsWith('family:')).map((line) => { const members = ids(line.split(/\s+[—–]\s+/)[0]); return { line, members, key: [...members].sort().join('|') }; }));
    const settled = new Set(files(`familyverdict${tag}-${category}-`).flatMap((name) => lines(path.join(WORK, name)).filter((line) => line.startsWith('family:')).map((line) => ids(line.split(/\s+[—–]\s+/)[0]).sort().join('|'))));
    const queued = built(letter, category, round).flatMap((k) => lines(path.join(J4, `f-${category}-${round}-${k}.list.txt`)).map((line) => ids(line).sort().join('|')));
    todo = families.filter((family) => family.members.length > 1 && !settled.has(family.key) && !queued.includes(family.key));
    console.log(`${category} families round ${round}: ${families.length} planned, ${settled.size} with a verdict, ${todo.length} to judge (${Math.ceil(todo.length / per)} batches of at most ${per})`);
  }
  // The whole category as one small file (the same list judge4.mjs writes): every id with the
  // first words of its summary.
  const tinyFile = path.join(J4, `${category}.tiny.txt`);
  if (!fs.existsSync(tinyFile)) {
    fs.writeFileSync(tinyFile, `${read(path.join(WORK, `summaries-${category}.txt`)).split('\n').map((line) => line.trim()).filter(Boolean)
      .map((line) => { const [id, ...words] = line.split(/\s+/); return `${id} — ${words.filter((word) => !/^[—–]$/.test(word)).slice(0, 10).join(' ')}`; }).join('\n')}\n`);
  }
  if (!write || !todo.length) process.exit(0);
  const summaries = summariesOf(category);
  let k = Math.max(0, ...built(letter, category, round));
  const jobsFile = path.join(J4, `jobs-${command}-${category}-${round}.txt`);
  const jobs = lines(jobsFile).map((line) => JSON.parse(line));
  // A batch holds at most `per` pairs or families on at most 36 patterns (twelve sheets).
  const groups = [];
  for (let used = 0; used < todo.length;) {
    const members = new Set();
    let count = 0;
    while (used + count < todo.length && count < per) {
      const next = command === 'pairs' ? [todo[used + count].a, todo[used + count].b] : todo[used + count].members;
      if (count && members.size + next.filter((id) => !members.has(id)).length > 36) break;
      next.forEach((id) => members.add(id));
      count++;
    }
    groups.push(todo.slice(used, used + count));
    used += count;
  }
  for (const group of groups) {
    const list = [...new Set(group.flatMap((item) => (command === 'pairs' ? [item.a, item.b] : item.members)))];
    k++;
    const name = `${letter}-${category}-${round}-${k}`;
    fs.writeFileSync(path.join(J4, `${name}.list.txt`), `${(command === 'pairs' ? group.map((pair) => `${pair.lead} ${pair.a} ${pair.b}`) : group.map((family) => family.line)).join('\n')}\n`);
    fs.writeFileSync(path.join(J4, `${name}.sum.txt`), `${list.map((id, index) => `${index + 1}. ${id} — ${summaries.get(id) ?? '(no summary)'}`).join('\n')}\n`);
    const rowOf = new Map(list.map((id, index) => [id, index + 1]));
    fs.writeFileSync(path.join(J4, `${name}.${command}.txt`), `${group.map((item, index) => (command === 'pairs' ? `${index + 1}. ${item.a} <> ${item.b}   (rows ${rowOf.get(item.a)} and ${rowOf.get(item.b)})` : `${index + 1}. ${item.line}   (rows ${item.members.map((member) => rowOf.get(member)).join(', ')})`)).join('\n')}\n`);
    const images = await sheets(name, list);
    jobs.push({ name, kind: command, category, round: Number(round), items: group.length, images });
  }
  fs.writeFileSync(jobsFile, `${jobs.map((job) => JSON.stringify(job)).join('\n')}\n`);
  console.log(`${groups.length} batches built: ${jobs.slice(-groups.length).map((job) => `${job.name} (${job.items})`).join(', ')}`);
} else if (command === 'messages') {
  const perJob = number('--batches', 2);
  const [kind, category, round] = [kindArgument, categoryArgument, roundArgument ?? '1'];
  // `--skip n` leaves the first n jobs of the list alone (already launched in an earlier group).
  const jobs = lines(path.join(J4, `jobs-${kind}-${category}-${round}.txt`)).map((line) => JSON.parse(line)).filter((job) => !collected.has(job.name)).slice(number('--skip', 0));
  const groups = new Map();
  jobs.forEach((job, at) => groups.set(Math.floor(at / perJob), [...(groups.get(Math.floor(at / perJob)) ?? []), job]));
  const prompt = `${WORK}/${kind === 'pairs' ? 'PAIR4' : 'FAMILY4'}-PROMPT.md`;
  for (const group of groups.values()) {
    // The message stays short: the files of its batches are in a job file the judge reads first.
    const file = path.join(J4, `job-${group[0].name}.txt`);
    fs.writeFileSync(file, [`Category: ${category}`, 'Your batches, one after the other. For each batch read its list, its pairs or families file and all its images in ONE message:', '', ...group.flatMap((job) => [`Batch ${job.name}`, `  list: ${job.name}.sum.txt`, `  ${kind}: ${job.name}.${kind}.txt`, `  images: ${job.images.join(', ')}`, `  answer file: ${job.name}.out.txt`, ''])].join('\n'));
    console.log(`${group[0].name}${group.length > 1 ? ` to ${group.at(-1).name}` : ''}\tRead ${prompt} first and follow it exactly. Category: ${category}, round ${round}. Your job file lists your batches and every file to read for each: ${file}. Read it in the same message as the category's tiny list. Your final message: the counts line only.`);
  }
} else if (command === 'left') {
  // The number of built batches of the categories named that have no collected answer yet (both rounds).
  let left = 0;
  for (const category of words.slice(1)) {
    for (const kind of ['pairs', 'families']) {
      const letter = kind === 'pairs' ? 'p' : 'f';
      for (const round of ['1', '2']) left += built(letter, category, round).filter((k) => !collected.has(`${letter}-${category}-${round}-${k}`)).length;
    }
  }
  console.log(left);
} else if (command === 'status') {
  for (const kind of ['pairs', 'families']) {
    const letter = kind === 'pairs' ? 'p' : 'f';
    for (const round of ['1', '2']) {
      const list = built(letter, categoryArgument ?? kindArgument, round);
      if (!list.length) continue;
      console.log(`${kind} round ${round}: ${list.length} batches, ${list.filter((k) => fs.existsSync(path.join(J4, `${letter}-${categoryArgument ?? kindArgument}-${round}-${k}.out.txt`))).length} answered, ${list.filter((k) => collected.has(`${letter}-${categoryArgument ?? kindArgument}-${round}-${k}`)).length} collected`);
    }
  }
} else if (command === 'collect') {
  const category = categoryArgument ?? kindArgument;
  const known = new Set(read(path.join(WORK, `summaries-${category}.txt`)).split('\n').map((line) => line.trim().split(/\s+/)[0]).filter((id) => ID.test(id)));
  // A judge now and then writes a name without its category prefix; put it back where that
  // makes an id of the category.
  const prefixed = (body) => body.replace(/(^|[\s,]|keep\s+|of\s+)([a-z0-9][a-z0-9-]*)(?=,|\s|$)/g, (whole, lead, name) => (known.has(`${category}.${name}`) ? `${lead}${category}.${name}` : whole));
  let wrote = 0;
  const problems = [];
  for (const kind of ['pairs', 'families']) {
    const letter = kind === 'pairs' ? 'p' : 'f';
    for (const round of ['1', '2']) {
      for (const k of built(letter, category, round)) {
        const name = `${letter}-${category}-${round}-${k}`;
        if (collected.has(name) || !fs.existsSync(path.join(J4, `${name}.out.txt`))) continue;
        const tag = roundTag(round);
        const planned = lines(path.join(J4, `${name}.list.txt`));
        const out = [];
        const seen = new Set();
        for (const raw of lines(path.join(J4, `${name}.out.txt`))) {
          const index = Number(raw.match(/^(\d+)\./)?.[1]);
          const item = index ? planned[index - 1] : null;
          if (!item) { problems.push(`${name}: a line without the number of a planned ${kind}: ${raw.slice(0, 100)}`); continue; }
          const body = prefixed(raw.replace(/^\d+\.\s*/, '').trim());
          if (kind === 'pairs') {
            const [, a, b] = item.split(/\s+/);
            const match = new RegExp(`^(${[a, b].join('|')})\\s*<>\\s*(${[a, b].join('|')})\\s*[—–]\\s*(.*)$`).exec(body);
            if (!match || match[1] === match[2]) { problems.push(`${name}: pair ${index} is not in the answer's shape: ${raw.slice(0, 120)}`); continue; }
            const verdict = match[3].trim();
            if (!/^same, keep [a-z]+\.[a-z0-9-]+\b/.test(verdict) && !/^distinct\b/.test(verdict)) { problems.push(`${name}: pair ${index} has no verdict: ${raw.slice(0, 120)}`); continue; }
            if (/^same, keep/.test(verdict) && ![a, b].some((id) => verdict.startsWith(`same, keep ${id}`))) { problems.push(`${name}: pair ${index} keeps a pattern that is not in it: ${raw.slice(0, 120)}`); continue; }
            seen.add(index);
            out.push(`${a} <> ${b} — ${verdict}`);
          } else {
            const members = ids(item.split(/\s+[—–]\s+/)[0]);
            if (!body.startsWith('family:')) { problems.push(`${name}: family ${index} does not start with family: ${raw.slice(0, 100)}`); continue; }
            let rest = body.split(/\s*[—–]\s*/).slice(1).join(' — ').trim();
            // "keep both" or "keep all" said in place of the full form means every member keeps its slot.
            if (!/\bdrop\b/.test(rest) && /\bkeep (both|all)\b/.test(rest)) rest = rest.replace(/\bkeep (both|all)\b/, `keep ${members.join(', ')} — drop none`);
            if (!/\bkeep\b/.test(rest) || !/\bdrop\b/.test(rest)) { problems.push(`${name}: family ${index} has no keep and drop: ${raw.slice(0, 140)}`); continue; }
            seen.add(index);
            out.push(`family: ${members.join(', ')} — ${rest}`);
          }
        }
        const missing = planned.map((_, index) => index + 1).filter((index) => !seen.has(index));
        // An answer file that is still being written is left alone: it is read again later.
        if (missing.length && Date.now() - fs.statSync(path.join(J4, `${name}.out.txt`)).mtimeMs < 180_000) continue;
        if (missing.length) problems.push(`${name}: ${missing.length} of ${planned.length} ${kind} without a verdict: numbers ${missing.slice(0, 12).join(', ')}`);
        if (out.length) { fs.writeFileSync(path.join(WORK, `${kind === 'pairs' ? 'pairs-verdict' : 'familyverdict'}${tag}-${category}-b${k}.txt`), `${out.join('\n')}\n`); wrote += out.length; }
        fs.appendFileSync(path.join(J4, 'collected.txt'), `${name}\n`);
        collected.add(name);
      }
    }
  }
  console.log(`collected: ${wrote} verdict lines written for ${category}`);
  for (const problem of problems) console.log(`  ${problem}`);
} else {
  console.log('usage: verdict4.mjs pairs|families <category> <1|2> [--per n] [--write] | messages <pairs|families> <category> <round> [--batches 2] | left <category...> | status <category> | collect <category>');
}
