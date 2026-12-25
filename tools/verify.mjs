#!/usr/bin/env node
// Quality gate: a pattern only belongs in the catalog once it renders without errors and
// the stated interaction visibly changes the frame. Captures three frames as previews.
//
//   node tools/verify.mjs <pattern-id | category | substring> [more...]
//   node tools/verify.mjs --all
import fs from 'node:fs';
import path from 'node:path';
import { BROWSER_ARGS, ROOT, launchChromium, listPatterns, load, patternProblems, sleep, startServer } from './lib.mjs';

const args = process.argv.slice(2);
const targets = args.includes('--all') ? listPatterns() : args.flatMap((arg) => listPatterns(arg));
if (!targets.length) {
  console.error('No patterns matched. Usage: node tools/verify.mjs <id|category|substring> | --all');
  process.exit(2);
}
const seen = new Set();
const unique = targets.filter((pattern) => (seen.has(pattern.id) ? false : seen.add(pattern.id)));
const ids = new Set(unique.map((pattern) => pattern.id));

const VIEWPORT = { width: 1280, height: 720 };
const { PNG } = await load('pngjs');
const pixelmatchModule = await load('pixelmatch');
const pixelmatch = typeof pixelmatchModule === 'function' ? pixelmatchModule : pixelmatchModule.default;
const { chromium } = await load('playwright');

// Rehearsal mode: with VERIFY_OUT set to a folder, a run writes its previews, thumbs and
// reports there, in the catalog's own layout below that folder, instead of into the catalog,
// so that a change to this gate can be tried on real patterns without touching a verdict.
const OUT = process.env.VERIFY_OUT ? path.resolve(process.env.VERIFY_OUT) : null;
const output = (folder, name) => {
  const file = path.join(OUT ?? ROOT, path.relative(ROOT, folder), name);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  return file;
};
const decode = (buffer) => PNG.sync.read(buffer);
// Box-filter downscale by an integer factor (1280x720 becomes 320x180).
const shrink = (image, factor = 4) => {
  const width = Math.floor(image.width / factor);
  const height = Math.floor(image.height / factor);
  const out = new PNG({ width, height });
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const sums = [0, 0, 0];
      for (let dy = 0; dy < factor; dy++) {
        for (let dx = 0; dx < factor; dx++) {
          const i = ((y * factor + dy) * image.width + x * factor + dx) * 4;
          sums[0] += image.data[i];
          sums[1] += image.data[i + 1];
          sums[2] += image.data[i + 2];
        }
      }
      const o = (y * width + x) * 4;
      out.data[o] = sums[0] / (factor * factor);
      out.data[o + 1] = sums[1] / (factor * factor);
      out.data[o + 2] = sums[2] / (factor * factor);
      out.data[o + 3] = 255;
    }
  }
  return out;
};
const share = (a, b, threshold = 0.12) => {
  const count = pixelmatch(a.data, b.data, null, a.width, a.height, { threshold });
  return count / (a.width * a.height);
};
// Share of pixels that differ from the frame's most common colour, so a uniform page scores ~0.
// The colour is the busiest 16-step bucket rather than the corner pixel: one transformed or
// inset layer under the corner used to make a plain page score as almost fully painted.
const coverage = (image) => {
  const { data } = image;
  const buckets = new Uint32Array(4096);
  const total = data.length / 16;
  for (let i = 0; i < data.length; i += 16) buckets[((data[i] >> 4) << 8) | ((data[i + 1] >> 4) << 4) | (data[i + 2] >> 4)]++;
  return 1 - Math.max(...buckets) / total;
};

const server = await startServer();
const browser = await launchChromium(chromium, { args: BROWSER_ARGS });
// A blank page of the gate's browser that turns each captured frame into the preview JPEG. A
// pattern's own page is closed by the time the previews are written.
const converter = await browser.newPage();
const results = [];
try {
  for (const pattern of unique) {
    const problems = patternProblems(pattern);
    const errors = [];
    const consoleErrors = [];
    const consoleWarnings = [];
    const failedRequests = [];
    const frames = [];
    const dir = path.join(ROOT, pattern.dir);
    const startedAt = Date.now();
    const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 1, serviceWorkers: 'block' });
    const page = await context.newPage();
    page.on('pageerror', (error) => {
      // The first frame inside the pattern's own script says where to look.
      const where = /main\.js:\d+:\d+/.exec(String(error.stack ?? ''))?.[0];
      errors.push(String(error.message).split('\n')[0] + (where ? ` (${where})` : ''));
    });
    page.on('console', (message) => {
      if (message.type() !== 'error' || /^Failed to load resource/.test(message.text())) return;
      // Shader logs run to dozens of lines; keep the summary and the errors with their line numbers.
      const text = message.text();
      const lines = text.split('\n');
      consoleErrors.push(text.includes('Shader Error') ? [lines[0], ...lines.filter((line) => /ERROR:/.test(line))].join(' ').slice(0, 420) : text.slice(0, 200));
    });
    // GSAP reports an unregistered plugin only as a warning, and the page then renders frozen.
    page.on('console', (message) => {
      if (message.type() === 'warning' && /Missing plugin|Invalid property/.test(message.text())) consoleWarnings.push(message.text().slice(0, 200));
    });
    page.on('response', (response) => {
      if (response.status() >= 400) failedRequests.push(`${response.status()} ${new URL(response.url()).pathname}`);
    });
    page.on('requestfailed', (request) => {
      if (request.failure()?.errorText !== 'net::ERR_ABORTED') failedRequests.push(`FAILED ${new URL(request.url()).pathname}`);
    });
    const captureTimes = [];
    const captureCosts = [];
    let lastCaptureEnd = 0;
    let interactedAt = 0;
    const capture = async () => {
      const started = performance.now();
      // One screenshot a frame. The preview the eye review reads is this same frame, encoded
      // after the captures: a second screenshot taken for it used to land up to a second
      // later under load, so the stills showed another moment than the gate had passed, and it
      // held back the frames that followed.
      frames.push(decode(await page.screenshot({ type: 'png' })));
      // Wall-clock time since the interaction began, so authors can tune timing against fact.
      captureTimes.push(interactedAt ? Math.round(performance.now() - interactedAt) : null);
      // A slow capture (a full-screen blur, say) delays the frames that follow it.
      captureCosts.push(Math.round(performance.now() - started));
      lastCaptureEnd = performance.now();
    };
    const interaction = pattern.interaction ?? 'scroll';
    const minSettle = pattern.settleMs ?? 500;
    // Fixed wait between frames for hover, click and time patterns (their motion is not
    // scroll-driven, so it is sampled at timed offsets rather than when the frame goes still).
    // `stepMs` sets that offset on its own when it must differ from the scroll settle time.
    const step = pattern.stepMs ?? pattern.settleMs ?? 650;
    // Timed frames are taken at fixed offsets from the interaction, not one step after the
    // previous capture finished, so a slow screenshot does not push the later frames back.
    // If the first capture overran the offsets, the later frames still keep a minimum gap
    // rather than firing back to back.
    const captureAt = async (offset) => {
      const target = Math.max(interactedAt + offset, lastCaptureEnd + Math.min(step, 400));
      if (target > performance.now()) await sleep(target - performance.now());
      await capture();
    };
    // Software rendering slows GSAP's clock, so a fixed wait captures scrubbed motion
    // mid-flight. Wait until consecutive frames stop changing. Pages with an ambient loop
    // never stop, so the wait is capped; scrub values of two seconds or less settle in time.
    const settle = async () => {
      await sleep(minSettle);
      let previous = decode(await page.screenshot({ type: 'png' }));
      const deadline = Date.now() + (pattern.maxSettleMs ?? 3500);
      while (Date.now() < deadline) {
        await sleep(260);
        const next = decode(await page.screenshot({ type: 'png' }));
        if (share(previous, next) < 0.004) return;
        previous = next;
      }
    };
    let scrollRange = 0;
    let dragReach = 0;
    let probeFailed = false;
    // Software rendering makes frames slow, and GSAP's lag smoothing would then run its clock
    // in slow motion. The gate samples wall-clock time, as a visitor's faster browser would.
    // GSAP is an ES module here (it is never on `window`), so the call is appended to the copy
    // of the core module this gate serves; the file on disk is untouched. Only a pattern whose
    // scripts import GSAP gets the patch: intercepting a pattern's requests is not free, and a
    // cross-document view transition aborts as "invalid state" in three gate runs of four when
    // its requests are intercepted, never when they are not.
    const GSAP_IMPORT = /(?:from|import)\s*\(?["']gsap(?:\/[^"']*)?["']/;
    const usesGsap = fs.readdirSync(dir).filter((name) => name.endsWith('.js')).some((name) => GSAP_IMPORT.test(fs.readFileSync(path.join(dir, name), 'utf8')));
    if (usesGsap) {
      await page.route('**/vendor/gsap/gsap-core.js', async (route) => {
        try {
          const response = await route.fetch();
          await route.fulfill({ response, body: `${await response.text()}\ngsap.ticker.lagSmoothing(0);\n` });
        } catch {
          // A connection the server closed under us is not a verdict on the page (it once
          // brought a whole run down): let the browser fetch the file itself, unpatched.
          await route.continue().catch(() => {});
        }
      });
    }
    // What sits under the pointer just before the gate presses. A press that lands on a thin
    // stroke or on a neighbour of the listener, instead of on the listener, reads exactly like
    // a listener that never fires: 0.000% changed and no error. Recorded for every hover, drag,
    // click and type pattern and named in that one failure. A diagnostic only: it never fails a run.
    let hit = '';
    const hitAt = async (x, y) => {
      try {
        hit = await page.evaluate(({ x, y, selector }) => {
          const element = document.elementFromPoint(x, y);
          if (!element) return 'nothing';
          const describe = (node) => {
            const parts = [];
            for (let at = node; at && at.nodeType === 1 && parts.length < 3; at = at.parentElement) {
              const classes = typeof at.className === 'string' ? at.className.trim().split(/\s+/).filter(Boolean).slice(0, 2) : [];
              parts.push(`${at.tagName.toLowerCase()}${at.id ? `#${at.id}` : ''}${classes.map((name) => `.${name}`).join('')}`);
            }
            return parts.join(' < ');
          };
          let target = null;
          try {
            target = document.querySelector(selector);
          } catch {
            // the locator need not be a CSS selector (role=button, text=Open)
          }
          return `${describe(element)}${target && !target.contains(element) ? ' (outside the target)' : ''}`;
        }, { x, y, selector: pattern.target });
      } catch {
        // a diagnostic only
      }
    };
    try {
      await page.goto(`${server.origin}/${pattern.dir}/`, { waitUntil: 'load', timeout: 45_000 });
      await page.evaluate(() => document.fonts.ready);
      // A lost WebGL context freezes the canvas while the rest of the page keeps running,
      // which otherwise only shows as "the frame did not change".
      await page.evaluate(() => {
        window.__contextLost = false;
        document.addEventListener('webglcontextlost', () => { window.__contextLost = true; }, true);
      });
      // A page that starts its animation only once its fonts have loaded (a common
      // `document.fonts.ready`/`fonts.load` gate before the first frame) begins late against a
      // capture schedule planned from load, so its stills show earlier states than the author
      // planned. Hold the schedule until the fonts have settled — capped at 3 s, so a stalled
      // font cannot hang the run — and one more frame has been painted, then start the clock.
      // The same wait costs the timed interactions (click, drag, hover, type) nothing: their
      // frames are measured from the interaction, not from here, and the scroll frames are
      // measured from settled stillness.
      await Promise.race([page.evaluate(() => document.fonts.ready), sleep(3000)]);
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(resolve)));
      // A self-running page is first captured shortly after load; `firstMs` holds that back for
      // a heavy scene that is still compiling under software WebGL. Its clock starts here, once
      // the fonts have settled, so the recorded times match the page's own.
      if (interaction === 'time') interactedAt = performance.now();
      await sleep(interaction === 'time' ? (pattern.firstMs ?? 250) : 700);
      scrollRange = await page.evaluate(() => Math.max(0, document.scrollingElement.scrollHeight - innerHeight));
      if (interaction !== 'time') await settle();
      await capture();
      if (interaction === 'scroll') {
        if (scrollRange < 40) problems.push('scroll pattern has no scroll range');
        // Patterns may name the scroll fractions that show the effect best; default 0, 50 and 100%.
        const stops = Array.isArray(pattern.stops) && pattern.stops.length === 3 ? pattern.stops : [0, 0.5, 1];
        interactedAt = performance.now();
        for (const ratio of stops.slice(1)) {
          await page.evaluate((top) => window.scrollTo(0, top), Math.round(scrollRange * Math.min(1, Math.max(0, ratio))));
          await settle();
          await capture();
        }
      } else if (interaction === 'time') {
        const first = pattern.firstMs ?? 250;
        await captureAt(first + step);
        await captureAt(first + step * 2);
      } else if (interaction === 'hover') {
        const box = await page.locator(pattern.target).first().boundingBox();
        if (!box) {
          problems.push(`target not visible: ${pattern.target}`);
        } else {
          await hitAt(box.x + box.width / 2, box.y + box.height / 2);
          await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 12 });
          interactedAt = performance.now();
          await captureAt(step);
          // Then a second point inside the target, so an effect that follows the pointer shows
          // two positions instead of having to drift on its own while the pointer rests.
          await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.7, { steps: 8 });
          await captureAt(step * 2);
        }
      } else if (interaction === 'drag') {
        const box = await page.locator(pattern.target).first().boundingBox();
        if (!box) {
          problems.push(`target not visible: ${pattern.target}`);
        } else {
          // Press at the centre of the target, drag halfway, capture, drag to the end, capture.
          // The button is released only after the last frame, so the frames show the drag
          // itself. `"drag"` names the direction (default `left`) and `"dragPx"` how far
          // (default 40% of the target across that axis, kept between 60 and 320 px).
          const direction = pattern.drag ?? 'left';
          const horizontal = direction === 'left' || direction === 'right';
          const sign = direction === 'left' || direction === 'up' ? -1 : 1;
          const reach = pattern.dragPx ?? Math.max(60, Math.min(320, (horizontal ? box.width : box.height) * 0.4));
          dragReach = reach;
          const fromX = box.x + box.width / 2;
          const fromY = box.y + box.height / 2;
          const pointAt = (fraction) => (horizontal ? [fromX + sign * reach * fraction, fromY] : [fromX, fromY + sign * reach * fraction]);
          await page.mouse.move(fromX, fromY, { steps: 4 });
          await hitAt(fromX, fromY);
          await page.mouse.down();
          interactedAt = performance.now();
          await page.mouse.move(...pointAt(0.5), { steps: 8 });
          await captureAt(step);
          await page.mouse.move(...pointAt(1), { steps: 8 });
          await captureAt(step * 2);
          await page.mouse.up();
        }
      } else if (interaction === 'click') {
        const box = await page.locator(pattern.target).first().boundingBox();
        if (box) await hitAt(box.x + box.width / 2, box.y + box.height / 2);
        await page.locator(pattern.target).first().click({ timeout: 20000 });
        interactedAt = performance.now();
        await captureAt(step);
        await captureAt(step * 2);
      } else if (interaction === 'type') {
        // Click the field (which focuses it), type half of "text", capture, type the rest,
        // capture: a live filter, a suggestion list or a caret effect then shows two states.
        const box = await page.locator(pattern.target).first().boundingBox();
        if (box) await hitAt(box.x + box.width / 2, box.y + box.height / 2);
        await page.locator(pattern.target).first().click({ timeout: 20000 });
        interactedAt = performance.now();
        const cut = Math.ceil(pattern.text.length / 2);
        await page.keyboard.type(pattern.text.slice(0, cut), { delay: 40 });
        await captureAt(step);
        await page.keyboard.type(pattern.text.slice(cut), { delay: 40 });
        await captureAt(step * 2);
      }
    } catch (error) {
      // The probe itself broke (the shared browser died, say); that is not a verdict on the page.
      probeFailed = true;
      problems.push(`probe failed, run the gate again: ${String(error.message).split('\n')[0]}`);
    }
    // A missing value often shows up as the literal text "undefined" or "NaN", which the
    // pixel checks cannot tell from real copy.
    if (pattern.allowLeakedText !== true) {
      try {
        const leaked = await page.evaluate(() => [...new Set(document.body.innerText.match(/\b(?:undefined|NaN)\b|\[object Object\]/g) ?? [])]);
        if (leaked.length) problems.push(`page shows "${leaked.join('", "')}" as text (set "allowLeakedText": true if that is the copy)`);
        const lost = await page.evaluate(() => window.__contextLost === true).catch(() => false);
        if (lost) problems.push('the WebGL context was lost during the check, so the canvas froze: if it passes on a re-run the gate\'s software renderer was at fault, otherwise reduce the scene cost');
      } catch (error) {
        problems.push(`text check failed: ${String(error.message).split('\n')[0]}`);
      }
    }
    await context.close();

    while (frames.length < 3) frames.push(frames[frames.length - 1] ?? null);
    const pairs = [[0, 1], [1, 2], [0, 2]].filter(([a, b]) => frames[a] && frames[b]);
    const changed = pairs.map(([a, b]) => share(frames[a], frames[b]));
    // The same share at a finer tolerance: a soft colour shift over the whole frame reads as a
    // few percent above and is still three different pictures, where a frame that did not move
    // reads low at both. The sheet reads it before it says two stops barely differ.
    const changedFine = pairs.map(([a, b]) => share(frames[a], frames[b], 0.03));
    const painted = frames.filter(Boolean).map(coverage);
    const animated = Math.max(0, ...changed);
    // A deliberately sparse screen (a preloader, a single small mark) may lower the bar.
    if (frames.some(Boolean) && Math.max(...painted) < (pattern.minPainted ?? 0.01)) problems.push('frames look blank');
    // A transition that ends on an emptied screen still "changes", so compare how much of the
    // frame is painted at the start and the end. A closing section on a plain background keeps
    // a few percent; only a near-blank last frame counts as emptied.
    const last = painted.length - 1;
    if (pattern.allowEmptyEnd !== true && last >= 1 && painted[0] >= 0.02 && painted[last] < 0.01 && painted[last] < painted[0] * 0.25) {
      problems.push(`the last frame looks emptied (coverage ${painted[0].toFixed(3)} at the start, ${painted[last].toFixed(3)} at the end; set "allowEmptyEnd": true if that is the design)`);
    }
    if (!probeFailed && interaction !== 'none' && pattern.expectChange !== false && frames.every(Boolean) && animated < (pattern.minChange ?? 0.0015)) {
      // When nothing at all moved, the element under the pointer is the first thing to know.
      problems.push(`interaction did not visibly change the frame (${(animated * 100).toFixed(3)}% changed)${hit && animated < 0.0005 ? `; the pointer was on ${hit}` : ''}`);
    }
    if (errors.length) problems.push(...errors.slice(0, 3).map((text) => `page error: ${text}`));
    // Identical frames at two neighbouring scroll stops are legal on a page that holds still
    // there, but they are also what a scrub that was never wired looks like.
    const warnings = [];
    if (interaction === 'scroll' && changed.slice(0, 2).some((value) => value < 0.0002)) {
      warnings.push('two neighbouring scroll stops captured identical frames; if the effect should move between them, the scrub is not wired');
    }
    // A scrub that barely moves between two stops still passes on its largest pair, and it is
    // the "three frames that could be one" the curator rejects by eye. Require the finer
    // tolerance (changedFine) to also read low so soft colour shifts and thin editorial
    // strokes with plainly distinct frames do not emit false-positive warnings.
    const stillIdx = interaction === 'scroll'
      ? changed.slice(0, 2).findIndex((value, index) => value < 0.01 && changedFine[index] < 0.01)
      : -1;
    const still = stillIdx >= 0 ? changed[stillIdx] : undefined;
    if (still !== undefined && still >= 0.0002) {
      warnings.push(`two neighbouring scroll stops differ by only ${(still * 100).toFixed(1)}%; if the effect should move between them, the frames read as one`);
    }
    if (consoleErrors.length) problems.push(...[...new Set(consoleErrors)].slice(0, 3).map((text) => `console error: ${text}`));
    if (consoleWarnings.length) problems.push(...[...new Set(consoleWarnings)].slice(0, 2).map((text) => `console warning: ${text}`));
    if (failedRequests.length) problems.push(...[...new Set(failedRequests)].slice(0, 3).map((text) => `request failed: ${text}`));

    // A file edited while the gate was running makes this verdict describe the previous
    // version (pattern.json was read at the start): fail it, so the watcher checks the pattern
    // again once the edit has gone quiet, instead of keeping a pass that never saw it.
    const newestSource = Math.max(...fs.readdirSync(dir).filter((name) => !/^(?:preview-|thumb-)/.test(name)).map((name) => fs.statSync(path.join(dir, name)).mtimeMs));
    if (newestSource > startedAt) problems.push('a file changed while the gate was running; the gate runs again by itself');
    // The preview JPEGs are encoded from the captured frames by the blank page of the gate's
    // browser. A frame whose encoding fails gets a fresh screenshot instead, as every preview
    // used to be made.
    for (const [index, frame] of frames.entries()) {
      let preview = null;
      if (frame) {
        try {
          const base64 = await converter.evaluate(async (source) => {
            const image = new Image();
            image.src = `data:image/png;base64,${source}`;
            await image.decode();
            const canvas = document.createElement('canvas');
            canvas.width = image.width;
            canvas.height = image.height;
            canvas.getContext('2d').drawImage(image, 0, 0);
            return canvas.toDataURL('image/jpeg', 0.6).slice('data:image/jpeg;base64,'.length);
          }, PNG.sync.write(frame).toString('base64'));
          if (base64) preview = Buffer.from(base64, 'base64');
        } catch {
          preview = null;
        }
      }
      fs.writeFileSync(output(dir, `preview-${index}.jpg`), preview ?? await page.screenshot({ type: 'jpeg', quality: 60 }));
    }
    // Small copies of the frames for contact sheets, so several patterns can be reviewed in one look.
    frames.forEach((frame, index) => {
      if (frame) fs.writeFileSync(output(dir, `thumb-${index}.png`), PNG.sync.write(shrink(frame)));
    });
    const report = {
      id: pattern.id, ok: problems.length === 0, crashed: probeFailed, problems, warnings, verifiedAt: new Date().toISOString(),
      interaction, scrollRange, dragPx: dragReach || undefined, hit: hit || undefined, typed: interaction === 'type' ? pattern.text : undefined, startDelayMs: interaction === 'time' ? (pattern.firstMs ?? 250) : 0, capturedMs: captureTimes, captureMs: captureCosts, changed: changed.map((value) => +value.toFixed(6)), changedFine: changedFine.map((value) => +value.toFixed(6)), painted: painted.map((value) => +value.toFixed(3)),
    };
    fs.writeFileSync(output(path.join(ROOT, 'reports'), `${pattern.id}.json`), JSON.stringify(report, null, 2) + '\n');
    results.push(report);
    const times = captureTimes.filter(Number.isFinite);
    console.log(`${report.ok ? '✓' : '✗'} ${pattern.id.padEnd(44)} change ${(animated * 100).toFixed(1).padStart(5)}%${times.length ? `  frames at ${times.join('/')} ms` : ''}${report.ok ? '' : '\n    ' + problems.join('\n    ')}`);
  }
} finally {
  await browser.close();
  await server.close();
}
const failed = results.filter((result) => !result.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed${failed.length ? ` — failed: ${failed.map((result) => result.id).join(', ')}` : ''}`);
process.exit(failed.length ? 1 : 0);
