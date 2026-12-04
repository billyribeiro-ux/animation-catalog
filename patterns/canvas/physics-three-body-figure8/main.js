/**
 * The figure-eight three-body choreography (Chenciner–Montgomery, 2000): three equal
 * masses chase each other forever along one closed curve under Newtonian gravity. The
 * state is integrated with RK4 in fixed substeps of simulation time. Each body leaves a
 * luminous trail — the trail layer fades a little per frame while the segments just
 * swept are drawn additively — and a faint "ghost score" of the full curve is traced
 * once at startup so the composition reads before the trails build.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IC_POS = [
  [0.97000436, -0.24308753],
  [-0.97000436, 0.24308753],
  [0, 0],
];
const IC_VEL = [
  [0.466203685, 0.43236573],
  [0.466203685, 0.43236573],
  [-0.93240737, -0.86473146],
];
const PERIOD = 6.325913;  // simulation-time units per full loop
const WALL_PERIOD = 7.4;  // wall-clock seconds per loop
const RATE = PERIOD / WALL_PERIOD;
const RK_H = 1 / 1024;    // RK4 step in simulation time units
const SAMPLE_EVERY = 10;  // RK4 steps between trail segments
const MAX_STEPS = 4000;   // RK4 steps integrated per frame, at most
const TRAIL_FADE = 0.05;  // how much of the trail layer dissolves per frame
const COLORS = ['#6fd6ff', '#ff8fa3', '#ffc46b'];
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readout = document.querySelector('[data-readout]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

function tint(hex, alpha) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

function makeGlow(diameter, stops) {
  const c = document.createElement('canvas');
  c.width = diameter;
  c.height = diameter;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(diameter / 2, diameter / 2, 0, diameter / 2, diameter / 2, diameter / 2);
  for (const [at, color] of stops) grad.addColorStop(at, color);
  g.fillStyle = grad;
  g.fillRect(0, 0, diameter, diameter);
  return c;
}

const sprites = COLORS.map((color) =>
  makeGlow(46, [
    [0, '#ffffff'],
    [0.12, color],
    [0.32, tint(color, 0.42)],
    [1, tint(color, 0)],
  ])
);

const pos = new Float64Array(6);
const vel = new Float64Array(6);
const a1 = new Float64Array(6);
const a2 = new Float64Array(6);
const a3 = new Float64Array(6);
const a4 = new Float64Array(6);
const p2 = new Float64Array(6);
const p3 = new Float64Array(6);
const p4 = new Float64Array(6);
const v2 = new Float64Array(6);
const v3 = new Float64Array(6);
const v4 = new Float64Array(6);

for (let i = 0; i < 3; i++) {
  pos[i * 2] = IC_POS[i][0];
  pos[i * 2 + 1] = IC_POS[i][1];
  vel[i * 2] = IC_VEL[i][0];
  vel[i * 2 + 1] = IC_VEL[i][1];
}

// Acceleration of three unit masses at the positions p, written into out.
function deriv(p, out) {
  out[0] = 0;
  out[1] = 0;
  out[2] = 0;
  out[3] = 0;
  out[4] = 0;
  out[5] = 0;
  for (let i = 0; i < 3; i++) {
    const ix = i * 2;
    const iy = ix + 1;
    for (let j = i + 1; j < 3; j++) {
      const jx = j * 2;
      const jy = jx + 1;
      const dx = p[jx] - p[ix];
      const dy = p[jy] - p[iy];
      const d2 = dx * dx + dy * dy + 1e-6;
      const inv = 1 / (d2 * Math.sqrt(d2));
      out[ix] += dx * inv;
      out[iy] += dy * inv;
      out[jx] -= dx * inv;
      out[jy] -= dy * inv;
    }
  }
}

function rk4Step(dt) {
  const h2 = dt * 0.5;
  const h6 = dt / 6;
  deriv(pos, a1);
  for (let i = 0; i < 6; i++) {
    p2[i] = pos[i] + vel[i] * h2;
    v2[i] = vel[i] + a1[i] * h2;
  }
  deriv(p2, a2);
  for (let i = 0; i < 6; i++) {
    p3[i] = pos[i] + v2[i] * h2;
    v3[i] = vel[i] + a2[i] * h2;
  }
  deriv(p3, a3);
  for (let i = 0; i < 6; i++) {
    p4[i] = pos[i] + v3[i] * dt;
    v4[i] = vel[i] + a3[i] * dt;
  }
  deriv(p4, a4);
  for (let i = 0; i < 6; i++) {
    pos[i] += h6 * (vel[i] + 2 * v2[i] + 2 * v3[i] + v4[i]);
    vel[i] += h6 * (a1[i] + 2 * a2[i] + 2 * a3[i] + a4[i]);
  }
}

let w = 1;
let h = 1;
let scale = 1;
let cx = 0;
let cy = 0;

function layout() {
  w = Math.max(1, hero.clientWidth);
  h = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  scale = Math.min(w * 0.4, h * 1.3);
  cx = w * 0.5;
  cy = h * 0.53;
  ctx.fillStyle = '#05060a';
  ctx.fillRect(0, 0, w, h);
}

const sx = (x) => cx + x * scale;
const sy = (y) => cy - y * scale;

// The ghost score: one full period traced at startup, drawn faintly every frame.
const GHOST_POINTS = 560;
const ghost = new Float64Array(GHOST_POINTS * 2 * 3);
function traceGhost() {
  const stepH = PERIOD / GHOST_POINTS;
  for (let i = 0; i < GHOST_POINTS; i++) {
    for (let b = 0; b < 3; b++) {
      ghost[(i * 3 + b) * 2] = pos[b * 2];
      ghost[(i * 3 + b) * 2 + 1] = pos[b * 2 + 1];
    }
    rk4Step(stepH);
  }
}

const prevSX = new Float64Array(3);
const prevSY = new Float64Array(3);
let stepCount = 0;
let simTime = 0;
let carry = 0;

function drawTrailSegments() {
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineWidth = 2;
  for (let b = 0; b < 3; b++) {
    const x = sx(pos[b * 2]);
    const y = sy(pos[b * 2 + 1]);
    ctx.strokeStyle = tint(COLORS[b], 0.5);
    ctx.beginPath();
    ctx.moveTo(prevSX[b], prevSY[b]);
    ctx.lineTo(x, y);
    ctx.stroke();
    prevSX[b] = x;
    prevSY[b] = y;
  }
  ctx.globalCompositeOperation = 'source-over';
}

function advance(dtWall) {
  carry += dtWall * RATE;
  let steps = Math.floor(carry / RK_H);
  if (steps > MAX_STEPS) steps = MAX_STEPS;
  carry -= steps * RK_H;
  for (; steps > 0; steps--) {
    rk4Step(RK_H);
    stepCount++;
    simTime += RK_H;
    if (stepCount % SAMPLE_EVERY === 0) drawTrailSegments();
  }
}

function render() {
  ctx.globalAlpha = 1;
  ctx.fillStyle = `rgba(5, 6, 10, ${TRAIL_FADE})`;
  ctx.fillRect(0, 0, w, h);

  // Ghost score of the whole curve, one hairline per body.
  ctx.lineWidth = 1;
  for (let b = 0; b < 3; b++) {
    ctx.strokeStyle = tint(COLORS[b], 0.09);
    ctx.beginPath();
    for (let i = 0; i < GHOST_POINTS; i++) {
      const gx = sx(ghost[(i * 3 + b) * 2]);
      const gy = sy(ghost[(i * 3 + b) * 2 + 1]);
      if (i === 0) ctx.moveTo(gx, gy);
      else ctx.lineTo(gx, gy);
    }
    ctx.closePath();
    ctx.stroke();
  }

  drawTrailSegments();

  ctx.globalCompositeOperation = 'lighter';
  for (let b = 0; b < 3; b++) {
    ctx.drawImage(sprites[b], sx(pos[b * 2]) - sprites[b].width / 2, sy(pos[b * 2 + 1]) - sprites[b].height / 2);
  }
  ctx.globalCompositeOperation = 'source-over';

  const loops = Math.floor(simTime / PERIOD);
  const phase = ((simTime % PERIOD) / PERIOD).toFixed(2);
  readout.textContent = `t = ${simTime.toFixed(1)} s · loop ${loops} · phase ${phase}`;
}

layout();
traceGhost();
for (let b = 0; b < 3; b++) {
  prevSX[b] = sx(pos[b * 2]);
  prevSY[b] = sy(pos[b * 2 + 1]);
}
advance(0.35);
render();

let last = performance.now();
function frame(now) {
  const dtWall = Math.min(0.1, Math.max(0, (now - last) / 1000));
  last = now;
  advance(dtWall);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

new ResizeObserver(layout).observe(hero);
