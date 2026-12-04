/**
 * Iterated-function-system Barnsley fern materializing from drifting pollen.
 * Four classic Barnsley affine transforms pre-compute the frond coordinates; a traveling
 * cohesion wave pulls golden drifting pollen spores smoothly into swaying emerald pinnae.
 */

// --- Tunables ---------------------------------------------------------------------------------
const POINT_COUNT = 5400; // total IFS fern points
const CYCLE = 9.2; // seconds for a full materialize-and-disperse cycle
const WARMUP = 1.5; // seconds elapsed on load
const DRIFT_RADIUS = 0.42; // normalized scatter distance when points float as pollen
const SWAY_AMOUNT = 0.048; // horizontal wind sway amplitude near the fern tip
// ---------------------------------------------------------------------------------------------

const FX = new Float32Array(POINT_COUNT); // normalized fern x in roughly [-0.5, 0.5]
const FY = new Float32Array(POINT_COUNT); // normalized fern y in [0, 1] (0 = stem, 1 = tip)
const OX = new Float32Array(POINT_COUNT); // pollen drift offset x
const OY = new Float32Array(POINT_COUNT); // pollen drift offset y
const PH = new Float32Array(POINT_COUNT); // per-point drift phase
const TONE = new Uint8Array(POINT_COUNT); // 0..3 foliage shade bucket

let seed = 9187;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

// Classic Barnsley fern IFS iteration.
let x = 0;
let y = 0;
for (let i = 0; i < 20; i++) {
  const r = rand();
  let nx, ny;
  if (r < 0.01) {
    nx = 0;
    ny = 0.16 * y;
  } else if (r < 0.86) {
    nx = 0.85 * x + 0.04 * y;
    ny = -0.04 * x + 0.85 * y + 1.6;
  } else if (r < 0.93) {
    nx = 0.2 * x - 0.26 * y;
    ny = 0.23 * x + 0.22 * y + 1.6;
  } else {
    nx = -0.15 * x + 0.28 * y;
    ny = 0.26 * x + 0.24 * y + 0.44;
  }
  x = nx;
  y = ny;
}

for (let i = 0; i < POINT_COUNT; i++) {
  const r = rand();
  let nx, ny;
  let shade = 1;
  if (r < 0.01) {
    nx = 0;
    ny = 0.16 * y;
    shade = 0;
  } else if (r < 0.86) {
    nx = 0.85 * x + 0.04 * y;
    ny = -0.04 * x + 0.85 * y + 1.6;
    shade = y > 6.5 ? 2 : 1;
  } else if (r < 0.93) {
    nx = 0.2 * x - 0.26 * y;
    ny = 0.23 * x + 0.22 * y + 1.6;
    shade = 2;
  } else {
    nx = -0.15 * x + 0.28 * y;
    ny = 0.26 * x + 0.24 * y + 0.44;
    shade = 3;
  }
  x = nx;
  y = ny;

  FX[i] = x / 5.4;
  FY[i] = y / 10.0;
  const ang = rand() * Math.PI * 2;
  const dist = (0.35 + rand() * 0.65) * DRIFT_RADIUS;
  OX[i] = Math.cos(ang) * dist;
  OY[i] = Math.sin(ang) * dist * 0.72;
  PH[i] = rand() * Math.PI * 2;
  TONE[i] = shade;
}

const LEAF_COLORS = ['#2e6f4f', '#3ea665', '#7fd470', '#c9f282'];
const POLLEN_COLOR = '#f2d06b';

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const bloomEl = document.querySelector('[data-bloom]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let baseX = 0;
let baseY = 0;
let fernH = 1;
let fernW = 1;
let backdrop = null;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const side = width >= 900;
  fernH = side ? height * 0.84 : height * 0.56;
  fernW = fernH * 0.68;
  baseX = side ? width * 0.69 : width * 0.52;
  baseY = side ? height * 0.92 : height * 0.94;

  backdrop = ctx.createRadialGradient(baseX, baseY - fernH * 0.48, 12, baseX, baseY - fernH * 0.48, fernH * 0.75);
  backdrop.addColorStop(0, 'rgba(56, 152, 92, 0.22)');
  backdrop.addColorStop(0.55, 'rgba(20, 62, 42, 0.08)');
  backdrop.addColorStop(1, 'rgba(6, 16, 12, 0)');
}

function smoothstep(a, b, v) {
  const k = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return k * k * (3 - 2 * k);
}

function render(now) {
  const t = now + WARMUP;
  const p = (t % CYCLE) / CYCLE;

  // Materialization wave climbs from stem (0) to apex (1.35), lingers, then releases back to mist.
  let front;
  if (p < 0.68) {
    front = -0.05 + (p / 0.68) * 1.38;
  } else if (p < 0.82) {
    front = 1.33;
  } else {
    front = 1.33 - ((p - 0.82) / 0.18) * 1.45;
  }

  ctx.globalAlpha = 1;
  ctx.fillStyle = '#06100c';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = backdrop;
  ctx.fillRect(0, 0, width, height);

  // Subtle botanical elevation scale ticks on the right edge.
  ctx.strokeStyle = 'rgba(169, 233, 123, 0.12)';
  ctx.lineWidth = 1;
  const railX = Math.min(width - 32, baseX + fernW * 0.56);
  ctx.beginPath();
  ctx.moveTo(railX, baseY);
  ctx.lineTo(railX, baseY - fernH);
  for (let k = 0; k <= 4; k++) {
    const ty = baseY - (fernH * k) / 4;
    ctx.moveTo(railX - 6, ty);
    ctx.lineTo(railX + 2, ty);
  }
  ctx.stroke();

  const sway = Math.sin(t * 1.35) * SWAY_AMOUNT;
  const dot = Math.max(1.6, fernH * 0.0033);
  let lockedCount = 0;

  // Draw settled foliage shades first (4 buckets), then golden transitioning/drifting pollen.
  for (let b = 0; b < 4; b++) {
    ctx.fillStyle = LEAF_COLORS[b];
    ctx.globalAlpha = b === 3 ? 0.92 : 0.82;
    for (let i = 0; i < POINT_COUNT; i++) {
      if (TONE[i] !== b) continue;
      const fy = FY[i];
      const settle = smoothstep(fy - 0.24, fy + 0.06, front);
      if (settle < 0.45) continue;
      lockedCount++;

      const loose = 1 - settle;
      const ph = PH[i];
      const windX = sway * fy * fy;
      const swirlX = Math.cos(t * 1.7 + ph) * 0.045 * loose;
      const swirlY = Math.sin(t * 1.4 + ph) * 0.035 * loose;
      const nx = FX[i] + windX + (OX[i] + swirlX) * loose;
      const ny = fy + (OY[i] + swirlY) * loose;

      const sx = baseX + nx * fernW;
      const sy = baseY - ny * fernH;
      const sz = dot * (0.85 + fy * 0.35);
      ctx.fillRect(sx, sy, sz, sz);
    }
  }

  // Drifting golden pollen spores and active condensing frontier.
  ctx.fillStyle = POLLEN_COLOR;
  for (let i = 0; i < POINT_COUNT; i++) {
    const fy = FY[i];
    const settle = smoothstep(fy - 0.24, fy + 0.06, front);
    if (settle >= 0.78) continue;

    const loose = 1 - settle;
    const ph = PH[i];
    const windX = sway * fy * fy;
    const driftX = Math.cos(t * 1.3 + ph) * 0.075 + Math.sin(t * 0.7 + ph * 1.7) * 0.04;
    const driftY = Math.sin(t * 1.1 + ph) * 0.055;
    const nx = FX[i] + windX + (OX[i] + driftX) * loose;
    const ny = fy + (OY[i] + driftY) * loose;

    const sx = baseX + nx * fernW;
    const sy = baseY - ny * fernH;
    const active = settle > 0.12 && settle < 0.72;
    ctx.globalAlpha = active ? 0.92 : 0.38 + 0.25 * Math.sin(t * 2.5 + ph);
    const sz = active ? dot * 1.55 : dot * 1.15;
    ctx.fillRect(sx, sy, sz, sz);
  }
  ctx.globalAlpha = 1;

  const pct = Math.round((lockedCount / POINT_COUNT) * 100);
  bloomEl.textContent = `${String(pct).padStart(2, '0')}%`;
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
