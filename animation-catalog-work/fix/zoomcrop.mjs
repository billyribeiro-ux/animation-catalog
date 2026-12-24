// Read-only zoom crops of captured preview frames, for defect review at full detail.
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from '/Users/billyribeiro/clones/animation-catalog/tools/node_modules/pngjs/lib/png.js';
import { chromium } from '/Users/billyribeiro/clones/animation-catalog/tools/node_modules/playwright/index.mjs';

const CATALOG = '/Users/billyribeiro/clones/animation-catalog';
const OUT = '/Users/billyribeiro/clones/animation-catalog-work/fix';
// [pattern, frame, x0, y0, x1, y1, zoom, outName]
const crops = [
  ['whetstone-hone-bevel', 1, 200, 350, 430, 410, 5, 'zoom-whetstone-f1-burr.png'],
  ['whetstone-hone-bevel', 2, 40, 340, 400, 420, 3, 'zoom-whetstone-f2-burr.png'],
  ['claw-hammer-nail-seating', 1, 560, 370, 1010, 530, 2, 'zoom-hammer-f1-blow.png'],
  ['ratchet-pawl-bolt-drive', 2, 800, 320, 1250, 530, 2, 'zoom-ratchet-f2-off.png'],
];
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  for (const [name, frame, x0, y0, x1, y1, zoom, out] of crops) {
    const file = path.join(CATALOG, 'patterns/pointer', name, `preview-${frame}.jpg`);
    const b64 = fs.readFileSync(file).toString('base64');
    const dataUrl = await page.evaluate(async ({ b64, x0, y0, x1, y1, zoom }) => {
      const image = new Image();
      await new Promise((resolve, reject) => { image.onload = resolve; image.onerror = reject; image.src = `data:image/jpeg;base64,${b64}`; });
      const w = Math.round((x1 - x0) * zoom);
      const h = Math.round((y1 - y0) * zoom);
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const g = canvas.getContext('2d');
      g.imageSmoothingEnabled = false;
      g.drawImage(image, x0, y0, x1 - x0, y1 - y0, 0, 0, w, h);
      return canvas.toDataURL('image/png');
    }, { b64, x0, y0, x1, y1, zoom });
    fs.writeFileSync(path.join(OUT, out), Buffer.from(dataUrl.split(',')[1], 'base64'));
    console.log(out);
  }
} finally {
  await browser.close();
}
