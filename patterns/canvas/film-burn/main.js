/**
 * 35mm celluloid film burn eating organically across a projected frame.
 *
 * A multi-octave FBM + blister scalar field is precomputed once on a compact 320x180 buffer,
 * and every frame maps the advancing burn threshold through a 256-entry thermal color LUT
 * (intact emulsion -> charred soot -> molten tangerine -> incandescent gold -> lamp white).
 * Sprocket holes, vertical gate scratches and 24fps flicker complete the projection gate.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BURN_W = 320; // offscreen burn field width (scaled smoothly onto the canvas)
const BURN_H = 180; // offscreen burn field height
const CYCLE_SECONDS = 6.8; // full burn cycle duration before cutting to a fresh frame
const WARMUP_SECONDS = 0.0; // starting offset in the burn cycle
const IGNITION_X = 0.66; // initial hotspot X where the arc lamp blisters the emulsion first
const IGNITION_Y = 0.34; // initial hotspot Y
const FLICKER_FPS = 24; // projector shutter cadence for subtle gate weave and scratches
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const burnOut = document.querySelector('[data-burn]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;

// Load local landscape artwork as the projected 35mm film frame.
const photo = new Image();
let photoReady = false;
photo.onload = () => {
  photoReady = true;
  render(currentSec);
};
photo.src = '/assets/depth-color.jpg';

// Deterministic smooth 2D value noise for organic blister propagation.
let rng = 9001;
function rand() {
  rng = (rng * 16807) % 2147483647;
  return (rng - 1) / 2147483646;
}
const PERM = new Uint8Array(512);
for (let i = 0; i < 256; i++) PERM[i] = i;
for (let i = 255; i > 0; i--) {
  const j = Math.floor(rand() * (i + 1));
  const tmp = PERM[i];
  PERM[i] = PERM[j];
  PERM[j] = tmp;
}
for (let i = 0; i < 256; i++) PERM[i + 256] = PERM[i];

function hash2(ix, iy) {
  return PERM[(PERM[ix & 255] + (iy & 255)) & 255] / 255;
}

function noise2(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

// Precompute the organic burn arrival threshold per pixel (0 = burns first, 1 = burns last).
const burnField = new Float32Array(BURN_W * BURN_H);
const blisterSpots = [
  { x: IGNITION_X, y: IGNITION_Y, w: 0.66 },
  { x: 0.38, y: 0.44, w: 0.48 },
  { x: 0.56, y: 0.58, w: 0.52 },
  { x: 0.80, y: 0.62, w: 0.44 },
];

for (let y = 0; y < BURN_H; y++) {
  const v = y / (BURN_H - 1);
  for (let x = 0; x < BURN_W; x++) {
    const u = x / (BURN_W - 1);
    const nx = u * 6.0;
    const ny = v * 3.8;
    const fbm =
      noise2(nx, ny) * 0.52 +
      noise2(nx * 2.1 + 11.4, ny * 2.1 - 5.2) * 0.3 +
      noise2(nx * 4.5 - 7.1, ny * 4.5 + 9.3) * 0.18;

    // Distance to nearest thermal blister hotspot (aspect corrected)
    let minD = 1.5;
    for (let s = 0; s < blisterSpots.length; s++) {
      const sp = blisterSpots[s];
      const dx = (u - sp.x) * 1.45;
      const dy = v - sp.y;
      const d = Math.hypot(dx, dy) / sp.w;
      if (d < minD) minD = d;
    }

    const combined = minD * 0.58 + fbm * 0.50 - 0.04;
    burnField[y * BURN_W + x] = Math.max(0, Math.min(1, combined));
  }
}

// Precompute 256-entry thermal celluloid melt LUT (RGBA) mapped over heat in [0, 1].
const LUT = new Uint8Array(256 * 4);
const STOPS = [
  [0.0, 20, 9, 5, 0], // intact emulsion (transparent overlay)
  [0.07, 16, 7, 4, 242], // charred dark soot rim blistering ahead of the flame
  [0.18, 96, 20, 6, 252], // deep scorched mahogany
  [0.34, 232, 68, 12, 255], // molten vermilion celluloid
  [0.54, 255, 164, 34, 255], // blazing amber-orange melt
  [0.72, 255, 228, 132, 255], // incandescent yellow-white lip
  [0.86, 255, 248, 224, 255], // burned-through arc-lamp cream white
  [1.0, 255, 245, 214, 255],
];

for (let i = 0; i < 256; i++) {
  const t = i / 255;
  let k = 0;
  while (k < STOPS.length - 2 && t > STOPS[k + 1][0]) k++;
  const a = STOPS[k];
  const b = STOPS[k + 1];
  const f = (t - a[0]) / Math.max(0.0001, b[0] - a[0]);
  LUT[i * 4] = Math.round(a[1] + (b[1] - a[1]) * f);
  LUT[i * 4 + 1] = Math.round(a[2] + (b[2] - a[2]) * f);
  LUT[i * 4 + 2] = Math.round(a[3] + (b[3] - a[3]) * f);
  LUT[i * 4 + 3] = Math.round(a[4] + (b[4] - a[4]) * f);
}

const burnCanvas = document.createElement('canvas');
burnCanvas.width = BURN_W;
burnCanvas.height = BURN_H;
const bctx = burnCanvas.getContext('2d');
const burnImg = bctx.createImageData(BURN_W, BURN_H);
const burnPixels = burnImg.data;

let currentSec = 0;

function drawFilmBackdrop(gateX, gateY, gateW, gateH, weaveX, weaveY) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(gateX, gateY, gateW, gateH);
  ctx.clip();

  if (photoReady) {
    // Cover-fit the 35mm photograph into the projector gate
    const imgRatio = photo.naturalWidth / photo.naturalHeight;
    const gateRatio = gateW / gateH;
    let drawW = gateW;
    let drawH = gateH;
    let ox = gateX;
    let oy = gateY;
    if (gateRatio > imgRatio) {
      drawH = gateW / imgRatio;
      oy = gateY - (drawH - gateH) * 0.5;
    } else {
      drawW = gateH * imgRatio;
      ox = gateX - (drawW - gateW) * 0.5;
    }
    ctx.drawImage(photo, ox + weaveX, oy + weaveY, drawW, drawH);
  } else {
    // Warm celluloid sunset gradient fallback before image decode completes
    const g = ctx.createLinearGradient(0, gateY, 0, gateY + gateH);
    g.addColorStop(0, '#2a222b');
    g.addColorStop(0.5, '#6b4238');
    g.addColorStop(1, '#1d1614');
    ctx.fillStyle = g;
    ctx.fillRect(gateX, gateY, gateW, gateH);
  }

  // Slight warm sepia cinema grade
  ctx.fillStyle = 'rgba(38, 22, 10, 0.16)';
  ctx.fillRect(gateX, gateY, gateW, gateH);
  ctx.restore();
}

function drawSprockets(railW, tick) {
  ctx.fillStyle = '#0a0807';
  ctx.fillRect(0, 0, railW, height);
  ctx.fillRect(width - railW, 0, railW, height);

  const holeW = Math.round(railW * 0.44);
  const holeH = Math.round(holeW * 0.72);
  const step = Math.round(holeH * 2.15);
  const offset = (tick % 3) * 0.8;

  ctx.fillStyle = '#1b1613';
  ctx.strokeStyle = 'rgba(255, 224, 180, 0.14)';
  ctx.lineWidth = 1;
  for (let y = -step; y < height + step; y += step) {
    const py = y + offset;
    for (const sideX of [(railW - holeW) * 0.5, width - railW + (railW - holeW) * 0.5]) {
      ctx.beginPath();
      ctx.roundRect(sideX, py, holeW, holeH, 4);
      ctx.fill();
      ctx.stroke();
    }
  }
}

function render(nowSec) {
  currentSec = nowSec;
  const local = (nowSec + WARMUP_SECONDS) % CYCLE_SECONDS;
  // Advance smoothly across the cycle so early frames show the landscape igniting, mid frames
  // tear halfway across with molten edges, and late frames consume most of the emulsion.
  const u = local / CYCLE_SECONDS;
  const burnLevel = 0.08 + Math.pow(u, 0.95) * 1.05;

  // Quantize projector shutter flicker to 24fps
  const tick = Math.floor(nowSec * FLICKER_FPS);
  const weaveX = Math.sin(tick * 12.9898) * 1.4;
  const weaveY = Math.cos(tick * 78.233) * 1.1;

  ctx.clearRect(0, 0, width, height);

  const railW = Math.max(36, Math.round(width * 0.045));
  const gateX = railW;
  const gateY = 0;
  const gateW = width - railW * 2;
  const gateH = height;

  // 1. Projected 35mm image inside the gate
  drawFilmBackdrop(gateX, gateY, gateW, gateH, weaveX, weaveY);

  // 2. Map precomputed burn field through the thermal LUT onto the compact 320x180 buffer
  const edgeWidth = 0.42;
  const invEdge = 1 / edgeWidth;
  const flickerBias = Math.sin(tick * 5.7) * 0.012;
  const totalPixels = BURN_W * BURN_H;
  for (let i = 0; i < totalPixels; i++) {
    const heat = (burnLevel + flickerBias - burnField[i]) * invEdge;
    const p = i * 4;
    if (heat <= 0) {
      burnPixels[p + 3] = 0;
    } else {
      const idx = (heat >= 1 ? 255 : (heat * 255) | 0) * 4;
      burnPixels[p] = LUT[idx];
      burnPixels[p + 1] = LUT[idx + 1];
      burnPixels[p + 2] = LUT[idx + 2];
      burnPixels[p + 3] = LUT[idx + 3];
    }
  }
  bctx.putImageData(burnImg, 0, 0);

  // Blit molten celluloid burn layer smoothly across the gate
  ctx.save();
  ctx.beginPath();
  ctx.rect(gateX, gateY, gateW, gateH);
  ctx.clip();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(burnCanvas, gateX + weaveX, gateY + weaveY, gateW, gateH);

  // Subtle vertical 35mm emulsion scratches
  ctx.strokeStyle = 'rgba(255, 232, 198, 0.16)';
  ctx.lineWidth = 1;
  for (let s = 0; s < 3; s++) {
    const sx = gateX + (((Math.sin(tick * 1.9 + s * 4.3) * 0.5 + 0.5) * 0.85 + 0.08) * gateW);
    ctx.beginPath();
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx + Math.sin(tick + s) * 2, height);
    ctx.stroke();
  }
  ctx.restore();

  // 3. 35mm film sprocket borders flanking the gate
  drawSprockets(railW, tick);

  // Update burn percentage telemetry readout
  const pct = Math.max(1, Math.min(99, Math.round((burnLevel - 0.1) * 105)));
  burnOut.textContent = `${pct}%`;
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

layout();
render(0);

new ResizeObserver(() => {
  layout();
  render(currentSec);
}).observe(hero);

const start = performance.now();
function frame(now) {
  render((now - start) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
