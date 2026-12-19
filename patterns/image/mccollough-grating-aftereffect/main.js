/**
 * The McCollough effect, staged as a looping bench demonstration. During induction a red
 * vertical grating and a green horizontal grating alternate under a fixation cross; the test
 * plate that follows is printed in black and white only, carrying a faint colour ghost locked
 * to the edge angle of each half. Every frame is a pure function of a wall clock, so the loop
 * seeks and warm-starts cleanly.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PLATE_SPLIT = 0.56; // share of the viewport the plate covers, from the left edge
const STRIPE = 22; // grating stripe width, px at 720p scale
const DRIFT = 34; // px/s the induction gratings drift
const A_HOLD = 1.4; // the red vertical plate holds alone until here
const B_HOLD = 2.8; // the green horizontal plate holds alone until here
const FADE = 0.4; // seconds of crossfade between plates
const GHOST_BLOOM = 0.3; // seconds the ghost tint takes on the test plate
const REST_END = 8.55; // the test plate holds until the wrap fade begins
const LOOP = 9.0; // seconds for one full pass
const RED = '#d63c46';
const GREEN = '#2fae5c';
const PALE = '#dfe3e6';
const BG = '#0b0c10';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-plate]');
const ctx = canvas.getContext('2d');
const dot = document.querySelector('[data-dot]');
const phaseLabel = document.querySelector('[data-phase]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 2;
let H = 2;
let plateW = 100;
let stripe = 22;
let unit = 1;

function layout() {
  W = Math.max(320, hero.clientWidth);
  H = Math.max(240, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.55, Math.min(1.3, Math.min(W / 1280, H / 720)));
  plateW = Math.max(140, Math.round(W * PLATE_SPLIT));
  stripe = Math.max(8, Math.round(STRIPE * unit));
}

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (v) => {
  const c = clamp01(v);
  return c * c * (3 - 2 * c);
};

// Weights of the three plates over the loop, faded in at the start and out at the wrap.
function weights(t) {
  const toB = smooth((t - A_HOLD) / FADE);
  const toT = smooth((t - B_HOLD) / FADE);
  const visible = smooth(t / 0.2) * (1 - smooth((t - REST_END) / (LOOP - REST_END)));
  return { a: (1 - toB) * visible, b: toB * (1 - toT) * visible, test: toT * visible };
}

// Alternating bars of `color` on the dark ground, inside [x0, x1), shifted by `offset`.
function bars(vertical, color, offset, x0, x1) {
  const period = stripe * 2;
  const shift = ((offset % period) + period) % period;
  ctx.fillStyle = color;
  if (vertical) {
    for (let x = x0 - period + shift; x < x1; x += period) ctx.fillRect(x, 0, stripe, H);
  } else {
    for (let y = shift - period; y < H; y += period) ctx.fillRect(x0, y, x1 - x0, stripe);
  }
}

function draw(t) {
  const { a, b, test } = weights(t);
  const ghost = test * smooth((t - (B_HOLD + FADE)) / GHOST_BLOOM);
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  if (a > 0.003) {
    ctx.globalAlpha = a;
    bars(true, RED, -t * DRIFT, 0, plateW);
  }
  if (b > 0.003) {
    ctx.globalAlpha = b;
    bars(false, GREEN, -t * DRIFT * 0.75, 0, plateW);
  }
  if (test > 0.003) {
    ctx.globalAlpha = test;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, plateW / 2, H);
    ctx.clip();
    bars(true, PALE, 0, 0, plateW / 2 + stripe);
    ctx.restore();
    ctx.save();
    ctx.beginPath();
    ctx.rect(plateW / 2, 0, plateW - plateW / 2, H);
    ctx.clip();
    bars(false, PALE, 0, plateW / 2 - stripe, plateW);
    ctx.restore();
    if (ghost > 0.003) {
      // The ghosts colour the pale bars only, the way the real afterimage does.
      ctx.globalCompositeOperation = 'multiply';
      ctx.globalAlpha = ghost;
      ctx.fillStyle = 'rgb(228, 126, 134)';
      ctx.fillRect(0, 0, plateW / 2, H);
      ctx.fillStyle = 'rgb(128, 210, 152)';
      ctx.fillRect(plateW / 2, 0, plateW - plateW / 2, H);
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.globalAlpha = test;
    ctx.fillStyle = BG;
    ctx.fillRect(plateW / 2 - 1.5, 0, 3, H);
  }
  // Fixation cross at the centre of the plate.
  ctx.globalAlpha = 1;
  const cx = plateW / 2;
  const cy = H / 2;
  const arm = 11 * unit;
  ctx.fillStyle = 'rgba(8, 9, 12, 0.62)';
  ctx.beginPath();
  ctx.arc(cx, cy, 22 * unit, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#f4f2ec';
  ctx.lineWidth = Math.max(2, 3 * unit);
  ctx.beginPath();
  ctx.moveTo(cx - arm, cy);
  ctx.lineTo(cx + arm, cy);
  ctx.moveTo(cx, cy - arm);
  ctx.lineTo(cx, cy + arm);
  ctx.stroke();
}

const PHASES = [
  { until: A_HOLD + FADE / 2, text: 'Induction 1 · vertical — red', color: RED },
  { until: B_HOLD + FADE / 2, text: 'Induction 2 · horizontal — green', color: GREEN },
  { until: LOOP, text: 'Test · neutral plate — ghosts', color: '#e6e1d6' },
];
let phaseIndex = -1;
function updateChip(t) {
  let index = PHASES.length - 1;
  for (let i = 0; i < PHASES.length; i++) {
    if (t < PHASES[i].until) {
      index = i;
      break;
    }
  }
  if (index !== phaseIndex) {
    phaseIndex = index;
    phaseLabel.textContent = PHASES[index].text;
    dot.style.background = PHASES[index].color;
  }
}

const T0 = performance.now();
function frame(now) {
  const t = ((now - T0) / 1000) % LOOP;
  draw(t);
  updateChip(t);
  requestAnimationFrame(frame);
}
new ResizeObserver(layout).observe(hero);
layout();
requestAnimationFrame(frame);
