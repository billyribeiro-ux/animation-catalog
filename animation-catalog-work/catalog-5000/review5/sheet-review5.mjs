#!/usr/bin/env node
// Review aid: checks each script parses, then prints each pattern's gate result and writes
// contact-sheet images with a row per pattern and its three captured frames left to right.
//
//   node tools/sheet.mjs [--wait[=seconds]] [--big] <id | category | substring> [more ...]
//
// The gate runs by itself shortly after an edit (tools/watch.mjs), so after writing a batch:
// run this with --wait, read the image(s), and fix only what they show.
//   --wait[=seconds]  block until every listed pattern has a gate report newer than its files
//                     (default 540, under the 600-second limit of a foreground shell call; one
//                     gate is shared by every author, so a round can take ten minutes under
//                     load), covering "wait for the gate, then show me"
//   --big             draw each frame at 512x288 instead of 320x180, at most three rows per
//                     image, for text-heavy pages. The sheet stays under the size at which
//                     image viewers downscale it, so the frames keep their detail.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { BROWSER_ARGS, ROOT, launchChromium, listPatterns, load, patternProblems, sleep } from '/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs';

const args = process.argv.slice(2);
const waitFlag = args.findIndex((arg) => arg === '--wait' || arg.startsWith('--wait='));
const waitSeconds = waitFlag === -1 ? 0 : Number(args[waitFlag].split('=')[1] ?? 540);
if (waitFlag !== -1) args.splice(waitFlag, 1);
const big = args.includes('--big');
// Read-only status: for each id, the latest gate report and whether the files it describes are
// older than the report. Reads reports and pattern files only — it runs no gate and builds no
// sheet — so it is safe to ask while the watcher and the other authors are working.
if (args.includes('--status')) {
  for (const arg of args.filter((item) => item !== '--status')) {
    const [pattern] = listPatterns(arg);
    if (!pattern) {
      console.log(`${arg}: no pattern matches`);
      continue;
    }
    let report = null;
    try {
      report = JSON.parse(fs.readFileSync(path.join(ROOT, 'reports', `${pattern.id}.json`), 'utf8'));
    } catch {}
    if (!report) {
      console.log(`${pattern.id}: no report yet`);
      continue;
    }
    // The same one-second grace the sheet's `gated` check grants, so a file written within a
    // second of the report is not called stale by clock rounding.
    const verified = Date.parse(report.verifiedAt) + 1000;
    const edited = ['index.html', 'main.js', 'pattern.json'].filter((name) => {
      try {
        return fs.statSync(path.join(ROOT, pattern.dir, name)).mtimeMs > verified;
      } catch {
        return true; // a file that cannot be found is not older than the report either
      }
    });
    console.log([
      pattern.id,
      `ok ${report.ok === true}`,
      report.problems?.length ? `problems: ${report.problems.join('; ')}` : 'problems: none',
      report.warnings?.length ? `warnings: ${report.warnings.join('; ')}` : 'warnings: none',
      `changed ${(report.changed ?? []).map((value) => `${(value * 100).toFixed(2)}%`).join('/') || 'n/a'}`,
      `painted ${(report.painted ?? []).map((value) => `${Math.round(value * 100)}%`).join('/') || 'n/a'}`,
      `verifiedAt ${report.verifiedAt}`,
      edited.length ? 'stale: the watcher has not verified the latest edit' : 'fresh',
    ].join('  '));
  }
  process.exit(0);
}
const selected = [...new Map(args.filter((arg) => arg !== '--big').flatMap((arg) => listPatterns(arg)).map((pattern) => [pattern.id, pattern])).values()];
// An argument that matches nothing would otherwise just be missing from the sheet: say so. An
// exact id that matches nothing usually means a folder without a pattern.json yet.
for (const arg of args.filter((item) => item !== '--big')) {
  if (listPatterns(arg).length) continue;
  console.log(/^[a-z]+\.[a-z0-9]+(-[a-z0-9]+)*$/.test(arg)
    ? `no pattern matches "${arg}": its folder has no valid pattern.json yet, or the id is mistyped`
    : `no pattern matches "${arg}": check its spelling`);
}
if (!selected.length) {
  console.error('No patterns match. A pattern is selectable only once its folder holds a valid pattern.json. Usage: node tools/sheet.mjs [--wait[=seconds]] [--big] <id | category | substring> [more ...]');
  process.exit(2);
}

const reportOf = (id) => {
  try {
    return JSON.parse(fs.readFileSync(path.join(ROOT, 'reports', `${id}.json`), 'utf8'));
  } catch {
    return null;
  }
};
const sourceTime = (pattern) =>
  Math.max(...fs.readdirSync(path.join(ROOT, pattern.dir)).filter((name) => !/^(?:preview-|thumb-)/.test(name)).map((name) => fs.statSync(path.join(ROOT, pattern.dir, name)).mtimeMs));
// A report only describes the current files if it was written after the last edit. A crashed
// probe (`crashed: true`) says nothing about the page, and the watcher retries it at once, so
// `--wait` keeps waiting for that retry instead of returning a row marked `↻`.
const gated = (pattern) => {
  const report = reportOf(pattern.id);
  return !!report && report.crashed !== true && Date.parse(report.verifiedAt) + 1000 >= sourceTime(pattern);
};
if (waitSeconds) {
  const pending = selected.filter((pattern) => !patternProblems(pattern).length);
  const deadline = Date.now() + waitSeconds * 1000;
  let nextBeat = Date.now();
  while (!pending.every(gated) && Date.now() < deadline) {
    // A busy gate holds a row for minutes. Say so every half minute, or a waiting reader takes
    // the silence for a hang and starts something else.
    if (Date.now() >= nextBeat) {
      console.log(`waiting for the gate to verify ${pending.filter((pattern) => !gated(pattern)).map((pattern) => pattern.id).join(', ')} (at most ${Math.ceil((deadline - Date.now()) / 1000)} s longer)`);
      nextBeat = Date.now() + 30000;
    }
    await sleep(5000);
  }
  const late = pending.filter((pattern) => !gated(pattern));
  if (late.length) console.log(`stopped waiting after ${waitSeconds} s: the gate has not verified ${late.map((pattern) => pattern.id).join(', ')}; the frames on the sheet are from the run before the latest edit`);
}

// How the gate drove the page, so the reviewer knows what each frame shows and when it was taken.
const labelOf = (pattern, report) => {
  const interaction = pattern.interaction ?? 'scroll';
  const stops = Array.isArray(pattern.stops) && pattern.stops.length === 3 ? pattern.stops : [0, 0.5, 1];
  const detail = interaction === 'scroll' ? stops.map((stop) => `${Math.round(stop * 100)}%`).join('/') : interaction === 'drag' ? `${pattern.target ?? ''} ${pattern.drag ?? 'left'}${report?.dragPx ? ` ${report.dragPx}px` : ''}` : interaction === 'type' ? `${pattern.target ?? ''} "${pattern.text ?? ''}"` : (pattern.target ?? '');
  // The first frame is the state before any interaction, so it has no elapsed time of its own.
  const times = (report?.capturedMs ?? []).map((value) => (Number.isFinite(value) ? Math.round(value) : 'before'));
  // The offsets the gate asks for, so a capture that landed late on a busy gate reads as such.
  const first = interaction === 'time' ? (pattern.firstMs ?? 250) : 0;
  const planned = interaction === 'scroll'
    ? []
    : times.map((_, index) => (index === 0 && interaction !== 'time' ? null : first + (pattern.stepMs ?? pattern.settleMs ?? 650) * index)).filter((offset) => offset !== null);
  // Share of the frame that changed between consecutive frames, and how much of each frame
  // is painted (differs from its most common colour): a frame that is one flat field scores low.
  const pairs = ['0→1', '1→2', '0→2'];
  const changed = (report?.changed ?? []).map((value, index) => `${(value * 100).toFixed(2)}% (${pairs[index] ?? index})`);
  const painted = (report?.painted ?? []).map((value, index) => `${Math.round(value * 100)}% (${index})`);
  // Times are measured from the start of the interaction, or from page load for a
  // self-running page, whose first frame waits for its start delay.
  const delay = report?.startDelayMs > 0 ? ` after load (first frame held back ${report.startDelayMs} ms)` : '';
  const origin = report?.interaction === 'time' ? '' : ' after the interaction';
  return [
    `${interaction}${detail ? ` ${detail}` : ''}`,
    times.length ? `frames at ${times.join('/')} ms${origin}${delay}${planned.length ? ` (planned ${planned.join('/')})` : ''}` : '',
    changed.length ? `changed ${changed.join('/')}` : '',
    painted.length ? `painted ${painted.join('/')}` : '',
  ].filter(Boolean).join(' · ');
};

const WIDTH = big ? 512 : 320;
const HEIGHT = big ? 288 : 180;
const GAP = 6;
const ROWS_PER_SHEET = big ? 3 : 6;
// A script that does not parse never reaches the gate's more useful checks, so say so at once.
const syntaxError = (file) => {
  if (!fs.existsSync(file)) return null;
  const copy = '/Users/billyribeiro/clones/animation-catalog-work/catalog-5000/review5/tmpdir/sheet-syntax-copy.mjs';
  fs.copyFileSync(file, copy);
  const result = spawnSync(process.execPath, ['--check', copy], { encoding: 'utf8' });
  fs.rmSync(copy, { force: true });
  if (result.status === 0) return null;
  const lines = result.stderr.split('\n');
  return `${path.basename(file)}:${(lines[0] ?? '').split(':').pop()} ${String(lines[1] ?? '').trim()} ${lines.find((line) => /Error/.test(line)) ?? ''}`.slice(0, 200);
};
// "Did not visibly change" reads like a dead page, but has two usual causes: nothing moves at
// all, or a small effect moves and stays under the bar. Name the one the numbers show, and
// only when no page or console error is reported alongside it: that error explains it.
const changeHint = (pattern, report) => {
  const isChange = (problem) => /did not visibly change/.test(problem);
  if (report?.ok !== false || !report.problems.some(isChange)) return '';
  if (report.problems.some((problem) => !isChange(problem))) return '  (fix the other problem first: it usually explains the missing change)';
  const largest = Math.max(0, ...(report.changed ?? []));
  if (largest === 0) return '  (nothing moves: see "Exactly 0.000% changed" in the brief)';
  const bar = pattern.minChange ?? 0.0015;
  return `  (something moves, at most ${(largest * 100).toFixed(2)}% of the frame against a bar of ${(bar * 100).toFixed(2)}%: make the effect unmistakable, or, if it is meant to be small, see "minChange" in the brief)`;
};
// A pass that sits just over the bar can fail on a busier gate round: name it while the author
// is still there to make the effect clearer, or to set the bar deliberately.
const marginNote = (pattern, report) => {
  const changed = report?.changed ?? [];
  if (report?.ok !== true || !changed.length || (pattern.interaction ?? 'scroll') === 'none' || pattern.expectChange === false) return '';
  const bar = pattern.minChange ?? 0.0015;
  const largest = Math.max(...changed);
  return largest < bar * 1.5 ? `  ⚠ close to the bar: largest change ${(largest * 100).toFixed(2)}% (${['0→1', '1→2', '0→2'][changed.indexOf(largest)]}) against ${(bar * 100).toFixed(2)}%` : '';
};
// What the eye review sends a row back for, named while the author still has the sheet open: a
// frame that paints under 15% of its pixels, or two stops in a row that differ by under 5% (three
// frames that could be one). The gate passes both; "What the curator rejects" in the brief does not.
const eyeNote = (pattern, report) => {
  const changed = report?.changed ?? [];
  if (report?.ok !== true || !changed.length || (pattern.interaction ?? 'scroll') === 'none' || pattern.expectChange === false) return '';
  const empty = (report.painted ?? []).map((value, index) => (value < 0.15 ? `${Math.round(value * 100)}% painted (frame ${index})` : '')).filter(Boolean);
  const fine = report.changedFine ?? [];
  const alike = changed.slice(0, 2).map((value, index) => {
    // The shares are printed with two decimals, so the note must stay consistent with its own
    // numbers: it fires only while a share is strictly below 5.00, and a share that rounds to
    // a printed 5.00% does not belong in a note about shares below 5.00.
    if (+(value * 100).toFixed(2) >= 5) return '';
    // A soft colour shift over the whole frame reads as a few percent at the gate's tolerance and
    // is still three different pictures (one author exaggerated a real effect for three rounds to
    // clear this note): the finer share tells it from a frame that did not move.
    if (fine.length && fine[index] >= 0.12) return '';
    // A pass that changed the page a lot and then sits still between the two captures after a
    // click is over before the first of them: its own motion is in no still.
    if (index === 1 && changed[0] >= 0.15) return `${(value * 100).toFixed(2)}% (1→2): the pass is over before the second capture, so its motion is in no still (hold it longer)`;
    return `${(value * 100).toFixed(2)}% (${index}→${index + 1})`;
  }).filter(Boolean);
  return [
    empty.length ? `  ⚠ nearly empty frame: ${empty.join(', ')}` : '',
    alike.length ? `  ⚠ stops barely differ: ${alike.join('; ')}${alike.every((item) => item.includes('in no still')) ? '' : ' (three frames that could be one)'}` : '',
  ].filter(Boolean).join('');
};
const rows = [];
const labels = new Map();
for (const pattern of selected) {
  const problems = [...patternProblems(pattern)];
  const syntax = syntaxError(path.join(ROOT, pattern.dir, 'main.js'));
  if (syntax) problems.push(`main.js does not parse: ${syntax}`);
  const report = reportOf(pattern.id);
  const status = problems.length
    ? `✗ fix pattern.json or files: ${problems.join('; ')}`
    : !report
      ? '… not gated yet (the gate runs by itself within a few minutes of an edit)'
      : !gated(pattern)
        ? '… gated before the last edit; waiting for a fresh pass'
        : report.ok !== true
          ? report.crashed === true
            ? '↻ the probe crashed (the shared browser died), which says nothing about the page; the gate runs again by itself'
            : `✗ ${report.problems.join('; ')}`
          : '✓';
  const notes = (report?.warnings ?? []).length ? `  ⚠ ${report.warnings.join('; ')}` : '';
  const label = labelOf(pattern, report);
  console.log(`${pattern.id}  ${status}${status === '✓' ? notes + marginNote(pattern, report) + eyeNote(pattern, report) : changeHint(pattern, report)}  [${label}]`);
  if (fs.existsSync(path.join(ROOT, pattern.dir, 'thumb-0.png'))) {
    rows.push(pattern);
    labels.set(pattern.id, label);
  }
}

if (rows.length) {
  const { PNG } = await load('pngjs');
  // The big sheet is cut from the full-size frames; only the browser here can decode JPEG.
  const frames = new Map();
  if (big) {
    const files = rows.flatMap((pattern) => [0, 1, 2].map((column) => path.join(ROOT, pattern.dir, `preview-${column}.jpg`))).filter((file) => fs.existsSync(file));
    const { chromium } = await load('playwright');
    const browser = await launchChromium(chromium, { args: BROWSER_ARGS });
    try {
      const page = await browser.newPage();
      for (let at = 0; at < files.length; at += 6) {
        const images = files.slice(at, at + 6).map((file) => `data:image/jpeg;base64,${fs.readFileSync(file).toString('base64')}`);
        const pngs = await page.evaluate(async ({ images, width, height }) => {
          const out = [];
          for (const source of images) {
            const image = new Image();
            await new Promise((resolve, reject) => {
              image.onload = resolve;
              image.onerror = () => reject(new Error('a preview frame failed to decode'));
              image.src = source;
            });
            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            canvas.getContext('2d').drawImage(image, 0, 0, width, height);
            out.push(canvas.toDataURL('image/png'));
          }
          return out;
        }, { images, width: WIDTH, height: HEIGHT });
        files.slice(at, at + 6).forEach((file, index) => frames.set(file, PNG.sync.read(Buffer.from(pngs[index].split(',')[1], 'base64'))));
      }
    } finally {
      await browser.close();
    }
  }
  const frameAt = (pattern, column) => {
    const file = path.join(ROOT, pattern.dir, big ? `preview-${column}.jpg` : `thumb-${column}.png`);
    return big ? frames.get(file) : fs.existsSync(file) ? PNG.sync.read(fs.readFileSync(file)) : null;
  };
  fs.mkdirSync('/Users/billyribeiro/clones/animation-catalog-work/catalog-5000/review5', { recursive: true });
  const stamp = Date.now().toString(36);
  // The first pattern's name and the number of rows go in the file name, so parallel authors
  // can tell their sheets apart.
  const base = `sheet-${rows[0].id.replace('.', '-')}${rows.length > 1 ? `-${rows.length}-patterns` : ''}-${stamp}`;
  console.log(`\nSheet${rows.length > ROWS_PER_SHEET ? 's' : ''} (one row per pattern, frames left to right; how the gate drove each one in brackets):`);
  for (let first = 0, sheetNumber = 1; first < rows.length; first += ROWS_PER_SHEET, sheetNumber++) {
    const group = rows.slice(first, first + ROWS_PER_SHEET);
    const sheet = new PNG({ width: GAP + 3 * (WIDTH + GAP), height: GAP + group.length * (HEIGHT + GAP) });
    for (let i = 0; i < sheet.data.length; i += 4) {
      sheet.data[i] = 20;
      sheet.data[i + 1] = 20;
      sheet.data[i + 2] = 22;
      sheet.data[i + 3] = 255;
    }
    group.forEach((pattern, row) => {
      for (const column of [0, 1, 2]) {
        const thumb = frameAt(pattern, column);
        if (!thumb) continue;
        const x0 = GAP + column * (WIDTH + GAP);
        const y0 = GAP + row * (HEIGHT + GAP);
        for (let y = 0; y < Math.min(HEIGHT, thumb.height); y++) {
          for (let x = 0; x < Math.min(WIDTH, thumb.width); x++) {
            const from = (y * thumb.width + x) * 4;
            const to = ((y0 + y) * sheet.width + x0 + x) * 4;
            sheet.data[to] = thumb.data[from];
            sheet.data[to + 1] = thumb.data[from + 1];
            sheet.data[to + 2] = thumb.data[from + 2];
          }
        }
      }
    });
    const out = path.join('/Users/billyribeiro/clones/animation-catalog-work/catalog-5000/review5', `${base}${rows.length > ROWS_PER_SHEET ? `-${sheetNumber}` : ''}.png`);
    fs.writeFileSync(out, PNG.sync.write(sheet));
    console.log(`${out}`);
    group.forEach((pattern, index) => console.log(`  ${first + index + 1}. ${pattern.id}${gated(pattern) ? '' : '  (frames are from an older run; wait for a fresh pass)'}`));
  }
  if (!big) console.log('A row too small to judge (text collisions, thin lines): rerun with --big, or open that pattern\'s preview-1.jpg.');
}
