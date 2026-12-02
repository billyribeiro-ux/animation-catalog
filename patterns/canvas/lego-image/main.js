/**
 * LEGO brick mosaic reconstruction on 2D canvas.
 *
 * Samples a photograph onto a stud grid, matches every cell to a curated ABS brick palette,
 * greedily merges adjacent matching cells into 2x2, 1x2, 2x1 and 1x1 interlocking bricks, and
 * animates them snapping down onto a dark studded baseplate. Settled bricks are stamped once
 * onto an offscreen canvas while only actively dropping bricks animate per frame.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_SRC = '/assets/abstract-02.jpg'; // source artwork
const STUD_SIZE = 22; // pixel width of a single 1x1 stud cell
const BUILD_DURATION = 4.0; // seconds for the mosaic wave to assemble across the plate
const HOLD_DURATION = 2.4; // seconds the completed mosaic rests before sweeping out
const WARMUP = 0.55; // seconds pre-elapsed so frame 0 already shows rich brick structure
const DROP_HEIGHT = 38; // vertical lift in px before a brick snaps into its studs
const BRICK_PALETTE = [
  [210, 35, 24],   // bright red
  [246, 134, 24],  // bright orange
  [242, 205, 55],  // bright yellow
  [38, 128, 66],   // bright green
  [0, 143, 155],   // dark turquoise
  [0, 88, 191],    // bright blue
  [54, 174, 191],  // medium azure
  [235, 98, 136],  // coral pink
  [124, 77, 178],  // medium lavender
  [54, 48, 118],   // dark royal purple
  [184, 136, 54],  // warm gold
  [188, 116, 72],  // medium nougat
  [240, 242, 240], // white
  [158, 164, 170], // light bluish gray
  [78, 84, 92],    // dark bluish gray
  [25, 31, 40],    // jet black
];
// ---------------------------------------------------------------------------------------------

const LOOP = BUILD_DURATION + HOLD_DURATION;

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d', { alpha: false });
const countOut = document.querySelector('[data-count]');

const sampleCanvas = document.createElement('canvas');
const sampleCtx = sampleCanvas.getContext('2d', { willReadFrequently: true });
const baseplateCanvas = document.createElement('canvas');
const baseplateCtx = baseplateCanvas.getContext('2d');
const settledCanvas = document.createElement('canvas');
const settledCtx = settledCanvas.getContext('2d');

const img = new Image();
img.decoding = 'async';
img.src = IMAGE_SRC;

let width = 1;
let height = 1;
let cell = STUD_SIZE;
let cols = 1;
let rows = 1;
let offsetX = 0;
let offsetY = 0;
let bricks = [];
let settledCount = 0;
let studSprites = [];
let ready = false;
let startMs = performance.now();
let pointer = { x: -9999, y: -9999 };

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const rgbStr = (r, g, b) => `rgb(${clamp(Math.round(r), 0, 255)},${clamp(Math.round(g), 0, 255)},${clamp(Math.round(b), 0, 255)})`;

function nearestColor(r, g, b) {
  let best = 0;
  let bestDist = Infinity;
  for (let i = 0; i < BRICK_PALETTE.length; i++) {
    const p = BRICK_PALETTE[i];
    const dr = r - p[0];
    const dg = g - p[1];
    const db = b - p[2];
    const d = dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11;
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  }
  return best;
}

function bakeStudSprites() {
  studSprites = BRICK_PALETTE.map(([r, g, b]) => {
    const c = document.createElement('canvas');
    c.width = cell;
    c.height = cell;
    const g2 = c.getContext('2d');
    const cx = cell * 0.5;
    const cy = cell * 0.5;
    const rad = cell * 0.31;

    g2.fillStyle = 'rgba(0, 0, 0, 0.34)';
    g2.beginPath();
    g2.arc(cx + cell * 0.06, cy + cell * 0.08, rad * 1.04, 0, Math.PI * 2);
    g2.fill();

    g2.fillStyle = rgbStr(r * 0.78, g * 0.78, b * 0.78);
    g2.beginPath();
    g2.arc(cx, cy + cell * 0.03, rad, 0, Math.PI * 2);
    g2.fill();

    g2.fillStyle = rgbStr(r * 1.07 + 8, g * 1.07 + 8, b * 1.07 + 8);
    g2.beginPath();
    g2.arc(cx, cy - cell * 0.015, rad * 0.94, 0, Math.PI * 2);
    g2.fill();

    g2.strokeStyle = 'rgba(255, 255, 255, 0.48)';
    g2.lineWidth = Math.max(1.2, cell * 0.075);
    g2.beginPath();
    g2.arc(cx, cy - cell * 0.015, rad * 0.72, Math.PI * 1.08, Math.PI * 1.66);
    g2.stroke();

    return c;
  });
}

function bakeBaseplate() {
  baseplateCanvas.width = width;
  baseplateCanvas.height = height;
  const g = baseplateCtx;
  g.fillStyle = '#151922';
  g.fillRect(0, 0, width, height);

  const rad = cell * 0.29;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const px = offsetX + x * cell;
      const py = offsetY + y * cell;
      const cx = px + cell * 0.5;
      const cy = py + cell * 0.5;

      g.fillStyle = '#1b202b';
      g.fillRect(px + 0.5, py + 0.5, cell - 1, cell - 1);

      g.fillStyle = 'rgba(0, 0, 0, 0.45)';
      g.beginPath();
      g.arc(cx + 1.5, cy + 2, rad, 0, Math.PI * 2);
      g.fill();

      g.fillStyle = '#222836';
      g.beginPath();
      g.arc(cx, cy, rad, 0, Math.PI * 2);
      g.fill();

      g.strokeStyle = 'rgba(255, 255, 255, 0.09)';
      g.lineWidth = 1;
      g.beginPath();
      g.arc(cx, cy, rad * 0.76, Math.PI * 1.05, Math.PI * 1.7);
      g.stroke();
    }
  }
}

function resetSettledLayer() {
  settledCanvas.width = width;
  settledCanvas.height = height;
  settledCtx.drawImage(baseplateCanvas, 0, 0);
  settledCount = 0;
}

function drawBrick(targetCtx, b, lift, alpha) {
  const px = offsetX + b.gx * cell;
  const py = offsetY + b.gy * cell;
  const pw = b.bw * cell;
  const ph = b.bh * cell;

  targetCtx.globalAlpha = alpha;
  if (lift > 0.6) {
    targetCtx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    targetCtx.fillRect(px + lift * 0.35 + 1, py + lift * 0.45 + 1, pw - 2, ph - 2);
  }

  const by = py - lift;
  targetCtx.fillStyle = '#0c0e13';
  targetCtx.fillRect(px, by, pw, ph);
  targetCtx.fillStyle = b.baseFill;
  targetCtx.fillRect(px + 1, by + 1, pw - 2, ph - 2);

  targetCtx.fillStyle = b.hiFill;
  targetCtx.fillRect(px + 1, by + 1, pw - 2, 2);
  targetCtx.fillRect(px + 1, by + 1, 2, ph - 2);
  targetCtx.fillStyle = b.loFill;
  targetCtx.fillRect(px + 1, by + ph - 3, pw - 2, 2);
  targetCtx.fillRect(px + pw - 3, by + 1, 2, ph - 2);

  const sprite = studSprites[b.color];
  for (let dy = 0; dy < b.bh; dy++) {
    for (let dx = 0; dx < b.bw; dx++) {
      targetCtx.drawImage(sprite, px + dx * cell, by + dy * cell);
    }
  }
  targetCtx.globalAlpha = 1;
}

function buildMosaic() {
  if (!img.naturalWidth || !img.naturalHeight) return;

  sampleCanvas.width = cols;
  sampleCanvas.height = rows;

  const imgRatio = img.naturalWidth / img.naturalHeight;
  const gridRatio = cols / rows;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;
  if (imgRatio > gridRatio) {
    sw = img.naturalHeight * gridRatio;
    sx = (img.naturalWidth - sw) * 0.5;
  } else {
    sh = img.naturalWidth / gridRatio;
    sy = (img.naturalHeight - sh) * 0.5;
  }
  sampleCtx.drawImage(img, sx, sy, sw, sh, 0, 0, cols, rows);
  const data = sampleCtx.getImageData(0, 0, cols, rows).data;

  const grid = new Uint8Array(cols * rows);
  for (let i = 0; i < cols * rows; i++) {
    const off = i << 2;
    const r = data[off];
    const g = data[off + 1];
    const b = data[off + 2];
    const avg = (r + g + b) / 3;
    const sr = clamp(avg + (r - avg) * 1.24, 0, 255);
    const sg = clamp(avg + (g - avg) * 1.24, 0, 255);
    const sb = clamp(avg + (b - avg) * 1.24, 0, 255);
    grid[i] = nearestColor(sr, sg, sb);
  }

  const used = new Uint8Array(cols * rows);
  bricks = [];
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const idx = y * cols + x;
      if (used[idx]) continue;
      const c = grid[idx];
      let bw = 1;
      let bh = 1;

      const canRight = x + 1 < cols && !used[idx + 1] && grid[idx + 1] === c;
      const canDown = y + 1 < rows && !used[idx + cols] && grid[idx + cols] === c;
      const canDiag = canRight && canDown && !used[idx + cols + 1] && grid[idx + cols + 1] === c;

      if (canDiag && rand() < 0.58) {
        bw = 2;
        bh = 2;
      } else if (canRight && (!canDown || rand() < 0.55)) {
        bw = 2;
      } else if (canDown) {
        bh = 2;
      }

      for (let dy = 0; dy < bh; dy++) {
        for (let dx = 0; dx < bw; dx++) {
          used[(y + dy) * cols + (x + dx)] = 1;
        }
      }

      const p = BRICK_PALETTE[c];
      const wave = ((x + bw * 0.5) / cols) * 0.72 + ((y + bh * 0.5) / rows) * 0.28 + (rand() - 0.5) * 0.07;
      bricks.push({
        gx: x,
        gy: y,
        bw,
        bh,
        color: c,
        baseFill: rgbStr(p[0], p[1], p[2]),
        hiFill: rgbStr(p[0] + 42, p[1] + 42, p[2] + 42),
        loFill: rgbStr(p[0] * 0.62, p[1] * 0.62, p[2] * 0.62),
        order: clamp(wave, 0, 1),
      });
    }
  }

  // Sort strictly by arrival order so settled bricks can be stamped incrementally.
  bricks.sort((a, b) => a.order - b.order);
  resetSettledLayer();
  ready = true;
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  cell = Math.max(16, Math.round(STUD_SIZE * Math.min(width / 1280, height / 720)));
  cols = Math.ceil(width / cell);
  rows = Math.ceil(height / cell);
  offsetX = Math.floor((width - cols * cell) * 0.5);
  offsetY = Math.floor((height - rows * cell) * 0.5);

  bakeStudSprites();
  bakeBaseplate();
  if (img.naturalWidth) {
    buildMosaic();
    render((performance.now() - startMs) / 1000);
  }
}

function easeOutBack(x) {
  const c1 = 1.45;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

function render(now) {
  if (!ready) {
    ctx.drawImage(baseplateCanvas, 0, 0);
    return;
  }

  const t = (now + WARMUP) % LOOP;
  const buildFrac = Math.min(1, t / BUILD_DURATION);
  const span = 0.14;

  // Find how many bricks have fully snapped into the plate.
  let targetSettled = 0;
  while (targetSettled < bricks.length) {
    const startAt = bricks[targetSettled].order * (1 - span);
    if (buildFrac < startAt + span) break;
    targetSettled++;
  }

  if (targetSettled < settledCount) {
    resetSettledLayer();
  }
  for (let i = settledCount; i < targetSettled; i++) {
    drawBrick(settledCtx, bricks[i], 0, 1);
  }
  settledCount = targetSettled;

  // Blit all settled bricks + baseplate in a single fast call.
  ctx.drawImage(settledCanvas, 0, 0);

  // Draw only the active mid-air snapping frontier bricks.
  for (let i = settledCount; i < bricks.length; i++) {
    const b = bricks[i];
    const startAt = b.order * (1 - span);
    const prog = (buildFrac - startAt) / span;
    if (prog <= 0.001) break;
    const eased = easeOutBack(clamp(prog, 0, 1));
    const lift = (1 - eased) * DROP_HEIGHT;
    drawBrick(ctx, b, lift, clamp(prog * 2.4, 0, 1));
  }

  // Interactive hover pop for bricks near the pointer.
  if (pointer.x > -9000) {
    for (let i = 0; i < settledCount; i++) {
      const b = bricks[i];
      const cx = offsetX + (b.gx + b.bw * 0.5) * cell;
      const cy = offsetY + (b.gy + b.bh * 0.5) * cell;
      const dist = Math.hypot(cx - pointer.x, cy - pointer.y);
      if (dist < cell * 3.8) {
        const hoverLift = (1 - dist / (cell * 3.8)) * 7;
        drawBrick(ctx, b, hoverLift, 1);
      }
    }
  }

  countOut.textContent = `${String(settledCount).padStart(4, '0')} / ${String(bricks.length).padStart(4, '0')}`;
}

img.addEventListener('load', () => {
  startMs = performance.now();
  buildMosaic();
  render(0);
});
if (img.complete && img.naturalWidth) {
  buildMosaic();
}

hero.addEventListener('pointermove', (event) => {
  const rect = hero.getBoundingClientRect();
  pointer.x = event.clientX - rect.left;
  pointer.y = event.clientY - rect.top;
});
hero.addEventListener('pointerleave', () => {
  pointer.x = -9999;
  pointer.y = -9999;
});

new ResizeObserver(layout).observe(hero);
layout();

function frame(now) {
  render((now - startMs) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
