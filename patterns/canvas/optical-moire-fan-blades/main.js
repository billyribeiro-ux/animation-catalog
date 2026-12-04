/**
 * Moiré fan blades. Two fans of straight radial blades are each drawn as one batched polyline
 * path and counter-rotate; where the fans overlap, the interference of the two line lattices
 * forms the moiré. 'multiply' compositing keeps every overlap ink-dark on a paper ground, and
 * fan B breathes so the interference figure dilates as well as rotates.
 */

const TAU = Math.PI * 2;

// --- Tunables ---------------------------------------------------------------------------------
const BLADES = 210;         // blades per fan
const SPEED_A = -0.42;      // rad/s, fan A
const SPEED_B = 0.62;       // rad/s, fan B
const RADIUS = 0.46;        // both fan radii, share of the smaller viewport side
const BREATHE = 0.02;       // fan B radius pulse, share of its radius
const HUB_A = [0.4, 0.46];  // fan centres, viewport fractions
const HUB_B = [0.63, 0.58];
const ACCENT_EVERY = 14;    // one vermilion blade every N on fan B
const PAPER = '#f6f3ec';
const INK = 'rgba(24, 21, 16, 0.78)';
const ACCENT = '#c8401a';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const dthetaOut = document.querySelector('[data-dtheta]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let readoutTick = 0;

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function drawFan(cx, cy, rad, angle, accentFan) {
  ctx.lineWidth = 1;
  ctx.strokeStyle = INK;
  ctx.beginPath();
  for (let k = 0; k < BLADES; k++) {
    if (accentFan && k % ACCENT_EVERY === 0) continue;
    const a = angle + (k * TAU) / BLADES;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    ctx.moveTo(cx + ca * rad * 0.06, cy + sa * rad * 0.06);
    ctx.lineTo(cx + ca * rad, cy + sa * rad);
  }
  ctx.stroke();
  if (accentFan) {
    ctx.strokeStyle = ACCENT;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let k = 0; k < BLADES; k += ACCENT_EVERY) {
      const a = angle + (k * TAU) / BLADES;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      ctx.moveTo(cx + ca * rad * 0.06, cy + sa * rad * 0.06);
      ctx.lineTo(cx + ca * rad, cy + sa * rad);
    }
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(cx, cy, rad * 0.035, 0, TAU);
  ctx.fillStyle = INK;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy, rad * 0.06, 0, TAU);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.stroke();
}

function frame(nowMs) {
  const t = nowMs / 1000;
  const m = Math.min(W, H);
  const rB = RADIUS * m * (1 + BREATHE * Math.sin(t * 0.9));

  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'multiply';

  const angA = t * SPEED_A;
  const angB = t * SPEED_B;
  drawFan(W * HUB_A[0], H * HUB_A[1], RADIUS * m, angA, false);
  drawFan(W * HUB_B[0], H * HUB_B[1], rB, angB, true);

  ctx.globalCompositeOperation = 'source-over';

  if (++readoutTick % 4 === 0) {
    let rel = ((angB - angA) % TAU + TAU) % TAU;
    rel = (rel * 180) / Math.PI;
    dthetaOut.textContent = `${rel.toFixed(1).padStart(5, '0')}°`;
  }

  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
requestAnimationFrame(frame);
