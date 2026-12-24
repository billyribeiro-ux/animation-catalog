// Scratch probe 6: check for a service worker and compare in-page fetched main.js with disk.
const { chromium } = require('/Users/billyribeiro/clones/animation-catalog/tools/node_modules/playwright');
const { createHash } = require('crypto');
const fs = require('fs');

(async () => {
  const base = process.argv[2] || 'http://localhost:4174';
  const disk = fs.readFileSync('/Users/billyribeiro/clones/animation-catalog/patterns/image/spot-varnish-gloss-rake/main.js');
  const diskHash = createHash('sha256').update(disk).digest('hex').slice(0, 16);
  console.log('disk sha256[0:16] =', diskHash, 'bytes', disk.length);
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.goto(base + '/patterns/image/spot-varnish-gloss-rake/', { waitUntil: 'load', timeout: 45000 });
  const out = await page.evaluate(async () => {
    const regs = await navigator.serviceWorker?.getRegistrations?.() ?? [];
    const keys = await caches.keys().catch(() => []);
    const res = await fetch('./main.js', { cache: 'no-store' });
    const text = await res.text();
    const buf = new TextEncoder().encode(text);
    const digest = await crypto.subtle.digest('SHA-256', buf);
    const hex = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 16);
    return { swCount: regs.length, swScopes: regs.map((r) => r.scope), cacheKeys: keys, fetchHash: hex, bytes: text.length };
  });
  console.log(JSON.stringify(out, null, 1));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
