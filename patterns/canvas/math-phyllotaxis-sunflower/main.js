/**
 * Golden-angle phyllotaxis sunflower.
 *
 * Places florets at r = SPREAD * sqrt(n) and theta = n * GOLDEN_ANGLE, blooming outward
 * continuously as a pure function of wall-clock time with size and warm botanical hue gradients.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MAX_SEEDS = 780; // total florets in the mature head
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5)); // ~137.507764 degrees in radians
const CYCLE_SECONDS = 6.5; // seconds for a full bloom cycle
const WARMUP = 1.8; // seconds into the bloom on first paint
const ROTATION_SPEED = 0.14; // radians per second of gentle head rotation
const BASE_RADIUS = 2.6; // minimum floret radius at the center
const TIP_RADIUS = 8.4; // maximum floret radius at the outer rim
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const countEl = document.querySelector('[data-count]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let cx = 0;
let cy = 0;
let spread = 10;

// Precompute hue/lightness lookup strings to avoid per-frame allocations
const COLORS = new Array(MAX_SEEDS);
for (let i = 0; i < MAX_SEEDS; i++) {
  const t = i / (MAX_SEEDS - 1);
  // Deep espresso/umber center -> amber gold -> warm terracotta -> sage-olive outer bracts
  const hue = 24 + t * 28 + Math.sin(t * Math.PI) * 14;
  const sat = 68 - t * 18;
  const light = 22 + t * 38;
  COLORS[i] = `hsl(${hue.toFixed(1)}, ${sat.toFixed(1)}%, ${light.toFixed(1)}%)`;
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  cx = width >= 900 ? width * 0.67 : width * 0.5;
  cy = height * 0.5;
  const maxR = Math.min(width * (width >= 900 ? 0.3 : 0.42), height * 0.43);
  spread = maxR / Math.sqrt(MAX_SEEDS);
}

function render(now) {
  const t = (now + WARMUP) % CYCLE_SECONDS;
  // Smooth bloom from 18% to 100%, hold briefly, then gently recede
  const phase = t / CYCLE_SECONDS;
  let bloom;
  if (phase < 0.78) {
    const p = phase / 0.78;
    bloom = 0.18 + 0.82 * (1 - Math.pow(1 - p, 2.2));
  } else if (phase < 0.9) {
    bloom = 1;
  } else {
    const p = (phase - 0.9) / 0.1;
    bloom = 1 - 0.82 * (p * p * (3 - 2 * p));
  }

  const active = Math.floor(bloom * MAX_SEEDS);
  countEl.textContent = String(active).padStart(3, '0');

  ctx.fillStyle = '#f5efe4';
  ctx.fillRect(0, 0, width, height);

  // Subtle botanical guide rings
  ctx.save();
  ctx.strokeStyle = 'rgba(28, 25, 20, 0.06)';
  ctx.lineWidth = 1;
  for (let ring = 1; ring <= 4; ring++) {
    ctx.beginPath();
    ctx.arc(cx, cy, spread * Math.sqrt(MAX_SEEDS) * (ring / 4), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  const spin = now * ROTATION_SPEED;
  const maxR = spread * Math.sqrt(MAX_SEEDS);

  // Draw florets from outer to inner so inner seeds overlap cleanly
  for (let i = active - 1; i >= 0; i--) {
    const norm = i / MAX_SEEDS;
    const age = Math.min(1, (bloom * MAX_SEEDS - i) / 28);
    const scale = age * age * (3 - 2 * age);
    const r = spread * Math.sqrt(i + 0.5) * (0.94 + 0.06 * scale);
    const angle = i * GOLDEN_ANGLE + spin;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;

    const pulse = 1 + 0.08 * Math.sin(now * 2.4 - norm * 8);
    const radius = (BASE_RADIUS + (TIP_RADIUS - BASE_RADIUS) * Math.pow(norm, 0.72)) * scale * pulse;

    ctx.fillStyle = COLORS[i];
    ctx.beginPath();
    ctx.ellipse(x, y, radius * 1.18, radius * 0.86, angle, 0, Math.PI * 2);
    ctx.fill();
  }

  // Delicate center eye ring
  ctx.beginPath();
  ctx.arc(cx, cy, Math.max(2, maxR * 0.014), 0, Math.PI * 2);
  ctx.fillStyle = '#2d1c10';
  ctx.fill();
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
