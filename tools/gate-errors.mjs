#!/usr/bin/env node
// Prints the full text of a pattern's page and console errors. The gate's report keeps only
// the first 200 characters of a message, which cuts off shader compile logs.
//
//   node tools/gate-errors.mjs <id | substring> [more ...]
import { BROWSER_ARGS, ROOT, launchChromium, listPatterns, load, sleep, startServer } from './lib.mjs';

const seen = new Set();
const targets = process.argv.slice(2).flatMap((arg) => listPatterns(arg)).filter((pattern) => (seen.has(pattern.id) ? false : seen.add(pattern.id)));
if (!targets.length) {
  console.error('No patterns matched. Usage: node tools/gate-errors.mjs <id|substring> [more...]');
  process.exit(2);
}
const { chromium } = await load('playwright');
const server = await startServer();
const browser = await launchChromium(chromium, { args: BROWSER_ARGS });
try {
  for (const pattern of targets) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(`page error: ${error.message}\n${String(error.stack ?? '').split('\n').slice(0, 4).join('\n')}`));
    page.on('console', (message) => {
      if (message.type() === 'error' && !/^Failed to load resource/.test(message.text())) errors.push(`console error: ${message.text()}`);
    });
    await page.goto(`${server.origin}/${pattern.dir}/`, { waitUntil: 'load', timeout: 45_000 });
    await sleep(3000);
    console.log(`=== ${pattern.id}: ${errors.length ? '' : 'no errors'}`);
    for (const error of [...new Set(errors)]) console.log(error.slice(0, 3000));
    await context.close();
  }
} finally {
  await browser.close();
  await server.close();
}
