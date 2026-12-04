/**
 * Damped lateral harmonograph. Two pendulums drive x, two drive y:
 *   x(t) = A1*sin(f1*t + p1)*e^-d1*t + A2*sin(f2*t + p2)*e^-d2*t
 *   y(t) = A3*sin(f3*t + p3)*e^-d3*t + A4*sin(f4*t + p4)*e^-d4*t
 * Each set draws until its amplitudes have decayed, then new frequencies, phases and dampings
 * are seeded and the next linework begins over the slowly fading previous drawings. Fine ink
 * on paper, traced progressively; the canvas is never cleared, only faded toward the paper.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FREQ_SETS = [ // frequency ratios [f1, f2, f3, f4] cycled per set
  [3, 6, 3, 6],
  [6, 9, 6, 9],
  [3, 9, 3, 9],
  [9, 12, 9, 12],
];
const DURATION = 14; // seconds one set draws before the pendulums rest
const SAMPLE_HZ = 130; // polyline samples per second of simulation time
const DAMPING = 0.07; // mean exponential damping of the pendulums
const DETUNE = 0.02; // peak random detune applied to each frequency
const AMP = 0.4; // primary amplitude as a share of the half-min-dimension
const AMP2 = 0.235; // secondary amplitude
const FADE_TAU = 70; // seconds for ink to fade toward the paper
const PAPER_RGB = '237, 240, 242';
const INKS = ['rgba(30, 44, 58, 0.62)', 'rgba(82, 60, 34, 0.55)', 'rgba(44, 66, 56, 0.55)'];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const setReadout = document.querySelector('[data-set]');
const freqReadout = document.querySelector('[data-freq]');

const TURN = Math.PI * 2;
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const fr = [0, 0, 0, 0];
const ph = [0, 0, 0, 0];
const dp = [0, 0, 0, 0];
let cycle = 0;
let ink = INKS[0];
let tSim = 0;
let penX = 0;
let penY = 0;
let started = false;

let width = 2;
let height = 2;
let cx = 1;
let cy = 1;
let amp = 100;

function layout() {
  const w = Math.max(2, stage.clientWidth);
  const h = Math.max(2, stage.clientHeight);
  if (w === width && h === height) return;
  width = w;
  height = h;
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  cx = width / 2;
  cy = height / 2;
  amp = Math.min(width, height) / 2;
  ctx.fillStyle = '#edf0f2';
  ctx.fillRect(0, 0, width, height);
}

function beginCycle() {
  const rng = mulberry32(cycle * 7919 + 20260215);
  const set = FREQ_SETS[cycle % FREQ_SETS.length];
  for (let i = 0; i < 4; i++) {
    fr[i] = set[i] + (rng() * 2 - 1) * DETUNE;
    ph[i] = rng() * TURN;
    dp[i] = DAMPING * (0.85 + rng() * 0.35);
  }
  ink = INKS[cycle % INKS.length];
  tSim = 0;
  cycle++;
  setReadout.textContent = String(cycle).padStart(2, '0');
  freqReadout.textContent = set[0] + ' : ' + set[1];
}

function pointAt(t) {
  const e0 = Math.exp(-dp[0] * t);
  const e1 = Math.exp(-dp[1] * t);
  const e2 = Math.exp(-dp[2] * t);
  const e3 = Math.exp(-dp[3] * t);
  const x = amp * (AMP * Math.sin(fr[0] * t + ph[0]) * e0 + AMP2 * Math.sin(fr[1] * t + ph[1]) * e1);
  const y = amp * (AMP * Math.sin(fr[2] * t + ph[2]) * e2 + AMP2 * Math.sin(fr[3] * t + ph[3]) * e3);
  return [cx + x, cy + y];
}

function render(dt) {
  layout();
  ctx.fillStyle = 'rgba(' + PAPER_RGB + ', ' + (1 - Math.exp(-dt / FADE_TAU)).toFixed(5) + ')';
  ctx.fillRect(0, 0, width, height);

  const tNew = tSim + dt;
  const steps = Math.max(1, Math.ceil((tNew - tSim) * SAMPLE_HZ));
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  if (!started) {
    const [x, y] = pointAt(tSim);
    ctx.moveTo(x, y);
    penX = x;
    penY = y;
    started = true;
  } else {
    ctx.moveTo(penX, penY);
  }
  for (let i = 1; i <= steps; i++) {
    const t = tSim + ((tNew - tSim) * i) / steps;
    const [x, y] = pointAt(t);
    ctx.lineTo(x, y);
    penX = x;
    penY = y;
  }
  ctx.stroke();
  tSim = tNew;

  // Pen position marker.
  ctx.fillStyle = 'rgba(30, 44, 58, 0.85)';
  ctx.beginPath();
  ctx.arc(penX, penY, 2.5, 0, TURN);
  ctx.fill();

  if (tSim >= DURATION) {
    beginCycle();
    started = false;
  }
}

layout();
beginCycle();
// Ink eight seconds of the current set before the first frame so the plate already carries
// real linework when the page is captured.
{
  const PRE = 8;
  ctx.strokeStyle = INKS[cycle - 1];
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  const [x0, y0] = pointAt(0);
  ctx.moveTo(x0, y0);
  for (let t = 1 / SAMPLE_HZ; t <= PRE; t += 1 / SAMPLE_HZ) {
    const [x, y] = pointAt(t);
    ctx.lineTo(x, y);
  }
  ctx.stroke();
  const [px, py] = pointAt(PRE);
  penX = px;
  penY = py;
  tSim = PRE;
  started = true;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.12, (now - last) / 1000);
  last = now;
  render(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', layout);
