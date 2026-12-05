/**
 * Pursuit curves: four mice chase.
 *
 * Four runners start at the corners of a square; each always runs straight at the current
 * position of its neighbour. Motion is integrated in fixed wall-clock substeps and each
 * runner's path is recorded into a preallocated buffer, so the classic shrinking pursuit
 * spirals carve themselves onto graph paper. On meeting at the centre the drawing holds,
 * fades, and a fresh square starts at a quarter-turn offset.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPEED = 115;         // px/s at design height 720
const HALF = 0.3;          // square half-size as a fraction of the smaller viewport edge
const SUBSTEP = 1 / 120;   // integration step in seconds
const TRAIL_CAP = 1400;    // recorded points per mouse (about 11 s of chase)
const HOLD = 2.4;          // seconds the converged drawing holds
const FADE = 1.0;          // seconds the fade-out takes
const MEET = 2.5;          // px between neighbours at which the chase is won
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const PAPER = '#f7f9fc';
const GRID = '#e3eaf3';
const GRID_MAJOR = '#d2dde9';
const COLORS = ['#b3392e', '#2c5fa8', '#3a7a48', '#7a4a9c'];
const LABELS = ['A', 'B', 'C', 'D'];

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let unit = 1;
let speed = 95;

const pos = new Float64Array(8);
const trails = new Float32Array(4 * TRAIL_CAP * 2);
const counts = new Int32Array(4);
const headings = new Float64Array(4);

let phase = 'run'; // 'run' | 'hold' | 'fade'
let phaseT = 0;
let cycle = 0;
let travelled = 0;
let chaseT = 0;
let lastNow = 0;

function layout() {
  W = Math.max(2, hero.clientWidth);
  H = Math.max(2, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.7, Math.min(1.3, Math.min(W / 1280, H / 720)));
  speed = SPEED * unit;
}

function reset() {
  const half = Math.min(W, H) * HALF * unit;
  const rot = (cycle % 2) * (Math.PI / 4); // alternate square and diamond starts
  const cos = Math.cos(rot);
  const sin = Math.sin(rot);
  const base = [
    [-half, -half],
    [half, -half],
    [half, half],
    [-half, half],
  ];
  const cx = W * 0.58;
  const cy = H * 0.55;
  for (let i = 0; i < 4; i++) {
    const x = base[i][0];
    const y = base[i][1];
    pos[i * 2] = cx + x * cos - y * sin;
    pos[i * 2 + 1] = cy + x * sin + y * cos;
    counts[i] = 0;
    headings[i] = rot + (i * TAU) / 4;
  }
  phase = 'run';
  phaseT = 0;
  travelled = 0;
  chaseT = 0;
}

function step(dt) {
  phaseT += dt;
  if (phase === 'hold') {
    if (phaseT >= HOLD) {
      phase = 'fade';
      phaseT = 0;
    }
    return;
  }
  if (phase === 'fade') {
    if (phaseT >= FADE) {
      cycle++;
      reset();
    }
    return;
  }

  chaseT += dt;
  const steps = Math.max(1, Math.min(8, Math.round(dt / SUBSTEP)));
  const h = dt / steps;
  for (let s = 0; s < steps; s++) {
    // Stop as soon as any pair meets.
    let met = false;
    for (let i = 0; i < 4; i++) {
      const nx = pos[((i + 1) % 4) * 2];
      const ny = pos[((i + 1) % 4) * 2 + 1];
      const dx = nx - pos[i * 2];
      const dy = ny - pos[i * 2 + 1];
      if (Math.hypot(dx, dy) < MEET) met = true;
    }
    if (met || chaseT > 14) {
      phase = 'hold';
      phaseT = 0;
      return;
    }
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      const dx = pos[j * 2] - pos[i * 2];
      const dy = pos[j * 2 + 1] - pos[i * 2 + 1];
      const d = Math.hypot(dx, dy);
      const ux = dx / d;
      const uy = dy / d;
      headings[i] = Math.atan2(uy, ux);
      const move = speed * h;
      pos[i * 2] += ux * move;
      pos[i * 2 + 1] += uy * move;
      travelled += move;
      const k = counts[i];
      if (k < TRAIL_CAP) {
        const o = (i * TRAIL_CAP + k) * 2;
        trails[o] = pos[i * 2];
        trails[o + 1] = pos[i * 2 + 1];
        counts[i] = k + 1;
      }
    }
  }
}

function drawTrail(i, alpha) {
  const n = counts[i];
  if (n < 2) return;
  ctx.strokeStyle = COLORS[i];
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let k = 0; k < n; k++) {
    const o = (i * TRAIL_CAP + k) * 2;
    if (k === 0) ctx.moveTo(trails[o], trails[o + 1]);
    else ctx.lineTo(trails[o], trails[o + 1]);
  }
  ctx.globalAlpha = alpha * 0.16;
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.globalAlpha = alpha * 0.9;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function render() {
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);

  // Graph paper.
  const minor = 44;
  ctx.lineWidth = 1;
  for (let pass = 0; pass < 2; pass++) {
    ctx.strokeStyle = pass === 0 ? GRID : GRID_MAJOR;
    const g = pass === 0 ? minor : minor * 4;
    ctx.beginPath();
    for (let x = 0; x <= W; x += g) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
    }
    for (let y = 0; y <= H; y += g) {
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
    }
    ctx.stroke();
  }

  const alpha = phase === 'fade' ? Math.max(0, 1 - phaseT / FADE) : 1;

  // Pursuit spirals.
  for (let i = 0; i < 4; i++) drawTrail(i, alpha * 0.9);

  // Mice: a heading triangle and a label each.
  const size = 13 * unit;
  for (let i = 0; i < 4; i++) {
    const x = pos[i * 2];
    const y = pos[i * 2 + 1];
    const a = headings[i];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = COLORS[i];
    ctx.beginPath();
    ctx.moveTo(size, 0);
    ctx.lineTo(-size * 0.7, size * 0.62);
    ctx.lineTo(-size * 0.4, 0);
    ctx.lineTo(-size * 0.7, -size * 0.62);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  // Labels.
  ctx.font = '600 11px ' + MONO;
  ctx.globalAlpha = alpha;
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = COLORS[i];
    ctx.fillText(LABELS[i], pos[i * 2] + 12 * unit, pos[i * 2 + 1] - 12 * unit);
  }
  ctx.globalAlpha = 1;

  // Meeting point.
  if (phase !== 'run') {
    const cxm = (pos[0] + pos[2] + pos[4] + pos[6]) / 4;
    const cym = (pos[1] + pos[3] + pos[5] + pos[7]) / 4;
    const pulse = 0.6 + 0.4 * Math.sin(phaseT * 5);
    ctx.globalAlpha = alpha * pulse;
    ctx.strokeStyle = '#b3392e';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cxm, cym, 7 * unit, 0, TAU);
    ctx.moveTo(cxm - 13 * unit, cym);
    ctx.lineTo(cxm + 13 * unit, cym);
    ctx.moveTo(cxm, cym - 13 * unit);
    ctx.lineTo(cxm, cym + 13 * unit);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Readout.
  ctx.font = '500 11px ' + MONO;
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(75, 82, 101, 0.75)';
  const status = phase === 'run' ? 'chasing' : 'met';
  ctx.fillText(
    status + ' \u00B7 ' + chaseT.toFixed(2) + ' s \u00B7 ' + Math.round(travelled / unit) + ' px each',
    W - 40,
    46
  );
  ctx.textAlign = 'left';
}

layout();
reset();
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
