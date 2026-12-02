/**
 * Image to Sand.
 *
 * Combines a crisp clipped photograph with 5,200 pigment-sampled sand grains stored in typed
 * arrays. An undulating erosion frontier sweeps upward across the plate, releasing grains along
 * exact closed-form parabolic trajectories with horizontal wind sway into a precomputed
 * angle-of-repose stratified dune piled on the floor plinth below. Pure wall-clock motion
 * ensures identical progression at any frame rate; click anywhere to replay.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GRID_COLS = 92; // horizontal grain sampling density (92 * 44 = 4,048 grains)
const GRID_ROWS = 44; // vertical grain sampling density
const COLLAPSE_DURATION = 4.6; // seconds for the erosion front to dissolve the image
const HOLD_DURATION = 2.4; // seconds to hold the settled stratified sand dune
const REFORM_DURATION = 1.1; // seconds to sweep grains back up into the framed plate
const WARMUP = 0.45; // seconds already eroded once the image finishes loading
const GRAVITY = 560; // downward acceleration for falling grains (px/s^2)
const WIND_DRIFT = 28; // lateral breeze carried by falling grains (px/s)
const GRAIN_SIZE = 3.5; // base square size of each pigment sand grain in CSS pixels
const IMAGE_SRC = '/assets/abstract-08.jpg';
// ---------------------------------------------------------------------------------------------

const CYCLE = COLLAPSE_DURATION + HOLD_DURATION + REFORM_DURATION;
const GRAIN_COUNT = GRID_COLS * GRID_ROWS;
const FRONTIER_SAMPLES = 52;

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const erodedOut = document.querySelector('[data-eroded]');
const pourBtn = document.querySelector('[data-pour]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// Pre-rendered warm ambient backlight behind the sand plinth.
const glowSprite = document.createElement('canvas');
glowSprite.width = 256;
glowSprite.height = 256;
const gctx = glowSprite.getContext('2d');
const gg = gctx.createRadialGradient(128, 128, 0, 128, 128, 128);
gg.addColorStop(0, 'rgba(229, 168, 88, 0.16)');
gg.addColorStop(0.55, 'rgba(145, 92, 42, 0.05)');
gg.addColorStop(1, 'rgba(19, 16, 13, 0)');
gctx.fillStyle = gg;
gctx.fillRect(0, 0, 256, 256);

// Typed arrays for zero-allocation per-frame rendering.
const ox = new Float32Array(GRAIN_COUNT);
const oy = new Float32Array(GRAIN_COUNT);
const restX = new Float32Array(GRAIN_COUNT);
const restY = new Float32Array(GRAIN_COUNT);
const releaseT = new Float32Array(GRAIN_COUNT);
const fallDur = new Float32Array(GRAIN_COUNT);
const swayPhase = new Float32Array(GRAIN_COUNT);
const grainSz = new Float32Array(GRAIN_COUNT);
let colorBuckets = [];

let width = 1;
let height = 1;
const plate = { x: 0, y: 0, w: 1, h: 1 };
let floorY = 660;
let imgRef = null;
let imgCanvas = null;
let ready = false;
let epoch = null;

function makeRng(s) {
  let st = s;
  return () => {
    st = (st * 16807) % 2147483647;
    return (st - 1) / 2147483646;
  };
}

// Smooth scalloped erosion profile across normalized column u in [0, 1].
function waveOffset(u) {
  return (
    Math.sin(u * 5.2 + 0.7) * 0.055 +
    Math.sin(u * 12.1 - 1.3) * 0.024 +
    (u - 0.5) * 0.13
  );
}

// Normalized y cutline above which the photograph remains solid at erosion progress p in [0, 1].
function cutYNorm(u, p) {
  const sweep = -0.18 + p * 1.36;
  return 1 - (sweep + waveOffset(u));
}

function buildPlateAndGrains() {
  if (!imgRef) return;
  const { x, y, w, h } = plate;

  // Render crisp cover-fit source canvas matching the plate dimensions.
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  const cx = c.getContext('2d');
  const scale = Math.max(c.width / imgRef.naturalWidth, c.height / imgRef.naturalHeight);
  const dw = imgRef.naturalWidth * scale;
  const dh = imgRef.naturalHeight * scale;
  cx.drawImage(imgRef, (c.width - dw) * 0.5, (c.height - dh) * 0.5, dw, dh);
  imgCanvas = c;

  const pixels = cx.getImageData(0, 0, c.width, c.height).data;
  const rand = makeRng(73141);

  // Sample pigment grains across the plate and group into quantized color buckets
  // so render() only switches ctx.fillStyle ~80 times instead of 4,000+ times per frame.
  const order = new Uint32Array(GRAIN_COUNT);
  const bucketMap = new Map();
  for (let row = 0; row < GRID_ROWS; row++) {
    const vBase = (row + 0.5) / GRID_ROWS;
    for (let col = 0; col < GRID_COLS; col++) {
      const idx = row * GRID_COLS + col;
      order[idx] = idx;
      const u = Math.max(0, Math.min(0.999, (col + 0.2 + rand() * 0.6) / GRID_COLS));
      const v = Math.max(0, Math.min(0.999, vBase + (rand() - 0.5) * (0.7 / GRID_ROWS)));

      ox[idx] = x + u * w;
      oy[idx] = y + v * h;

      const px = Math.min(c.width - 1, Math.floor(u * c.width));
      const py = Math.min(c.height - 1, Math.floor(v * c.height));
      const p4 = (py * c.width + px) * 4;
      const tint = 0.92 + rand() * 0.16;
      const r = Math.min(248, Math.round((pixels[p4] * tint) / 28) * 28);
      const g = Math.min(248, Math.round((pixels[p4 + 1] * tint) / 28) * 28);
      const b = Math.min(248, Math.round((pixels[p4 + 2] * tint) / 28) * 28);
      const key = (r << 16) | (g << 8) | b;
      let list = bucketMap.get(key);
      if (!list) {
        list = { color: `rgb(${r},${g},${b})`, items: [] };
        bucketMap.set(key, list);
      }
      list.items.push(idx);

      // Solve cutYNorm(u, p) = v for p -> release timestamp inside [0, COLLAPSE_DURATION].
      const pRelease = (1 - v - waveOffset(u) + 0.18) / 1.36;
      const jitter = (rand() - 0.5) * 0.065;
      releaseT[idx] = Math.max(0.02, Math.min(COLLAPSE_DURATION - 0.08, (pRelease + jitter) * COLLAPSE_DURATION));
      swayPhase[idx] = rand() * Math.PI * 2;
      grainSz[idx] = GRAIN_SIZE * (0.78 + rand() * 0.52);
    }
  }
  colorBuckets = Array.from(bucketMap.values(), (b) => ({
    color: b.color,
    indices: Uint32Array.from(b.items),
  }));

  // Sort grains chronologically by release time so lower rows form the base of the stratified dune.
  order.sort((a, b) => releaseT[a] - releaseT[b]);

  // Accumulate an angle-of-repose sand dune heightmap along the plinth floor.
  const trayLeft = Math.max(width * 0.34, x - w * 0.16);
  const trayRight = Math.min(width - 28, x + w * 1.16);
  const trayW = Math.max(80, trayRight - trayLeft);
  const BINS = 140;
  const binW = trayW / BINS;
  const heap = new Float32Array(BINS);
  const maxPileH = Math.max(85, height * 0.24);
  const grainArea = (trayW * maxPileH * 0.56) / GRAIN_COUNT;
  const pileInc = (grainArea / binW) * 1.55;

  for (let k = 0; k < GRAIN_COUNT; k++) {
    const idx = order[k];
    const approxDrop = Math.max(40, floorY - oy[idx]);
    const approxFall = Math.sqrt((2 * approxDrop) / GRAVITY);
    const scatter = (rand() - 0.5) * w * 0.22;
    const landX = ox[idx] + WIND_DRIFT * approxFall + scatter;
    let bin = Math.max(2, Math.min(BINS - 3, Math.floor(((landX - trayLeft) / trayW) * BINS)));

    // Simple cellular sand avalanche: slide downhill until resting within angle of repose.
    for (let slide = 0; slide < 12; slide++) {
      const hCur = heap[bin];
      const hL = bin > 1 ? heap[bin - 1] : hCur + 99;
      const hR = bin < BINS - 2 ? heap[bin + 1] : hCur + 99;
      const slope = 2.6;
      if (hCur - hL > slope && hL <= hR) bin--;
      else if (hCur - hR > slope && hR < hL) bin++;
      else break;
    }

    const pileY = floorY - heap[bin] - (rand() * 2.2);
    heap[bin] += pileInc;
    heap[Math.max(0, bin - 1)] += pileInc * 0.22;
    heap[Math.min(BINS - 1, bin + 1)] += pileInc * 0.22;

    restX[idx] = trayLeft + (bin + 0.15 + rand() * 0.7) * binW;
    restY[idx] = Math.max(y + h * 0.58, pileY);
    const drop = Math.max(18, restY[idx] - oy[idx]);
    fallDur[idx] = Math.sqrt((2 * drop) / GRAVITY) * (0.88 + rand() * 0.24);
  }

  ready = true;
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const side = width >= 920;
  const aspect = 1.6;
  floorY = Math.round(height - Math.max(42, height * 0.085));
  if (side) {
    const availW = width * 0.52;
    const availH = height * 0.58;
    let w = availW;
    let h = w / aspect;
    if (h > availH) {
      h = availH;
      w = h * aspect;
    }
    plate.w = Math.round(w);
    plate.h = Math.round(h);
    plate.x = Math.round(width * 0.42 + (availW - w) * 0.5);
    plate.y = Math.round(height * 0.11);
  } else {
    const w = width * 0.86;
    const h = Math.min(height * 0.38, w / aspect);
    plate.w = Math.round(h * aspect);
    plate.h = Math.round(h);
    plate.x = Math.round((width - plate.w) * 0.5);
    plate.y = Math.round(height * 0.34);
  }

  if (imgRef) buildPlateAndGrains();
}

function render(now) {
  ctx.fillStyle = '#13100d';
  ctx.fillRect(0, 0, width, height);

  const elapsed = epoch === null ? WARMUP : Math.max(0, now - epoch);
  const local = elapsed % CYCLE;
  let simTime;
  let progress;
  if (local < COLLAPSE_DURATION) {
    simTime = local;
    progress = local / COLLAPSE_DURATION;
  } else if (local < COLLAPSE_DURATION + HOLD_DURATION) {
    simTime = COLLAPSE_DURATION + (local - COLLAPSE_DURATION);
    progress = 1;
  } else {
    const r = (local - COLLAPSE_DURATION - HOLD_DURATION) / REFORM_DURATION;
    const ease = 1 - r * r * (3 - 2 * r);
    simTime = COLLAPSE_DURATION * ease;
    progress = ease;
  }

  if (erodedOut) erodedOut.textContent = `${String(Math.round(progress * 100)).padStart(2, '0')}%`;

  const { x, y, w, h } = plate;

  // Warm ambient glow resting over the sand dune floor.
  const gr = Math.max(w, h) * 0.92;
  ctx.drawImage(glowSprite, x + w * 0.5 - gr, floorY - gr * 0.72, gr * 2, gr * 1.45);

  // Subtle architectural stone floor plinth and ghost frame where the plate stood.
  ctx.strokeStyle = 'rgba(229, 198, 158, 0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x - w * 0.14, floorY + 2.5);
  ctx.lineTo(x + w * 1.14, floorY + 2.5);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 240, 218, 0.025)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(229, 198, 158, 0.14)';
  ctx.strokeRect(x - 0.5, y - 0.5, w + 1, h + 1);

  // Engraved archival label revealed behind the crumbling image.
  ctx.fillStyle = 'rgba(229, 198, 158, 0.24)';
  ctx.font = '500 11px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.fillText('PLATE 08 · EROSION STUDY · 4,048 GRAINS', x + w * 0.5, y + h * 0.52);

  if (!ready || !imgCanvas) return;

  // 1. Crisp intact upper region of the photograph clipped cleanly along the scalloped erosion wave.
  if (progress < 0.995) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y);
    for (let s = FRONTIER_SAMPLES; s >= 0; s--) {
      const u = s / FRONTIER_SAMPLES;
      const cutV = Math.max(0, Math.min(1, cutYNorm(u, progress)));
      ctx.lineTo(x + u * w, y + cutV * h);
    }
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(imgCanvas, x, y, w, h);
    ctx.restore();
  }

  // 2. Active cascading and dune-settled pigment grains grouped by color bucket (zero allocations).
  for (let b = 0; b < colorBuckets.length; b++) {
    const bucket = colorBuckets[b];
    const ids = bucket.indices;
    let styled = false;
    for (let k = 0; k < ids.length; k++) {
      const i = ids[k];
      const dt = simTime - releaseT[i];
      if (dt < 0) continue;

      if (!styled) {
        ctx.fillStyle = bucket.color;
        styled = true;
      }

      const dur = fallDur[i];
      let gx;
      let gy;
      const sz = grainSz[i];
      if (dt < dur) {
        const frac = dt / dur;
        const sway = Math.sin(dt * 4.6 + swayPhase[i]) * 8 * Math.sin(frac * Math.PI);
        gx = ox[i] + (restX[i] - ox[i]) * frac + sway;
        gy = oy[i] + (restY[i] - oy[i]) * (frac * frac);
      } else {
        gx = restX[i];
        gy = restY[i];
      }

      ctx.fillRect(gx - sz * 0.5, gy - sz * 0.5, sz, sz);
    }
  }
}

function restart() {
  epoch = performance.now() / 1000 - 0.1;
}

pourBtn.addEventListener('click', restart);
canvas.addEventListener('click', restart);
new ResizeObserver(layout).observe(hero);
layout();

const img = new Image();
img.onload = () => {
  imgRef = img;
  buildPlateAndGrains();
  epoch = performance.now() / 1000 - WARMUP;
  render(performance.now() / 1000);
};
img.src = IMAGE_SRC;

function frame(ms) {
  render(ms / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
