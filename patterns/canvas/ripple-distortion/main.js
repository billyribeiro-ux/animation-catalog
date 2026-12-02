/**
 * Multi-source concentric ripple distortion on a 2D canvas.
 *
 * Wave packets expand on the wall clock so their physical speed stays faithful at any frame
 * rate. Each active ring accumulates into a shared heightfield only inside its own annulus,
 * then a single refraction and specular pass displaces the source image along the surface slope.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_SRC = '/assets/abstract-02.jpg'; // arched artwork refracted beneath the water surface
const BUF_W = 400; // pixel-processing buffer width (scaled up by CSS)
const BUF_H = 225; // pixel-processing buffer height
const WAVE_SPEED = 128; // radial expansion speed in buffer pixels per second
const WAVE_FREQ = 0.34; // spatial frequency of concentric crests (radians per pixel)
const PACKET_HALF = 56; // half-width of each traveling wave packet in buffer pixels
const PACKET_SIGMA = 22; // Gaussian envelope spread controlling ring count
const DAMPING = 0.56; // exponential decay rate per second
const REFRACT = 18; // refraction displacement strength in pixels
const SPECULAR = 68; // directional specular highlight gain along wave crests
const DROP_INTERVAL = 0.85; // seconds between ambient raindrop impacts
const WARMUP = 2.1; // seconds of ambient drops already expanding on load
// ---------------------------------------------------------------------------------------------

const DROP_ANCHORS = [
  [0.64, 0.44],
  [0.44, 0.62],
  [0.78, 0.28],
  [0.54, 0.3],
  [0.72, 0.68],
  [0.36, 0.42],
];

const hero = document.querySelector('[data-hero]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d', { alpha: false });
const readout = document.querySelector('[data-readout]');

canvas.width = BUF_W;
canvas.height = BUF_H;

const offCanvas = document.createElement('canvas');
offCanvas.width = BUF_W;
offCanvas.height = BUF_H;
const offCtx = offCanvas.getContext('2d', { willReadFrequently: true });

const dstData = ctx.createImageData(BUF_W, BUF_H);
const dstBytes = dstData.data;
const dst32 = new Uint32Array(dstBytes.buffer);

let srcBytes = new Uint8ClampedArray(BUF_W * BUF_H * 4);
let src32 = new Uint32Array(srcBytes.buffer);

const heightMap = new Float32Array(BUF_W * BUF_H);
const invTwoSigmaSq = 1 / (2 * PACKET_SIGMA * PACKET_SIGMA);
const MAX_AGE = 3.2;

function seedFallbackArcs() {
  offCtx.fillStyle = '#0c1c2c';
  offCtx.fillRect(0, 0, BUF_W, BUF_H);
  const colors = ['#1b4d72', '#2e7aa8', '#60b6d9', '#d4ebf7'];
  for (let i = 0; i < 14; i++) {
    offCtx.strokeStyle = colors[i % colors.length];
    offCtx.lineWidth = 6;
    offCtx.beginPath();
    offCtx.arc(BUF_W * 0.65, BUF_H * 0.55, 22 + i * 20, 0, Math.PI * 2);
    offCtx.stroke();
  }
  const snap = offCtx.getImageData(0, 0, BUF_W, BUF_H);
  srcBytes = snap.data;
  src32 = new Uint32Array(srcBytes.buffer);
}

function loadArtwork(img) {
  const imgRatio = img.naturalWidth / img.naturalHeight;
  const bufRatio = BUF_W / BUF_H;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;
  if (imgRatio > bufRatio) {
    sw = sh * bufRatio;
    sx = (img.naturalWidth - sw) * 0.5;
  } else {
    sh = sw / bufRatio;
    sy = (img.naturalHeight - sh) * 0.5;
  }
  offCtx.drawImage(img, sx, sy, sw, sh, 0, 0, BUF_W, BUF_H);
  // Cool hydro tint so specular water crests read with high contrast.
  offCtx.fillStyle = 'rgba(8, 24, 40, 0.22)';
  offCtx.fillRect(0, 0, BUF_W, BUF_H);
  const snap = offCtx.getImageData(0, 0, BUF_W, BUF_H);
  srcBytes = snap.data;
  src32 = new Uint32Array(srcBytes.buffer);
}

seedFallbackArcs();

const img = new Image();
img.src = IMAGE_SRC;
img.onload = () => loadArtwork(img);

// Small ring buffer for interactive visitor drops (no per-frame allocation).
const USER_POOL = 5;
const userDrops = Array.from({ length: USER_POOL }, () => ({ cx: 0, cy: 0, born: -99, amp: 1 }));
let userCursor = 0;
let lastMoveDrop = -1;

function spawnDrop(clientX, clientY, amp) {
  const rect = hero.getBoundingClientRect();
  const nx = Math.max(0.05, Math.min(0.95, (clientX - rect.left) / rect.width));
  const ny = Math.max(0.05, Math.min(0.95, (clientY - rect.top) / rect.height));
  const slot = userDrops[userCursor];
  slot.cx = nx * BUF_W;
  slot.cy = ny * BUF_H;
  slot.born = performance.now() / 1000 + WARMUP;
  slot.amp = amp;
  userCursor = (userCursor + 1) % USER_POOL;
}

hero.addEventListener('pointerdown', (e) => spawnDrop(e.clientX, e.clientY, 1.35));
hero.addEventListener('pointermove', (e) => {
  const now = performance.now() / 1000;
  if (now - lastMoveDrop > 0.28) {
    lastMoveDrop = now;
    spawnDrop(e.clientX, e.clientY, 0.85);
  }
});

function addRing(cx, cy, age, amp) {
  if (age <= 0 || age > MAX_AGE) return false;
  const front = age * WAVE_SPEED;
  const decay = Math.exp(-age * DAMPING) * amp;
  if (decay < 0.03) return false;

  const innerR = Math.max(0, front - PACKET_HALF);
  const outerR = front + PACKET_HALF;
  const innerSq = innerR * innerR;
  const outerSq = outerR * outerR;

  const x0 = Math.max(1, Math.floor(cx - outerR));
  const x1 = Math.min(BUF_W - 2, Math.ceil(cx + outerR));
  const y0 = Math.max(1, Math.floor(cy - outerR));
  const y1 = Math.min(BUF_H - 2, Math.ceil(cy + outerR));

  for (let y = y0; y <= y1; y++) {
    const dy = y - cy;
    const dySq = dy * dy;
    const rowOff = y * BUF_W;
    for (let x = x0; x <= x1; x++) {
      const dx = x - cx;
      const dSq = dx * dx + dySq;
      if (dSq < innerSq || dSq > outerSq) continue;
      const dist = Math.sqrt(dSq);
      const delta = dist - front;
      const env = Math.exp(-(delta * delta) * invTwoSigmaSq);
      heightMap[rowOff + x] += Math.sin(delta * WAVE_FREQ) * env * decay;
    }
  }
  return true;
}

function render(now) {
  const clock = now + WARMUP;
  heightMap.fill(0);

  let activeRings = 0;
  const latestIdx = Math.floor(clock / DROP_INTERVAL);
  const oldestIdx = Math.max(0, latestIdx - 3);
  for (let idx = oldestIdx; idx <= latestIdx; idx++) {
    const anchor = DROP_ANCHORS[idx % DROP_ANCHORS.length];
    const age = clock - idx * DROP_INTERVAL;
    if (addRing(anchor[0] * BUF_W, anchor[1] * BUF_H, age, 1.15)) {
      activeRings++;
    }
  }
  for (let i = 0; i < USER_POOL; i++) {
    const drop = userDrops[i];
    if (addRing(drop.cx, drop.cy, clock - drop.born, drop.amp)) {
      activeRings++;
    }
  }

  dst32.set(src32);

  for (let y = 1; y < BUF_H - 1; y++) {
    const row = y * BUF_W;
    for (let x = 1; x < BUF_W - 1; x++) {
      const idx = row + x;
      const gx = heightMap[idx + 1] - heightMap[idx - 1];
      const gy = heightMap[idx + BUF_W] - heightMap[idx - BUF_W];
      if (gx === 0 && gy === 0) continue;

      const sx = Math.max(0, Math.min(BUF_W - 1, (x + gx * REFRACT) | 0));
      const sy = Math.max(0, Math.min(BUF_H - 1, (y + gy * REFRACT) | 0));
      const sOff = (sy * BUF_W + sx) * 4;
      const dOff = idx * 4;
      const glint = (gx * 0.7 + gy * 0.7) * SPECULAR;

      dstBytes[dOff] = Math.max(0, Math.min(255, srcBytes[sOff] + glint * 0.88));
      dstBytes[dOff + 1] = Math.max(0, Math.min(255, srcBytes[sOff + 1] + glint * 0.96));
      dstBytes[dOff + 2] = Math.max(0, Math.min(255, srcBytes[sOff + 2] + glint * 1.12));
      dstBytes[dOff + 3] = 255;
    }
  }

  ctx.putImageData(dstData, 0, 0);
  readout.textContent = `RINGS ${String(activeRings).padStart(2, '0')} · ${WAVE_SPEED} PX/S`;
}

function frame(ms) {
  render(ms / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
