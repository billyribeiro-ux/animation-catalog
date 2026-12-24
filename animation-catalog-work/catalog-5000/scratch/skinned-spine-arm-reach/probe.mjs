// Probe: open one pattern page, print page errors and console errors with stacks.
import { createRequire } from 'node:module';
const req = createRequire('/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs');
const { chromium } = req('playwright');
const url = process.argv[2] || 'http://127.0.0.1:4174/patterns/gl/skinned-spine-arm-reach/';
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => console.log('PAGEERROR:', e.stack || e.message));
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('CONSOLE', m.type().toUpperCase() + ':', m.text()); });
await page.goto(url, { waitUntil: 'load' });
await page.waitForTimeout(2500);
await browser.close();
console.log('probe done');
