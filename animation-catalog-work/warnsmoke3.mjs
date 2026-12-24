// Warning smoke test: every pattern in the catalog is loaded inside a same-origin iframe the
// size of a gallery card (card-size.json, desktop), exactly as the gallery embeds it on Play,
// held for the first two-odd seconds after load, and the browser's own log is recorded:
// page errors, console errors, console warnings (type and text, first 240 chars), failed
// requests, and whether the frame finished loading. No screenshots, no interactions: this is
// a census of what the page logs, for a later review by eye. Nothing in the catalog is written.
//   node warnsmoke3.mjs [--workers 6] [--filter substr] [--limit N]
//   node warnsmoke3.mjs --sum <results.jsonl>...   (read results only: tables + the three lists)
// The pattern is loaded through the gate's own browser helpers (launchChromium, BROWSER_ARGS,
// load), with gsap.ticker.lagSmoothing(0) appended to the served gsap-core.js the way both the
// gate and the card probe do, so GSAP's clock runs at wall-clock speed.
import fs from 'node:fs';
import path from 'node:path';
import { BROWSER_ARGS, ROOT, listPatterns, load, launchChromium, sleep, startServer } from '/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs';

const OUT_DIR = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3';
const OUT_FILE = path.join(OUT_DIR, 'warnsmoke.jsonl');
const TEXT_MAX = 240;
const DWELL_MS = 2300; // the first two seconds after load, and a little spare
const EDITING = new Set([
  'transition.chase-quoin-lockup-lift',
  'transition.xray-conveyor-ghost-reveal',
  'transition.linotype-slug-cast-swap',
  'transition.chandelier-crash-debris-reveal',
  'transition.peppers-ghost-glass-reflection',
  'transition.revolve-disc-scene-turn',
]);

// Patterns another agent is editing right now: their results are unreliable and are marked,
// not judged.
const markEditing = (row) => (EDITING.has(row.id) ? { ...row, editing: true } : row);

const collapse = (text) => String(text).replace(/\s+/g, ' ').trim();
// Error and warning entries are strings for page errors, {type,count,text} for console rows.
const textOf = (entry) => (typeof entry === 'string' ? entry : entry?.text ?? String(entry));

// ---------- --sum: read results, normalise, print tables, write the three lists ----------
const normalize = (raw) => {
  let t = collapse(textOf(raw));
  // One warning kind must count once: GSAP names its missing target inside a fixed sentence.
  t = t.replace(/GSAP target\s*(.*?)\s*not found\./g, 'GSAP target <target> not found.');
  t = t.replace(/https?:\/\/\S+/g, '<url>');
  t = t.replace(/"[^"]*"|'[^']*'|`[^`]*`/g, '<q>');
  t = t.replace(/(?:[\w@.-]+\/)+[\w@.-]+/g, '<path>');
  t = t.replace(/-?\d+(?:\.\d+)?/g, 'N');
  return collapse(t).slice(0, 150);
};
const targetOf = (raw) => {
  const m = /^GSAP target\s*(.*?)\s*not found\./.exec(collapse(textOf(raw)));
  return m ? (collapse(m[1]) || '(none)').slice(0, 80) : '';
};

if (process.argv[2] === '--sum') {
  // A row whose own directory answered 404 loaded a "Not found" page, not a pattern: the
  // catalog was being renamed under the run. Marked and excluded, never judged.
  const self404 = (row) => (row.failedRequests ?? []).some((f) => f.text.endsWith('/patterns/' + row.id.replace('.', '/') + '/'));
  const rows = process.argv.slice(3).flatMap((file) => fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line)));
  const editing = rows.filter((row) => row.editing);
  const invalid = rows.filter((row) => !row.editing && self404(row));
  const judged = rows.filter((row) => !row.editing && !self404(row));
  for (const row of invalid) console.log(`invalid (own directory 404ed, not judged): ${row.id}`);
  const byCategory = {};
  for (const row of judged) {
    byCategory[row.category] ??= { total: 0, loaded: 0, warn: 0, err: 0, target: 0 };
    const bucket = byCategory[row.category];
    bucket.total++;
    if (row.loaded) bucket.loaded++;
    if (row.warnings?.length) bucket.warn++;
    if (row.pageErrors?.length || row.consoleErrors?.length) bucket.err++;
    if (row.warnings?.some((w) => /GSAP target\s*.*\s*not found\./.test(w.text))) bucket.target++;
  }
  console.log(`--sum: ${rows.length} rows (${editing.length} marked editing, ${invalid.length} invalid 404s, both excluded from counts; ${judged.length} judged)`);
  for (const [category, b] of Object.entries(byCategory)) {
    console.log(`${category}: ${b.total} patterns, ${b.loaded} loaded, ${b.warn} with warnings, ${b.target} with target-not-found, ${b.err} with errors`);
  }
  // warning kinds, most frequent first
  const kinds = new Map();
  for (const row of judged) for (const w of row.warnings ?? []) {
    const key = `${w.type}|${normalize(w.text)}`;
    kinds.set(key, (kinds.get(key) ?? 0) + 1);
  }
  const sorted = [...kinds.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  console.log(`\nwarning kinds (${sorted.length} distinct), patterns logging each, most frequent first:`);
  for (const [key, count] of sorted.slice(0, 40)) console.log(`${String(count).padStart(4)}  ${key}`);
  fs.writeFileSync(path.join(OUT_DIR, 'warnkinds.txt'), sorted.map(([key, count]) => `${count}\t${key}`).join('\n') + '\n');
  // the three lists
  const tn = [];
  const er = [];
  const ot = [];
  for (const row of judged) {
    const tag = row.editing ? ' editing' : '';
    for (const w of row.warnings ?? []) {
      if (/GSAP target\s*.*\s*not found\./.test(w.text)) tn.push(`${row.id} ${targetOf(w.text)}${tag}`);
    }
    const firstError = row.pageErrors?.[0] ?? row.consoleErrors?.[0];
    if (firstError) er.push(`${row.id} ${collapse(textOf(firstError)).slice(0, TEXT_MAX)}${tag}`);
    for (const w of row.warnings ?? []) {
      if (/GSAP target\s*.*\s*not found\./.test(w.text)) continue;
      ot.push(`${row.id} ${w.type} ${normalize(w.text)}${tag}`);
    }
  }
  tn.sort(); er.sort(); ot.sort();
  fs.writeFileSync(path.join(OUT_DIR, 'warnings-target-not-found.txt'), tn.join('\n') + (tn.length ? '\n' : ''));
  fs.writeFileSync(path.join(OUT_DIR, 'warnings-errors.txt'), er.join('\n') + (er.length ? '\n' : ''));
  fs.writeFileSync(path.join(OUT_DIR, 'warnings-other.txt'), ot.join('\n') + (ot.length ? '\n' : ''));
  console.log(`\nwrote ${tn.length} target-not-found lines, ${er.length} error lines, ${ot.length} other-warning lines into ${OUT_DIR}`);
  process.exit(0);
}

// ---------- run mode ----------
const args = process.argv.slice(2);
const flag = (name, fallback) => {
  const at = args.indexOf(name);
  return at >= 0 && args[at + 1] ? args[at + 1] : fallback;
};
const workers = Number(flag('--workers', 6));
const filter = flag('--filter', '');
const limit = Number(flag('--limit', 0));
const idsFile = flag('--ids-file', '');

const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, 'catalog.json'), 'utf8'));
const catalogIds = new Set(catalog.map((p) => p.id));
const byId = new Map(listPatterns().map((p) => [p.id, p]));
const idList = idsFile ? fs.readFileSync(idsFile, 'utf8').split('\n').map((s) => s.trim()).filter(Boolean) : null;
const all = idList
  ? idList.flatMap((id) => {
      const pattern = byId.get(id);
      if (!pattern) console.error(`--ids-file: no pattern directory for ${id}, skipped`);
      return pattern ? [pattern] : [];
    })
  : listPatterns(filter).filter((p) => catalogIds.has(p.id));
const missingFromCatalog = listPatterns(filter).filter((p) => !catalogIds.has(p.id)).map((p) => p.id);
// resume: skip ids already recorded
const done = fs.existsSync(OUT_FILE) ? new Set(fs.readFileSync(OUT_FILE, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l).id)) : new Set();
const toRun = (limit ? all.slice(0, limit) : all).filter((p) => !done.has(p.id));

const cardSize = JSON.parse(fs.readFileSync(path.join(ROOT, 'card-size.json'), 'utf8')).size;
const [, W, H, dpr] = /^(\d+)x(\d+)-dpr(\d+)$/.exec(cardSize).map(Number);
const label = `${W}x${H}-dpr${dpr}`;

console.log(`${new Date().toISOString()} catalog has ${catalog.size ?? catalog.length} patterns, ${all.length} match${filter ? ` "${filter}"` : ''}${missingFromCatalog.length ? `, ${missingFromCatalog.length} on disk are not in catalog.json: ${missingFromCatalog.slice(0, 5).join(',')}` : ''}; card size ${W}x${H} at dpr ${dpr}; ${workers} workers; ${done.size} already recorded, ${toRun.length} to run`);
if (!toRun.length) process.exit(0);
fs.mkdirSync(OUT_DIR, { recursive: true });

const server = await startServer({}); // a free port of our own; the gallery's ports are untouched
const origin = server.origin;
const { chromium } = await load('playwright');
const browser = await launchChromium(chromium, { args: BROWSER_ARGS });

const probeUrl = `${origin}/__warnprobe.html`;
const probePage = `<!doctype html><html><head><style>html,body{margin:0;background:#808080;overflow:hidden}iframe{display:block;border:0;width:${W}px;height:${H}px}</style></head><body><iframe id="f" name="pf" title="pattern"></iframe></body></html>`;
const GSAP_URL = '**/vendor/gsap/gsap-core.js';
const patch = async (route) => {
  try {
    const response = await route.fetch();
    await route.fulfill({ response, body: `${await response.text()}\ngsap.ticker.lagSmoothing(0);\n` });
  } catch {
    await route.continue().catch(() => {});
  }
};

let finished = 0;
let errCount = 0;
const started = Date.now();
const record = (row) => {
  fs.appendFileSync(OUT_FILE, `${JSON.stringify(markEditing(row))}\n`);
  finished++;
  if (row.pageErrors?.length || row.consoleErrors?.length || !row.loaded) errCount++;
  if (finished % 200 === 0) console.log(`${new Date().toISOString()} ${finished}/${toRun.length} done, ${errCount} with errors or unloadable, ${Math.round((Date.now() - started) / 1000)} s`);
};

const worker = async (list, index) => {
  const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: dpr, serviceWorkers: 'block' });
  const page = await context.newPage();
  await page.route(probeUrl, (route) => route.fulfill({ status: 200, contentType: 'text/html', body: probePage }));
  await page.route(GSAP_URL, patch);
  await page.goto(probeUrl);
  const frame = page.frame({ name: 'pf' });

  let pageErrors = [];
  let consoleErrors = [];
  let warnings = [];
  let failedRequests = [];
  page.on('pageerror', (error) => {
    pageErrors.push(collapse(String(error.message)).slice(0, TEXT_MAX));
  });
  page.on('console', (message) => {
    const type = message.type();
    if (type !== 'error' && type !== 'warning') return;
    const entry = { type, count: 1, text: collapse(message.text()).slice(0, TEXT_MAX) };
    const bucket = type === 'error' ? consoleErrors : warnings;
    const seen = bucket.find((item) => item.type === type && item.text === entry.text);
    if (seen) seen.count++;
    else bucket.push(entry);
  });
  page.on('response', (response) => {
    if (response.status() >= 400) {
      const text = `${response.status()} ${new URL(response.url()).pathname}`;
      const seen = failedRequests.find((item) => item.text === text);
      if (seen) seen.count++;
      else failedRequests.push({ count: 1, text });
    }
  });
  page.on('requestfailed', (request) => {
    if (request.failure()?.errorText === 'net::ERR_ABORTED') return; // navigations interrupted by the next one
    const text = `FAILED ${request.failure()?.errorText ?? '?'} ${new URL(request.url()).pathname}`;
    const seen = failedRequests.find((item) => item.text === text);
    if (seen) seen.count++;
    else failedRequests.push({ count: 1, text });
  });

  for (const pattern of list) {
    pageErrors = [];
    consoleErrors = [];
    warnings = [];
    failedRequests = [];
    let loaded = false;
    let loadError;
    const at = Date.now();
    try {
      const navigated = page.waitForEvent('framenavigated', (item) => item === frame, { timeout: 45_000 });
      await page.evaluate((url) => {
        document.getElementById('f').src = url;
      }, `${origin}/${pattern.dir}/`);
      await navigated;
      await frame.waitForLoadState('load', { timeout: 45_000 });
      await Promise.race([frame.evaluate(() => document.fonts.ready), sleep(6_000)]);
      loaded = true;
      await sleep(DWELL_MS);
    } catch (error) {
      loadError = collapse(String(error.message)).split('\n')[0].slice(0, TEXT_MAX);
      // give a slow page its dwell anyway so late warnings still land in this pattern's buffers
      await sleep(1_000).catch(() => {});
    }
    const row = {
      id: pattern.id,
      category: pattern.category,
      loaded,
      dwellMs: Date.now() - at,
      size: label,
    };
    if (loadError) row.loadError = loadError;
    if (pageErrors.length) row.pageErrors = pageErrors;
    if (consoleErrors.length) row.consoleErrors = consoleErrors;
    if (warnings.length) row.warnings = warnings;
    if (failedRequests.length) row.failedRequests = failedRequests;
    record(row);
  }
  await context.close();
};

try {
  // Round-robin so every worker gets a mix of categories.
  const lanes = Array.from({ length: workers }, () => []);
  toRun.forEach((pattern, index) => lanes[index % workers].push(pattern));
  await Promise.all(lanes.map((list, index) => (list.length ? worker(list, index) : Promise.resolve())));
} finally {
  await browser.close();
  await server.close();
}
console.log(`${new Date().toISOString()} done: ${toRun.length} run in ${Math.round((Date.now() - started) / 1000)} s, ${errCount} with errors or unloadable; results in ${OUT_FILE}`);
