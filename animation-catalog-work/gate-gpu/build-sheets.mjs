// Comparison sheets: for each sample pattern, one strip with its three software frames
// above its three GPU frames (from the repeat with typical timing), each frame 420 px wide,
// labelled with id, mode and capturedMs. Six patterns per sheet -> sheets-1.jpg, sheets-2.jpg ...
// usage: node build-sheets.mjs [choiceFile]
import fs from 'node:fs';
import path from 'node:path';
import { load } from '/Users/billyribeiro/clones/animation-catalog/tools/lib.mjs';

const BASE = '/Users/billyribeiro/clones/animation-catalog-work/gate-gpu';
const FRAME_W = 420;
const FRAME_H = 236; // 1280x720 scaled down
const COLS = 2;
const PAD = 10;
const LABEL_H = 20;
const BLOCK_W = FRAME_W * 3 + PAD * 2 + 20;
const BLOCK_H = LABEL_H + FRAME_H + 6 + LABEL_H + FRAME_H + 16;

// Pick the repeat with the typical timing: total capture cost closest to the mean of the two.
function chooseRepeat(entry, mode) {
  const runs = (entry[mode] ?? []).filter(Boolean);
  if (!runs.length) return null;
  const sums = runs.map((r) => r.captureMs.reduce((a, c) => a + c, 0));
  const mean = sums.reduce((a, c) => a + c, 0) / sums.length;
  let best = 0;
  for (let i = 1; i < runs.length; i++) if (Math.abs(sums[i] - mean) < Math.abs(sums[best] - mean)) best = i;
  return { run: runs[best], repeat: best + 1 };
}

const measurements = JSON.parse(fs.readFileSync(path.join(BASE, 'measurements.json'), 'utf8'));
const forced = process.argv[2] && JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));

const { PNG } = await load('pngjs');
const { chromium } = await load('playwright');
const browser = await chromium.launch();

const choices = {};
const blocks = [];
for (const entry of measurements.patterns) {
  const id = entry.id;
  let pick = forced?.[id] ?? null;
  if (!pick) {
    const sw = chooseRepeat(entry, 'software');
    const gpu = chooseRepeat(entry, 'gpu');
    if (!sw || !gpu) { console.error(`skip ${id}: missing run`); continue; }
    pick = { software: { repeat: sw.repeat, capturedMs: sw.run.capturedMs }, gpu: { repeat: gpu.repeat, capturedMs: gpu.run.capturedMs } };
  }
  choices[id] = pick;
  const framePath = (mode, repeat, index) => {
    const root = path.join(BASE, `${mode === 'software' ? 'sw' : 'gpu'}-r${repeat}`);
    for (const lane of fs.readdirSync(root).filter((n) => /^lane\d+$/.test(n))) {
      const file = path.join(root, lane, 'patterns', id.split('.')[0], id.split('.')[1], `frame-${index}.png`);
      if (fs.existsSync(file)) return file;
    }
    return null;
  };
  const rows = [];
  for (const mode of ['software', 'gpu']) {
    const { repeat, capturedMs } = pick[mode];
    const frames = [];
    for (let i = 0; i < 3; i++) {
      const file = framePath(mode, repeat, i);
      if (!file) { console.error(`missing frame ${mode} r${repeat} ${id} #${i}`); frames.push(null); continue; }
      frames.push(PNG.sync.write(PNG.sync.read(fs.readFileSync(file))).toString('base64'));
    }
    rows.push({ mode, repeat, capturedMs, frames });
  }
  blocks.push({ id, rows });
}
fs.writeFileSync(path.join(BASE, 'chosen-repeats.json'), JSON.stringify(choices, null, 2) + '\n');
console.log(`blocks: ${blocks.length}`);

const page = await browser.newPage({ viewport: { width: 100, height: 100 }, deviceScaleFactor: 1 });
await page.setContent('<canvas id="c"></canvas>');
const drawImage = (b64, x, y, w, h) => page.evaluate(async ({ b64, x, y, w, h }) => {
  const image = new Image();
  image.src = 'data:image/png;base64,' + b64;
  await image.decode();
  const c = document.getElementById('c').getContext('2d');
  c.drawImage(image, x, y, w, h);
}, { b64, x, y, w, h });
const drawLabel = (text, x, y, size, color) => page.evaluate(({ text, x, y, size, color }) => {
  const c = document.getElementById('c').getContext('2d');
  c.fillStyle = color; c.font = `${size}px Menlo, monospace`;
  c.fillText(text, x, y);
}, { text, x, y, size, color });

const sheets = Math.ceil(blocks.length / (COLS * 3));
for (let s = 0; s < sheets; s++) {
  const slice = blocks.slice(s * COLS * 3, (s + 1) * COLS * 3);
  const rows = Math.ceil(slice.length / COLS);
  const width = COLS * (BLOCK_W + PAD) + PAD;
  const height = PAD + rows * (BLOCK_H + PAD);
  await page.setViewportSize({ width, height });
  await page.evaluate(({ width, height }) => {
    const canvas = document.getElementById('c');
    canvas.width = width; canvas.height = height;
    const c = canvas.getContext('2d');
    c.fillStyle = '#fff'; c.fillRect(0, 0, width, height);
  }, { width, height });
  const pending = [];
  slice.forEach((block, i) => {
    const col = i % COLS, row = Math.floor(i / COLS);
    const x0 = PAD + col * (BLOCK_W + PAD), y0 = PAD + row * (BLOCK_H + PAD);
    pending.push(drawLabel(block.id, x0, y0 + 14, 13, '#111'));
    block.rows.forEach((r, j) => {
      const y = y0 + LABEL_H + j * (FRAME_H + LABEL_H + 6);
      pending.push(drawLabel(`${r.mode} r${r.repeat}  capturedMs ${r.capturedMs.map((v) => (v == null ? '-' : v)).join(' / ')}`, x0, y + 13, 12, '#444'));
      r.frames.forEach((b64, k) => {
        const x = x0 + k * (FRAME_W + 10);
        if (b64) {
          pending.push(drawImage(b64, x, y + 18, FRAME_W, FRAME_H));
        } else {
          pending.push(drawLabel('missing', x + 4, y + 18 + 100, 14, '#c00'));
        }
      });
    });
  });
  await Promise.all(pending);
  await new Promise((r) => setTimeout(r, 300));
  await page.screenshot({ path: path.join(BASE, `sheets-${s + 1}.jpg`), type: 'jpeg', quality: 82, clip: { x: 0, y: 0, width, height } });
  console.log(`wrote sheets-${s + 1}.jpg with ${slice.length} patterns`);
}
await browser.close();
