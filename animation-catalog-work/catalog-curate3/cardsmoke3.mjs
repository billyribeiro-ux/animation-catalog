// Card-size smoke test: every pattern is loaded and driven exactly as the gate drives it
// (same interaction, target, stops and timing; same error, painted and change checks), but
// inside an iframe the size of a gallery card's live frame instead of 1280×720. The gallery's
// "Play live" shows patterns at that size, and nothing else tests them there. Writes one JSON
// line per pattern and prints every failure as it happens. Nothing in the catalog is written.
//   node /tmp/catalog-curate3/cardsmoke3.mjs <port> <width> <height> [dpr=1] [workers=10] [filter | @ids.txt] [--same-origin]
//   node /tmp/catalog-curate3/cardsmoke3.mjs --sum <results file>...     (read results only)
// --same-origin serves the probe page from the catalog's own origin, as the gallery does; the
// default page is about:blank, so its frame is cross-origin and two things differ there: a
// cross-document view transition aborts and autofocus is blocked. Results then go to a file
// ending in -sameorigin.jsonl, which cardsize3.mjs reads after the plain one.
import fs from 'node:fs';
import path from 'node:path';
import { BROWSER_ARGS, ROOT, listPatterns, load, launchChromium, sleep } from '/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs';

const args = process.argv.slice(2);
const { PNG } = await load('pngjs');
const pixelmatchModule = await load('pixelmatch');
const pixelmatch = typeof pixelmatchModule === 'function' ? pixelmatchModule : pixelmatchModule.default;
const decode = (buffer) => PNG.sync.read(buffer);
const share = (a, b, threshold = 0.12) => pixelmatch(a.data, b.data, null, a.width, a.height, { threshold }) / (a.width * a.height);
const coverage = (image) => {
  const { data } = image;
  const buckets = new Uint32Array(4096);
  const total = data.length / 16;
  for (let i = 0; i < data.length; i += 16) buckets[((data[i] >> 4) << 8) | ((data[i + 1] >> 4) << 4) | (data[i + 2] >> 4)]++;
  return 1 - Math.max(...buckets) / total;
};

if (args[0] === '--sum') {
  const rows = args.slice(1).flatMap((file) => fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line)));
  const failed = rows.filter((row) => !row.ok);
  console.log(`${rows.length} patterns, ${failed.length} failed, ${rows.length - failed.length} passed`);
  const kinds = new Map();
  for (const row of failed) for (const problem of row.problems) {
    const kind = problem.replace(/\(.*$/, '').replace(/:.*$/, '').replace(/coverage [\d.]+/g, 'coverage N').replace(/[\d.]+% changed/g, 'N% changed').replace(/Radius value [-\d.]+/g, 'Radius value N').slice(0, 90);
    kinds.set(kind, (kinds.get(kind) ?? 0) + 1);
  }
  for (const [kind, count] of [...kinds].sort((a, b) => b[1] - a[1])) console.log(`${String(count).padStart(4)}  ${kind}`);
  const byCategory = {};
  for (const row of rows) {
    const category = row.id.split('.')[0];
    byCategory[category] ??= { total: 0, failed: 0 };
    byCategory[category].total++;
    if (!row.ok) byCategory[category].failed++;
  }
  console.log([...Object.entries(byCategory)].map(([category, value]) => `${category} ${value.failed}/${value.total}`).join(', '));
  const still = rows.filter((row) => row.ok && row.changed && Math.max(...row.changed) < 0.004);
  console.log(`passed but barely moved (largest change under 0.4%): ${still.length}`);
  for (const row of [...failed].sort((a, b) => a.id.localeCompare(b.id))) console.log(`FAIL ${row.id}: ${row.problems.join(' | ')}`);
  process.exit(0);
}

const sameOrigin = args.includes('--same-origin');
const [port, widthArg, heightArg, dprArg, workersArg, filter] = args.filter((arg) => arg !== '--same-origin');
if (!port || !widthArg || !heightArg) {
  console.error('usage: cardsmoke3.mjs <port> <width> <height> [dpr=1] [workers=10] [filter] [--same-origin]');
  process.exit(2);
}
const origin = `http://127.0.0.1:${port}`;
const W = Number(widthArg);
const H = Number(heightArg);
const dpr = Number(dprArg ?? 1);
const workers = Number(workersArg ?? 10);
const label = `${W}x${H}-dpr${dpr}`;
// A filter that starts with "@" names a file of ids, one a line: the rows of one wave, say.
const idFile = filter?.startsWith('@') ? filter.slice(1) : null;
const wanted = idFile ? new Set(fs.readFileSync(idFile, 'utf8').split('\n').map((id) => id.trim()).filter(Boolean)) : null;
const filterLabel = idFile ? `ids-${path.basename(idFile).replace(/\.txt$/i, '')}` : filter;
const probeUrl = `${origin}/__cardprobe.html`;
const probePage = `<!doctype html><html><head><style>html,body{margin:0;background:#808080;overflow:hidden}iframe{display:block;border:0;width:${W}px;height:${H}px}</style></head><body><iframe id="f" name="pf" title="pattern"></iframe></body></html>`;
const outFile = `/tmp/catalog-curate3/cardsmoke-${label}${sameOrigin ? '-sameorigin' : ''}${filterLabel ? `-${filterLabel.replace(/[^a-z0-9.-]+/gi, '_')}` : ''}.jsonl`;
const all = listPatterns(idFile ? '' : (filter ?? '')).filter((pattern) => !wanted || wanted.has(pattern.id));
const done = new Set(fs.existsSync(outFile) ? fs.readFileSync(outFile, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line).id) : []);
const queue = all.filter((pattern) => !done.has(pattern.id));
console.log(`${new Date().toISOString()} card size ${W}×${H} at dpr ${dpr}${sameOrigin ? ', probe page on the catalog\'s origin' : ''}, ${workers} workers: ${all.length} patterns, ${done.size} already in ${path.basename(outFile)}, ${queue.length} to run`);
if (!queue.length) process.exit(0);
const { chromium } = await load('playwright');
const browser = await launchChromium(chromium, { args: BROWSER_ARGS });
const GSAP_IMPORT = /(?:from|import)\s*\(?["']gsap(?:\/[^"']*)?["']/;
const GSAP_URL = '**/vendor/gsap/gsap-core.js';
const started = Date.now();
let finished = 0;
let failedCount = 0;

const record = (row) => {
  fs.appendFileSync(outFile, `${JSON.stringify(row)}\n`);
  finished++;
  if (!row.ok) {
    failedCount++;
    console.log(`FAIL ${row.id}: ${row.problems.join(' | ')}`);
  }
  if (finished % 200 === 0) console.log(`${new Date().toISOString()} ${finished}/${queue.length} done, ${failedCount} failed, ${Math.round((Date.now() - started) / 1000)} s`);
};

const worker = async (list, index) => {
  const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: dpr, serviceWorkers: 'block' });
  const page = await context.newPage();
  if (sameOrigin) {
    await page.route(probeUrl, (route) => route.fulfill({ status: 200, contentType: 'text/html', body: probePage }));
    await page.goto(probeUrl);
  } else {
    await page.setContent(probePage);
  }
  const frame = page.frame({ name: 'pf' });
  let errors = [];
  let consoleErrors = [];
  let consoleWarnings = [];
  let failedRequests = [];
  page.on('pageerror', (error) => {
    const where = /main\.js:\d+:\d+/.exec(String(error.stack ?? ''))?.[0];
    errors.push(String(error.message).split('\n')[0] + (where ? ` (${where})` : ''));
  });
  page.on('console', (message) => {
    if (message.type() !== 'error' || /^Failed to load resource/.test(message.text())) return;
    const text = message.text();
    const lines = text.split('\n');
    consoleErrors.push(text.includes('Shader Error') ? [lines[0], ...lines.filter((line) => /ERROR:/.test(line))].join(' ').slice(0, 420) : text.slice(0, 200));
  });
  page.on('console', (message) => {
    if (message.type() === 'warning' && /Missing plugin|Invalid property/.test(message.text())) consoleWarnings.push(message.text().slice(0, 200));
  });
  page.on('response', (response) => {
    if (response.status() >= 400) failedRequests.push(`${response.status()} ${new URL(response.url()).pathname}`);
  });
  page.on('requestfailed', (request) => {
    if (request.failure()?.errorText !== 'net::ERR_ABORTED') failedRequests.push(`FAILED ${new URL(request.url()).pathname}`);
  });

  for (const pattern of list) {
    const problems = [];
    const warnings = [];
    const frames = [];
    errors = [];
    consoleErrors = [];
    consoleWarnings = [];
    failedRequests = [];
    const dir = path.join(ROOT, pattern.dir);
    const captureTimes = [];
    let lastCaptureEnd = 0;
    let interactedAt = 0;
    const capture = async () => {
      frames.push(decode(await page.screenshot({ type: 'png' })));
      captureTimes.push(interactedAt ? Math.round(performance.now() - interactedAt) : null);
      lastCaptureEnd = performance.now();
    };
    const interaction = pattern.interaction ?? 'scroll';
    const minSettle = pattern.settleMs ?? 500;
    const step = pattern.stepMs ?? pattern.settleMs ?? 650;
    const captureAt = async (offset) => {
      const target = Math.max(interactedAt + offset, lastCaptureEnd + Math.min(step, 400));
      if (target > performance.now()) await sleep(target - performance.now());
      await capture();
    };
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
    let hit = '';
    let usesGsap = false;
    const patch = async (route) => {
      const response = await route.fetch();
      await route.fulfill({ response, body: `${await response.text()}\ngsap.ticker.lagSmoothing(0);\n` });
    };
    const hitAt = async (x, y) => {
      try {
        hit = await frame.evaluate(({ x, y, selector }) => {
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
            // the locator need not be a CSS selector
          }
          return `${describe(element)}${target && !target.contains(element) ? ' (outside the target)' : ''}`;
        }, { x, y, selector: pattern.target });
      } catch {
        // a diagnostic only
      }
    };
    try {
      usesGsap = fs.readdirSync(dir).filter((name) => name.endsWith('.js')).some((name) => GSAP_IMPORT.test(fs.readFileSync(path.join(dir, name), 'utf8')));
      if (usesGsap) await page.route(GSAP_URL, patch);
      const navigated = page.waitForEvent('framenavigated', (item) => item === frame, { timeout: 45_000 });
      await page.evaluate((url) => {
        document.getElementById('f').src = url;
      }, `${origin}/${pattern.dir}/`);
      await navigated;
      await frame.waitForLoadState('load', { timeout: 45_000 });
      await frame.evaluate(() => document.fonts.ready);
      await frame.evaluate(() => {
        window.__contextLost = false;
        document.addEventListener('webglcontextlost', () => {
          window.__contextLost = true;
        }, true);
      });
      const inside = await frame.evaluate(() => ({ width: window.innerWidth, height: window.innerHeight }));
      if (inside.width !== W || inside.height !== H) problems.push(`frame is ${inside.width}×${inside.height}, not ${W}×${H}`);
      if (interaction === 'time') interactedAt = performance.now();
      await sleep(interaction === 'time' ? (pattern.firstMs ?? 250) : 700);
      scrollRange = await frame.evaluate(() => Math.max(0, document.scrollingElement.scrollHeight - innerHeight));
      if (interaction !== 'time') await settle();
      await capture();
      if (interaction === 'scroll') {
        if (scrollRange < 40) problems.push('scroll pattern has no scroll range');
        const stops = Array.isArray(pattern.stops) && pattern.stops.length === 3 ? pattern.stops : [0, 0.5, 1];
        interactedAt = performance.now();
        for (const ratio of stops.slice(1)) {
          await frame.evaluate((top) => window.scrollTo(0, top), Math.round(scrollRange * Math.min(1, Math.max(0, ratio))));
          await settle();
          await capture();
        }
      } else if (interaction === 'time') {
        const first = pattern.firstMs ?? 250;
        await captureAt(first + step);
        await captureAt(first + step * 2);
      } else if (interaction === 'hover') {
        const box = await frame.locator(pattern.target).first().boundingBox();
        if (!box) {
          problems.push(`target not visible: ${pattern.target}`);
        } else {
          await hitAt(box.x + box.width / 2, box.y + box.height / 2);
          await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 12 });
          interactedAt = performance.now();
          await captureAt(step);
          await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.7, { steps: 8 });
          await captureAt(step * 2);
        }
      } else if (interaction === 'drag') {
        const box = await frame.locator(pattern.target).first().boundingBox();
        if (!box) {
          problems.push(`target not visible: ${pattern.target}`);
        } else {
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
        const box = await frame.locator(pattern.target).first().boundingBox();
        if (box) await hitAt(box.x + box.width / 2, box.y + box.height / 2);
        await frame.locator(pattern.target).first().click({ timeout: 8000 });
        interactedAt = performance.now();
        await captureAt(step);
        await captureAt(step * 2);
      } else if (interaction === 'type') {
        const box = await frame.locator(pattern.target).first().boundingBox();
        if (box) await hitAt(box.x + box.width / 2, box.y + box.height / 2);
        await frame.locator(pattern.target).first().click({ timeout: 8000 });
        interactedAt = performance.now();
        const cut = Math.ceil(pattern.text.length / 2);
        await page.keyboard.type(pattern.text.slice(0, cut), { delay: 40 });
        await captureAt(step);
        await page.keyboard.type(pattern.text.slice(cut), { delay: 40 });
        await captureAt(step * 2);
      }
    } catch (error) {
      probeFailed = true;
      problems.push(`probe failed: ${String(error.message).split('\n')[0].slice(0, 200)}`);
    }
    try {
      if (pattern.allowLeakedText !== true) {
        const leaked = await frame.evaluate(() => [...new Set(document.body.innerText.match(/\b(?:undefined|NaN)\b|\[object Object\]/g) ?? [])]);
        if (leaked.length) problems.push(`page shows "${leaked.join('", "')}" as text`);
        const lost = await frame.evaluate(() => window.__contextLost === true).catch(() => false);
        if (lost) problems.push('the WebGL context was lost during the check');
      }
    } catch (error) {
      problems.push(`text check failed: ${String(error.message).split('\n')[0].slice(0, 160)}`);
    }
    if (usesGsap) await page.unroute(GSAP_URL, patch).catch(() => {});
    while (frames.length < 3) frames.push(frames[frames.length - 1] ?? null);
    const pairs = [[0, 1], [1, 2], [0, 2]].filter(([a, b]) => frames[a] && frames[b]);
    const changed = pairs.map(([a, b]) => share(frames[a], frames[b]));
    const painted = frames.filter(Boolean).map(coverage);
    const animated = Math.max(0, ...changed);
    if (frames.some(Boolean) && Math.max(...painted) < (pattern.minPainted ?? 0.01)) problems.push('frames look blank');
    const last = painted.length - 1;
    if (pattern.allowEmptyEnd !== true && last >= 1 && painted[0] >= 0.02 && painted[last] < 0.01 && painted[last] < painted[0] * 0.25) problems.push(`the last frame looks emptied (coverage ${painted[0].toFixed(3)} at the start, ${painted[last].toFixed(3)} at the end)`);
    if (!probeFailed && interaction !== 'none' && pattern.expectChange !== false && frames.every(Boolean) && animated < (pattern.minChange ?? 0.0015)) problems.push(`interaction did not visibly change the frame (${(animated * 100).toFixed(3)}% changed)${hit && animated < 0.0005 ? `; the pointer was on ${hit}` : ''}`);
    if (errors.length) problems.push(...errors.slice(0, 3).map((text) => `page error: ${text}`));
    if (interaction === 'scroll' && changed.slice(0, 2).some((value) => value < 0.0002)) warnings.push('two neighbouring scroll stops captured identical frames');
    if (consoleErrors.length) problems.push(...[...new Set(consoleErrors)].slice(0, 3).map((text) => `console error: ${text}`));
    if (consoleWarnings.length) problems.push(...[...new Set(consoleWarnings)].slice(0, 2).map((text) => `console warning: ${text}`));
    if (failedRequests.length) problems.push(...[...new Set(failedRequests)].slice(0, 3).map((text) => `request failed: ${text}`));
    record({
      id: pattern.id, ok: problems.length === 0, crashed: probeFailed, problems, warnings, interaction, scrollRange,
      hit: hit || undefined, capturedMs: captureTimes, changed: changed.map((value) => +value.toFixed(6)), painted: painted.map((value) => +value.toFixed(3)), size: label,
    });
  }
  await context.close();
};

try {
  // Round-robin so every worker gets a mix of light and heavy categories.
  const lanes = Array.from({ length: workers }, () => []);
  queue.forEach((pattern, index) => lanes[index % workers].push(pattern));
  await Promise.all(lanes.map((list, index) => (list.length ? worker(list, index) : Promise.resolve())));
} finally {
  await browser.close();
}
console.log(`${new Date().toISOString()} done: ${queue.length} run, ${failedCount} failed; results in ${outFile}`);
