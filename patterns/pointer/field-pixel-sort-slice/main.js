/**
 * Pixel-sort sweep. A photographic plate sits on a low-res canvas; when the pointer moves
 * fast enough, the horizontal band under it is sorted by luminance — each row's pixels are
 * reordered dark to bright, smearing the image into ordered stripes. Every sorted band keeps
 * a snapshot and heals back into the plate over a couple of seconds.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FIELD_W = 640;
const FIELD_H = 360;
const SLICE_H = 16;         // rows per sorted band, in field px
const TRIGGER_SPEED = 380;  // px/s of pointer movement that triggers a slice
const COOLDOWN = 0.13;      // s between slices
const HEAL = 2.6;           // s for a sorted band to fade back into the plate
const MAX_SLICES = 7;       // snapshot pool
const IMAGE = '/assets/abstract-06.jpg';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const bandsEl = document.querySelector('[data-bands]');
const ctx = canvas.getContext('2d');

canvas.width = FIELD_W;
canvas.height = FIELD_H;
ctx.imageSmoothingEnabled = true;

const work = document.createElement('canvas');
work.width = FIELD_W;
work.height = FIELD_H;
const workCtx = work.getContext('2d', { willReadFrequently: true });

const pool = [];
const poolCtxs = [];
for (let i = 0; i < MAX_SLICES; i++) {
  const snap = document.createElement('canvas');
  snap.width = FIELD_W;
  snap.height = SLICE_H;
  pool.push(snap);
  poolCtxs.push(snap.getContext('2d', { willReadFrequently: true }));
}
let poolHead = 0;
const scratch = poolCtxs[0].createImageData(FIELD_W, SLICE_H);
const lum = new Float32Array(FIELD_W);
const order = new Array(FIELD_W);
for (let i = 0; i < FIELD_W; i++) order[i] = i;

const active = [];
let totalBands = 0;

function drawCover(c, img, w, h) {
  const s = Math.max(w / img.width, h / img.height);
  const dw = img.width * s;
  const dh = img.height * s;
  c.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
}

function trigger(clientY, now) {
  const stageH = Math.max(1, stage.clientHeight);
  const yF = (clientY / stageH) * FIELD_H;
  const y0 = Math.max(0, Math.min(FIELD_H - SLICE_H, Math.round(yF - SLICE_H / 2)));
  const idx = poolHead;
  poolHead = (poolHead + 1) % MAX_SLICES;
  // Drop any live record that points at the snapshot we are about to reuse.
  for (let i = active.length - 1; i >= 0; i--) {
    if (active[i].idx === idx) active.splice(i, 1);
  }
  const src = workCtx.getImageData(0, y0, FIELD_W, SLICE_H);
  const sd = src.data;
  const od = scratch.data;
  for (let row = 0; row < SLICE_H; row++) {
    const base = row * FIELD_W * 4;
    for (let i = 0; i < FIELD_W; i++) {
      const p = base + i * 4;
      lum[i] = sd[p] * 0.299 + sd[p + 1] * 0.587 + sd[p + 2] * 0.114;
    }
    order.sort((a, b) => lum[a] - lum[b]);
    for (let i = 0; i < FIELD_W; i++) {
      const s = base + order[i] * 4;
      const o = base + i * 4;
      od[o] = sd[s];
      od[o + 1] = sd[s + 1];
      od[o + 2] = sd[s + 2];
      od[o + 3] = 255;
    }
  }
  poolCtxs[idx].putImageData(scratch, 0, 0);
  active.push({ idx, y: y0, t0: now });
  totalBands++;
}

let lastX = 0;
let lastY = 0;
let lastT = 0;
let lastTrigger = -9;
window.addEventListener('pointermove', (e) => {
  const now = performance.now() / 1000;
  const dt = now - lastT;
  if (lastT > 0 && dt > 0.004) {
    const speed = Math.hypot(e.clientX - lastX, e.clientY - lastY) / dt;
    if (speed > TRIGGER_SPEED && now - lastTrigger > COOLDOWN) {
      trigger(e.clientY, now);
      lastTrigger = now;
    }
  }
  lastX = e.clientX;
  lastY = e.clientY;
  lastT = now;
});

let frameCount = 0;

function frame(nowMs) {
  const now = nowMs / 1000;
  ctx.drawImage(work, 0, 0);
  for (let i = active.length - 1; i >= 0; i--) {
    const s = active[i];
    const p = (now - s.t0) / HEAL;
    if (p >= 1) {
      active.splice(i, 1);
      continue;
    }
    ctx.globalAlpha = Math.pow(1 - p, 1.5);
    ctx.drawImage(pool[s.idx], 0, s.y);
  }
  ctx.globalAlpha = 1;
  if ((frameCount & 15) === 0) bandsEl.textContent = String(totalBands);
  frameCount++;
  requestAnimationFrame(frame);
}

// Warm grey placeholder, then the plate once it is decoded.
workCtx.fillStyle = '#1a1a1e';
workCtx.fillRect(0, 0, FIELD_W, FIELD_H);
requestAnimationFrame(frame);

const img = new Image();
img.src = IMAGE;
img
  .decode()
  .then(() => {
    drawCover(workCtx, img, FIELD_W, FIELD_H);
  })
  .catch(() => {
    const grad = workCtx.createLinearGradient(0, 0, FIELD_W, FIELD_H);
    grad.addColorStop(0, '#24203a');
    grad.addColorStop(0.5, '#7a3b2a');
    grad.addColorStop(1, '#d9a04c');
    workCtx.fillStyle = grad;
    workCtx.fillRect(0, 0, FIELD_W, FIELD_H);
  });
