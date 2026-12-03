/**
 * Glitch Horizontal Band Sync.
 *
 * Pre-renders a high-contrast plate to an offscreen buffer and draws it in horizontal raster
 * slices. On each periodic cycle, horizontal sync jitters displace bands with stepped timing
 * and subtle RGB chroma edges before decaying and locking completely razor sharp.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_SRC = '/assets/abstract-03.jpg';
const CYCLE_SEC = 3.2; // full period: burst -> pull-in -> crisp lock
const JITTER_SHARE = 0.46; // fraction of cycle spent in active band-sync jitter
const PULLIN_SHARE = 0.68; // cycle fraction where pull-in completes and razor-sharp lock begins
const BAND_COUNT = 16; // horizontal raster bands displaced during sync loss
const MAX_OFFSET_PX = 54; // peak horizontal slice displacement in CSS pixels
const STEP_HZ = 10; // discrete sync-jitter steps per second during burst
const CONTRAST = 1.24; // high-contrast punch applied to the source plate
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const pillEl = document.querySelector('[data-pill]');
const statusEl = document.querySelector('[data-status]');
const offsetEl = document.querySelector('[data-offset]');
const bandsEl = document.querySelector('[data-bands]');
const fillEl = document.querySelector('[data-fill]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const BUF_W = 880;
const BUF_H = 550;

const baseCanvas = document.createElement('canvas');
const redCanvas = document.createElement('canvas');
const cyanCanvas = document.createElement('canvas');
baseCanvas.width = redCanvas.width = cyanCanvas.width = BUF_W;
baseCanvas.height = redCanvas.height = cyanCanvas.height = BUF_H;

let width = 1;
let height = 1;
let ready = false;
const startMs = performance.now();

function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function buildBuffers(img) {
  const bCtx = baseCanvas.getContext('2d');
  const rCtx = redCanvas.getContext('2d');
  const cCtx = cyanCanvas.getContext('2d');

  const imgAspect = img.naturalWidth / img.naturalHeight;
  const bufAspect = BUF_W / BUF_H;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;
  if (imgAspect > bufAspect) {
    sw = img.naturalHeight * bufAspect;
    sx = (img.naturalWidth - sw) * 0.5;
  } else {
    sh = img.naturalWidth / bufAspect;
    sy = (img.naturalHeight - sh) * 0.5;
  }

  bCtx.drawImage(img, sx, sy, sw, sh, 0, 0, BUF_W, BUF_H);
  const src = bCtx.getImageData(0, 0, BUF_W, BUF_H);
  const redData = rCtx.createImageData(BUF_W, BUF_H);
  const cyanData = cCtx.createImageData(BUF_W, BUF_H);
  const d = src.data;
  const rOut = redData.data;
  const cOut = cyanData.data;

  for (let i = 0; i < d.length; i += 4) {
    const r = Math.max(0, Math.min(255, Math.round((d[i] - 128) * CONTRAST + 128)));
    const g = Math.max(0, Math.min(255, Math.round((d[i + 1] - 128) * CONTRAST + 128)));
    const b = Math.max(0, Math.min(255, Math.round((d[i + 2] - 128) * CONTRAST + 128)));
    d[i] = r;
    d[i + 1] = g;
    d[i + 2] = b;

    rOut[i] = r;
    rOut[i + 1] = 0;
    rOut[i + 2] = 0;
    rOut[i + 3] = 255;

    cOut[i] = 0;
    cOut[i + 1] = g;
    cOut[i + 2] = b;
    cOut[i + 3] = 255;
  }

  bCtx.putImageData(src, 0, 0);
  rCtx.putImageData(redData, 0, 0);
  cCtx.putImageData(cyanData, 0, 0);
  ready = true;
}

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function render(nowMs) {
  if (!ready) return;
  const elapsed = (nowMs - startMs) / 1000;
  const phase = (elapsed % CYCLE_SEC) / CYCLE_SEC;
  const stepSeed = Math.floor(elapsed * STEP_HZ);

  let energy = 0;
  let stateText = 'H-SYNC LOCKED';
  let locked = true;

  if (phase < JITTER_SHARE) {
    energy = 0.72 + 0.28 * Math.sin((phase / JITTER_SHARE) * Math.PI);
    stateText = 'H-SYNC JITTER · UNLOCKED';
    locked = false;
  } else if (phase < PULLIN_SHARE) {
    const pullT = (phase - JITTER_SHARE) / (PULLIN_SHARE - JITTER_SHARE);
    energy = (1 - pullT) ** 1.6 * 0.55;
    stateText = 'H-SYNC PULL-IN';
    locked = false;
  }

  ctx.fillStyle = '#060708';
  ctx.fillRect(0, 0, width, height);

  if (locked || energy < 0.01) {
    ctx.drawImage(baseCanvas, 0, 0, BUF_W, BUF_H, 0, 0, width, height);
    pillEl.dataset.locked = 'true';
    statusEl.textContent = 'H-SYNC LOCKED';
    offsetEl.textContent = '±00 px';
    bandsEl.textContent = `00 / ${BAND_COUNT}`;
    fillEl.style.width = `${Math.round(phase * 100)}%`;
    fillEl.style.background = '#52e58c';
    return;
  }

  // Generate variable-height band boundaries for crisp horizontal sync tearing.
  let yCursor = 0;
  let peakPx = 0;
  let activeBands = 0;

  for (let i = 0; i < BAND_COUNT; i++) {
    const remaining = BAND_COUNT - i;
    const avg = (1 - yCursor) / remaining;
    const jitterH = i === BAND_COUNT - 1 ? 1 - yCursor : avg * (0.55 + hash(stepSeed * 31 + i * 7) * 0.9);
    const y0 = yCursor;
    const y1 = Math.min(1, yCursor + jitterH);
    yCursor = y1;

    const sy = Math.round(y0 * BUF_H);
    const sh = Math.max(1, Math.round((y1 - y0) * BUF_H));
    const dy = y0 * height;
    const dh = (y1 - y0) * height + 0.6;

    const r1 = hash(stepSeed * 19 + i * 13);
    const r2 = hash(stepSeed * 43 + i * 29);
    const active = r1 > 0.24;
    const signed = (r2 * 2 - 1) * (r2 > 0.72 || r2 < 0.28 ? 1.0 : 0.42);
    const dx = active ? signed * MAX_OFFSET_PX * energy : 0;

    if (Math.abs(dx) > 1.5) activeBands++;
    peakPx = Math.max(peakPx, Math.abs(dx));

    // Draw wrapped horizontal band so screen edges stay populated cleanly.
    ctx.drawImage(baseCanvas, 0, sy, BUF_W, sh, dx, dy, width, dh);
    if (dx > 0) {
      ctx.drawImage(baseCanvas, 0, sy, BUF_W, sh, dx - width, dy, width, dh);
    } else if (dx < 0) {
      ctx.drawImage(baseCanvas, 0, sy, BUF_W, sh, dx + width, dy, width, dh);
    }

    // Subtle red/cyan chroma sync split on high-displacement bands.
    if (Math.abs(dx) > 14 * energy) {
      const split = Math.sign(dx) * (4 + Math.min(10, Math.abs(dx) * 0.22));
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = 0.45 * energy;
      ctx.drawImage(redCanvas, 0, sy, BUF_W, sh, dx + split, dy, width, dh);
      ctx.drawImage(cyanCanvas, 0, sy, BUF_W, sh, dx - split, dy, width, dh);
      ctx.restore();

      // Thin white horizontal sync-pulse hairline along the seam.
      ctx.fillStyle = `rgba(255, 255, 255, ${0.28 * energy})`;
      ctx.fillRect(0, dy, width, 1);
    }
  }

  // Subtle raster scanlines visible only while sync is unlocked.
  ctx.fillStyle = `rgba(0, 0, 0, ${0.14 * energy})`;
  for (let y = 0; y < height; y += 4) {
    ctx.fillRect(0, y, width, 1);
  }

  pillEl.dataset.locked = 'false';
  statusEl.textContent = stateText;
  offsetEl.textContent = `±${String(Math.round(peakPx)).padStart(2, '0')} px`;
  bandsEl.textContent = `${String(activeBands).padStart(2, '0')} / ${BAND_COUNT}`;
  fillEl.style.width = `${Math.round(phase * 100)}%`;
  fillEl.style.background = '#ff5c38';
}

function tick(now) {
  render(now);
  requestAnimationFrame(tick);
}

new ResizeObserver(() => {
  resize();
  render(performance.now());
}).observe(stage);
resize();

const img = new Image();
img.src = IMAGE_SRC;
img.onload = () => {
  buildBuffers(img);
  render(performance.now());
  requestAnimationFrame(tick);
};
