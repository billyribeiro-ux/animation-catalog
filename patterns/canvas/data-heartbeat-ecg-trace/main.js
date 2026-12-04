/**
 * ECG oscilloscope. A sweep head crosses the screen every SWEEP_SECONDS; the complex behind
 * it is a pure function of horizontal position — gaussian P, Q, R, S and T waves, every
 * seventh beat wide and ectopic — drawn in chunks whose alpha decays with age, while the
 * paper grid and the erased area ahead of the head never move.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SWEEP_SECONDS = 3.4; // seconds for the sweep to cross the screen
const BPM = 72;            // nominal heart rate
const PVC_EVERY = 7;       // every Nth beat is a wide ectopic beat
const CHUNKS = 30;         // trail chunks; alpha decays with age
const SAMPLES = 9;         // waveform samples per chunk
const AMP = 0.16;          // trace amplitude as a fraction of height at 1 mV
const GRID = 9;            // minor grid step in px at unit 1
const MAJOR_EVERY = 5;     // major grid line every N minor steps
const TRACE = '#4ef2a6';
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const hrReadout = document.querySelector('[data-hr]');

// One gaussian wave.
const wave = (u, c, w) => Math.exp(-(((u - c) / w) ** 2));

// Voltage of the trace at horizontal position s (px): a PQRST complex per beat, wide and
// ectopic on every PVC_EVERY-th beat, with a little baseline wander.
function signal(s, t, beatLen) {
  const b = Math.floor(s / beatLen);
  const u = s / beatLen - b;
  let v;
  if (((b % PVC_EVERY) + PVC_EVERY) % PVC_EVERY === PVC_EVERY - 1) {
    v = 1.35 * wave(u, 0.3, 0.04) - 0.55 * wave(u, 0.4, 0.06) - 0.3 * wave(u, 0.66, 0.09);
  } else {
    v =
      0.14 * wave(u, 0.16, 0.035) -
      0.12 * wave(u, 0.375, 0.014) +
      1.0 * wave(u, 0.42, 0.013) -
      0.24 * wave(u, 0.465, 0.016) +
      0.3 * wave(u, 0.72, 0.055);
  }
  v += 0.014 * Math.sin(s * 0.011 + t * 0.6) + 0.007 * Math.sin(s * 0.031 - t * 0.23);
  return v;
}

const dotSprite = document.createElement('canvas');
dotSprite.width = 96;
dotSprite.height = 96;
{
  const g = dotSprite.getContext('2d');
  const rg = g.createRadialGradient(48, 48, 0, 48, 48, 48);
  rg.addColorStop(0, 'rgba(200, 255, 228, 0.9)');
  rg.addColorStop(0.3, 'rgba(78, 242, 166, 0.35)');
  rg.addColorStop(1, 'rgba(78, 242, 166, 0)');
  g.fillStyle = rg;
  g.fillRect(0, 0, 96, 96);
}

let W = 1;
let H = 1;
let unit = 1;
let beatLen = 100;
const grid = document.createElement('canvas');
const gctx = grid.getContext('2d');

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.65, Math.min(1.4, Math.min(W / 1280, H / 720)));
  beatLen = (W * 60) / (SWEEP_SECONDS * BPM);
  grid.width = canvas.width;
  grid.height = canvas.height;
  gctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  gctx.fillStyle = '#04100a';
  gctx.fillRect(0, 0, W, H);
  const minor = GRID * unit;
  gctx.lineWidth = 1;
  for (let x = 0, i = 0; x <= W; x += minor, i++) {
    gctx.strokeStyle = i % MAJOR_EVERY === 0 ? 'rgba(78, 242, 166, 0.11)' : 'rgba(78, 242, 166, 0.05)';
    gctx.beginPath();
    gctx.moveTo(x, 0);
    gctx.lineTo(x, H);
    gctx.stroke();
  }
  for (let y = 0, i = 0; y <= H; y += minor, i++) {
    gctx.strokeStyle = i % MAJOR_EVERY === 0 ? 'rgba(78, 242, 166, 0.11)' : 'rgba(78, 242, 166, 0.05)';
    gctx.beginPath();
    gctx.moveTo(0, y);
    gctx.lineTo(W, y);
    gctx.stroke();
  }
}

function paint(t) {
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.drawImage(grid, 0, 0, W, H);
  const midY = H * 0.52;
  const amp = AMP * H;
  const sweepX = ((t % SWEEP_SECONDS) / SWEEP_SECONDS) * W;
  const chunkW = W / CHUNKS;

  // The trail: oldest chunks nearly gone, the newest at full brightness.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = TRACE;
  for (let i = CHUNKS - 1; i >= 0; i--) {
    const x1 = sweepX - i * chunkW;
    if (x1 <= 0) continue;
    const x0 = Math.max(0, x1 - chunkW);
    const age = i / CHUNKS;
    ctx.globalAlpha = 0.1 + 0.9 * (1 - age) ** 1.7;
    ctx.lineWidth = 2.4 * unit;
    ctx.beginPath();
    for (let k = 0; k <= SAMPLES; k++) {
      const x = x0 + ((x1 - x0) * k) / SAMPLES;
      const y = midY - signal(x, t, beatLen) * amp;
      if (k === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // The head: a bright dot with a baked glow.
  const headY = midY - signal(sweepX, t, beatLen) * amp;
  const size = 60 * unit;
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.9;
  ctx.drawImage(dotSprite, sweepX - size / 2, headY - size / 2, size, size);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#eafff4';
  ctx.beginPath();
  ctx.arc(sweepX, headY, 3 * unit, 0, TAU);
  ctx.fill();
}

let last = 0;
let hrAt = 0;
function frame(now) {
  const t = now / 1000;
  last = t;
  paint(t);
  if (t - hrAt > 1.1) {
    hrAt = t;
    hrReadout.textContent = String(70 + Math.round(2 + 2 * Math.sin(t * 0.13)));
  }
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
paint(0);
requestAnimationFrame(frame);
