// For every pattern with a frame diff above 5%, build pairs/<id>.jpg: three rows, each row
// the software frame left and the GPU frame right at 560 px wide, labelled with capturedMs.
import fs from 'node:fs';
import path from 'node:path';
import { load } from '/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs';

const BASE = '/Users/billyribeiro/clones/animation-catalog-work/gate-gpu';
const W = 560, H = 315, LABEL_H = 20, PAD = 8;
const diffs = JSON.parse(fs.readFileSync(path.join(BASE, 'frame-diffs.json'), 'utf8'));
const choices = JSON.parse(fs.readFileSync(path.join(BASE, 'chosen-repeats.json'), 'utf8'));
const { PNG } = await load('pngjs');
const { chromium } = await load('playwright');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 100, height: 100 }, deviceScaleFactor: 1 });
await page.setContent('<canvas id="c"></canvas>');
fs.mkdirSync(path.join(BASE, 'pairs'), { recursive: true });

const framePath = (mode, repeat, id, index) => {
  const root = path.join(BASE, `${mode === 'software' ? 'sw' : 'gpu'}-r${repeat}`);
  for (const lane of fs.readdirSync(root).filter((n) => /^lane\d+$/.test(n))) {
    const file = path.join(root, lane, 'patterns', id.split('.')[0], id.split('.')[1], `frame-${index}.png`);
    if (fs.existsSync(file)) return file;
  }
  return null;
};
const drawImage = (b64, x, y, w, h) => page.evaluate(async ({ b64, x, y, w, h }) => {
  const image = new Image();
  image.src = 'data:image/png;base64,' + b64;
  await image.decode();
  document.getElementById('c').getContext('2d').drawImage(image, x, y, w, h);
}, { b64, x, y, w, h });
const drawLabel = (text, x, y, size, color) => page.evaluate(({ text, x, y, size, color }) => {
  const c = document.getElementById('c').getContext('2d');
  c.fillStyle = color; c.font = `${size}px Menlo, monospace`;
  c.fillText(text, x, y);
}, { text, x, y, size, color });

for (const entry of diffs) {
  if (!entry.frames.some((f) => (f.diffPercent ?? 0) > 5)) continue;
  const pick = choices[entry.id];
  const width = PAD + W * 2 + PAD * 2 + PAD;
  const height = 26 + 3 * (LABEL_H + H + PAD);
  await page.setViewportSize({ width, height });
  await page.evaluate(({ width, height }) => {
    const canvas = document.getElementById('c');
    canvas.width = width; canvas.height = height;
    const c = canvas.getContext('2d');
    c.fillStyle = '#fff'; c.fillRect(0, 0, width, height);
  }, { width, height });
  const pending = [drawLabel(`${entry.id}  (software left | gpu right)`, PAD, 16, 13, '#111')];
  for (let i = 0; i < 3; i++) {
    const y = 26 + i * (LABEL_H + H + PAD);
    const swMs = pick.software.capturedMs[i], gpuMs = pick.gpu.capturedMs[i];
    pending.push(drawLabel(`sw #${i} at ${swMs ?? '-'} ms`, PAD, y + 14, 11, '#444'));
    pending.push(drawLabel(`gpu #${i} at ${gpuMs ?? '-'} ms   diff ${(entry.frames[i].diffPercent ?? 0)}%`, PAD + W + PAD * 2, y + 14, 11, '#444'));
    const swFile = framePath('software', pick.software.repeat, entry.id, i);
    const gpuFile = framePath('gpu', pick.gpu.repeat, entry.id, i);
    if (swFile) pending.push(drawImage(PNG.sync.write(PNG.sync.read(fs.readFileSync(swFile))).toString('base64'), PAD, y + 18, W, H));
    if (gpuFile) pending.push(drawImage(PNG.sync.write(PNG.sync.read(fs.readFileSync(gpuFile))).toString('base64'), PAD + W + PAD * 2, y + 18, W, H));
  }
  await Promise.all(pending);
  await new Promise((r) => setTimeout(r, 250));
  const out = path.join(BASE, 'pairs', `${entry.id}.jpg`);
  await page.screenshot({ path: out, type: 'jpeg', quality: 85, clip: { x: 0, y: 0, width, height } });
  console.log(`wrote ${path.basename(out)}`);
}
await browser.close();
