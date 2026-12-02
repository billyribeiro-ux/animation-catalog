/**
 * Image Voronoi. Rebuilds an image from drifting Voronoi cells computed on a compact offscreen
 * buffer and drawn cleanly onto the full-bleed stage with crisp cell borders.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_SRC = '/assets/abstract-08.jpg';
const BUFFER_W = 240; // offscreen Voronoi computation width
const BUFFER_H = 135; // offscreen Voronoi computation height
const SEED_COUNT = 72; // number of Voronoi cells
const ORBIT_RADIUS = 14; // seed drift amplitude in buffer pixels
const DRIFT_SPEED = 0.9; // radians per second
const BORDER_RGB = [14, 16, 21]; // dark stained-glass lead line
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const off = document.createElement('canvas');
off.width = BUFFER_W;
off.height = BUFFER_H;
const octx = off.getContext('2d');
const outImage = octx.createImageData(BUFFER_W, BUFFER_H);
const cellIds = new Uint16Array(BUFFER_W * BUFFER_H);

let width = 1;
let height = 1;
let srcPixels = null;

// Deterministic stratified seed sites
let s = 9187;
const rand = () => {
  s = (s * 16807) % 2147483647;
  return s / 2147483647;
};

const seeds = [];
const cols = 12;
const rows = 6;
for (let r = 0; r < rows; r++) {
  for (let c = 0; c < cols; c++) {
    if (seeds.length >= SEED_COUNT) break;
    seeds.push({
      bx: ((c + 0.15 + rand() * 0.7) / cols) * BUFFER_W,
      by: ((r + 0.15 + rand() * 0.7) / rows) * BUFFER_H,
      px: rand() * Math.PI * 2,
      py: rand() * Math.PI * 2,
      fx: 0.7 + rand() * 0.6,
      fy: 0.7 + rand() * 0.6,
      x: 0,
      y: 0,
      r: 0,
      g: 0,
      b: 0,
    });
  }
}

function sampleImage(img) {
  const tmp = document.createElement('canvas');
  tmp.width = BUFFER_W;
  tmp.height = BUFFER_H;
  const tctx = tmp.getContext('2d');
  tctx.drawImage(img, 0, 0, BUFFER_W, BUFFER_H);
  srcPixels = tctx.getImageData(0, 0, BUFFER_W, BUFFER_H).data;
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function draw(now) {
  ctx.fillStyle = '#0e1015';
  ctx.fillRect(0, 0, width, height);
  if (!srcPixels) return;

  const t = now * DRIFT_SPEED;
  for (let i = 0; i < seeds.length; i++) {
    const sd = seeds[i];
    sd.x = Math.max(1, Math.min(BUFFER_W - 2, sd.bx + Math.cos(t * sd.fx + sd.px) * ORBIT_RADIUS));
    sd.y = Math.max(1, Math.min(BUFFER_H - 2, sd.by + Math.sin(t * sd.fy + sd.py) * ORBIT_RADIUS));
    const idx = (Math.floor(sd.y) * BUFFER_W + Math.floor(sd.x)) * 4;
    sd.r = srcPixels[idx];
    sd.g = srcPixels[idx + 1];
    sd.b = srcPixels[idx + 2];
  }

  // Assign each pixel to its nearest seed
  for (let y = 0; y < BUFFER_H; y++) {
    const rowOffset = y * BUFFER_W;
    for (let x = 0; x < BUFFER_W; x++) {
      let best = 0;
      let bestDist = 1e9;
      for (let i = 0; i < seeds.length; i++) {
        const dx = x - seeds[i].x;
        const dy = y - seeds[i].y;
        const d = dx * dx + dy * dy;
        if (d < bestDist) {
          bestDist = d;
          best = i;
        }
      }
      cellIds[rowOffset + x] = best;
    }
  }

  // Write colors and dark borders where adjacent pixels belong to different cells
  const data = outImage.data;
  for (let y = 0; y < BUFFER_H; y++) {
    const rowOffset = y * BUFFER_W;
    for (let x = 0; x < BUFFER_W; x++) {
      const i = rowOffset + x;
      const id = cellIds[i];
      const isBorder =
        (x + 1 < BUFFER_W && cellIds[i + 1] !== id) ||
        (y + 1 < BUFFER_H && cellIds[i + BUFFER_W] !== id);
      const p = i * 4;
      if (isBorder) {
        data[p] = BORDER_RGB[0];
        data[p + 1] = BORDER_RGB[1];
        data[p + 2] = BORDER_RGB[2];
        data[p + 3] = 255;
      } else {
        const sd = seeds[id];
        data[p] = sd.r;
        data[p + 1] = sd.g;
        data[p + 2] = sd.b;
        data[p + 3] = 255;
      }
    }
  }

  octx.putImageData(outImage, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(off, 0, 0, width, height);

  // Subtle seed nuclei
  const sx = width / BUFFER_W;
  const sy = height / BUFFER_H;
  ctx.fillStyle = 'rgba(244, 241, 234, 0.45)';
  for (let i = 0; i < seeds.length; i++) {
    ctx.beginPath();
    ctx.arc(seeds[i].x * sx, seeds[i].y * sy, 2, 0, Math.PI * 2);
    ctx.fill();
  }
}

const img = new Image();
img.src = IMAGE_SRC;
img.onload = () => sampleImage(img);
if (img.complete && img.naturalWidth > 0) sampleImage(img);

new ResizeObserver(layout).observe(hero);
layout();

function frame(now) {
  draw(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
