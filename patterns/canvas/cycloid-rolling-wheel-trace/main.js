/**
 * Cycloid rolling wheel trace.
 *
 * A wheel rolls along a baseline carrying a point at radius a on (or beyond) its rim. The
 * slip ratio sigma — how far the hub advances per radian of spin — and the spin rate both
 * breathe on slow sine cycles, and the rim point radius a swings through the rim, so the
 * traced stroke runs from curtate waves through true cusps to prolate loops. Motion is
 * integrated in fixed wall-clock substeps; the trace lives in a preallocated ring buffer.
 */

// --- Tunables ---------------------------------------------------------------------------------
const R_BASE = 80;        // wheel radius in px at design height 720
const OMEGA = 1.9;        // rad/s base spin
const SPEED_SWING = 0.45; // spin-rate breathing amplitude
const SPEED_RATE = 0.21;  // rad/s of the spin-rate cycle
const SLIP_SWING = 0.35;  // slip sigma swings 1 +/- this
const SLIP_RATE = 0.33;   // rad/s of the slip cycle
const A_SWING = 0.45;     // rim-point radius a/R swings 1 +/- this
const A_RATE = 0.11;      // rad/s of the rim-radius cycle
const TRAIL_MAX = 1600;   // points kept in the trace
const SUBSTEP = 1 / 120;  // integration step in seconds
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const PAPER = '#f5f2ea';
const INK = '#23201a';
const VERMILION = '#cf4518';

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// Pen halo sprite for the rim point.
const halo = document.createElement('canvas');
halo.width = 48;
halo.height = 48;
{
  const hctx = halo.getContext('2d');
  const g = hctx.createRadialGradient(24, 24, 2, 24, 24, 24);
  g.addColorStop(0, 'rgba(207, 69, 24, 0.45)');
  g.addColorStop(1, 'rgba(207, 69, 24, 0)');
  hctx.fillStyle = g;
  hctx.fillRect(0, 0, 48, 48);
}

let W = 1;
let H = 1;
let unit = 1;
let R = 62;
let groundY = 0;

// State.
let T = 0;               // simulation seconds
let theta = 0;           // wheel spin
let cxp = -200;          // hub x
let started = false;
let omega = 1;           // last step's omega (for the readout)
let sigma = 1;           // last step's slip
let aVal = 1;            // last step's a/R
const trail = new Float32Array(TRAIL_MAX * 2);
let head = 0;
let len = 0;
let lastNow = 0;

function layout() {
  W = Math.max(2, hero.clientWidth);
  H = Math.max(2, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.7, Math.min(1.3, Math.min(W / 1280, H / 720)));
  R = R_BASE * unit;
  groundY = H * 0.7;
  if (!started) {
    cxp = 2 * R; // roll in from just inside the left edge, already on screen
    started = true;
  }
}

function pushTrail(x, y) {
  trail[head * 2] = x;
  trail[head * 2 + 1] = y;
  head = (head + 1) % TRAIL_MAX;
  if (len < TRAIL_MAX) len++;
}

function step(dt) {
  const steps = Math.max(1, Math.min(8, Math.round(dt / SUBSTEP)));
  const h = dt / steps;
  for (let i = 0; i < steps; i++) {
    omega = OMEGA * (1 + SPEED_SWING * Math.sin(SPEED_RATE * T));
    sigma = 1 + SLIP_SWING * Math.sin(SLIP_RATE * T);
    aVal = 1 + A_SWING * Math.sin(A_RATE * T + 1.3);
    const dth = omega * h;
    theta += dth;
    cxp += sigma * R * dth;
    T += h;
  }
  const a = aVal * R;
  const hubY = groundY - R;
  const bx = cxp - a * Math.sin(theta);
  const by = hubY + a * Math.cos(theta);
  if (cxp > W + 3 * R) {
    cxp = -3 * R;
    head = 0;
    len = 0;
  }
  pushTrail(bx, by);
}

function render() {
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);

  // Baseline and survey ticks.
  ctx.strokeStyle = 'rgba(35, 32, 26, 0.65)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, groundY);
  ctx.lineTo(W, groundY);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(35, 32, 26, 0.3)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  const tick = 60 * unit;
  for (let x = 0; x < W; x += tick) {
    ctx.moveTo(x, groundY);
    ctx.lineTo(x, groundY + 6);
  }
  ctx.stroke();
  ctx.font = '500 9px ' + MONO;
  ctx.fillStyle = 'rgba(35, 32, 26, 0.4)';
  const label = 240 * unit;
  for (let x = 0; x < W; x += label) {
    ctx.fillText(String(Math.round(x / unit / 10)), x + 4, groundY + 18);
  }

  // The trace, halo pass then crisp pass.
  if (len > 2) {
    const drawPass = (style, width, alpha) => {
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = style;
      ctx.lineWidth = width;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      for (let i = 0; i < len; i++) {
        const idx = (head - len + i + TRAIL_MAX * 2) % TRAIL_MAX;
        const x = trail[idx * 2];
        const y = trail[idx * 2 + 1];
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
    };
    drawPass(VERMILION, 9, 0.16);
    drawPass(VERMILION, 3.2, 0.92);
  }

  // The wheel.
  const hubY = groundY - R;
  const a = aVal * R;
  const bx = cxp - a * Math.sin(theta);
  const by = hubY + a * Math.cos(theta);

  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cxp, hubY, R, 0, TAU);
  ctx.stroke();
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const ang = theta + (i * TAU) / 6;
    ctx.moveTo(cxp, hubY);
    ctx.lineTo(cxp + Math.cos(ang) * R * 0.92, hubY + Math.sin(ang) * R * 0.92);
  }
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(cxp, hubY, 3.5, 0, TAU);
  ctx.fill();

  // Arm to the rim point and its dashed drop to the baseline.
  ctx.strokeStyle = 'rgba(207, 69, 24, 0.4)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cxp, hubY);
  ctx.lineTo(bx, by);
  ctx.stroke();
  ctx.setLineDash([3, 5]);
  ctx.strokeStyle = 'rgba(207, 69, 24, 0.3)';
  ctx.beginPath();
  ctx.moveTo(bx, by);
  ctx.lineTo(bx, groundY);
  ctx.stroke();
  ctx.setLineDash([]);

  // Rim point marker.
  ctx.drawImage(halo, bx - 24, by - 24);
  ctx.fillStyle = VERMILION;
  ctx.beginPath();
  ctx.arc(bx, by, 4, 0, TAU);
  ctx.fill();

  // Readout.
  ctx.font = '500 11px ' + MONO;
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(87, 82, 74, 0.75)';
  ctx.fillText(
    '\u03C3 ' + sigma.toFixed(2) + ' \u00B7 a/R ' + aVal.toFixed(2) + ' \u00B7 \u03C9 ' + omega.toFixed(2) + ' rad/s',
    W - 40,
    46
  );
  ctx.textAlign = 'left';
}

layout();
lastNow = performance.now();
step(0.016);
render();

function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
  lastNow = now;
  step(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

new ResizeObserver(layout).observe(hero);
