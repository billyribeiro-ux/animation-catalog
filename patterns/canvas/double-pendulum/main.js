/**
 * Double pendulum. The equations of motion are integrated with RK4 on a fixed step, so the
 * result does not depend on the frame rate. The second bob leaves a trail in a ring buffer
 * that is redrawn each frame in slices of fading opacity. After RESET_SECONDS the arms are
 * lifted into the next starting pose and the trace begins again.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STARTS = [
  // [angle of the first arm, angle of the second], radians from straight down, released at rest
  [2.09, 2.62],
  [1.57, 3.05],
  [2.36, 0.8],
];
const GRAVITY = 9.81; // in units of arm length per second squared
const STEP = 1 / 240; // seconds of simulation per solve
const TRACE = 1440; // trail samples kept, one per solve: six seconds of travel
const SLICES = 12; // the trail is stroked in this many slices of fading opacity
const WARMUP = 4.5; // seconds simulated before the first frame
const RESET_SECONDS = 40; // seconds in one pose before the next starting angle
const ARM = 0.22; // length of each arm, as a share of the hero height
const PALETTE = { bg: '#101014', arm: '#f4f1ea', accent: '#ff6a3d', guide: 'rgba(244, 241, 234, 0.12)', mount: '#2b2b33' };
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const outs = ['theta1', 'theta2', 'flips', 'energy'].map((name) => document.querySelector(`[data-${name}]`));
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// State lives in plain numbers; the RK4 slopes share one preallocated array.
let th1 = 0;
let w1 = 0;
let th2 = 0;
let w2 = 0;
let travel = 0;
let restEnergy = 1;
let pose = 0;
const slopes = new Float64Array(16);
const trailX = new Float32Array(TRACE);
const trailY = new Float32Array(TRACE);
let head = 0;
let trailCount = 0;

function lift(index) {
  [th1, th2] = STARTS[index];
  w1 = 0;
  w2 = 0;
  travel = 0;
  head = 0;
  trailCount = 0;
  restEnergy = -GRAVITY * (2 * Math.cos(th1) + Math.cos(th2));
}

// Rates of change for a state, written into `slopes` at `at`. Equal masses, unit arms.
function rates(a, b, c, d, at) {
  const gap = a - c;
  const share = 3 - Math.cos(2 * gap);
  slopes[at] = b;
  slopes[at + 1] = (-GRAVITY * (3 * Math.sin(a) + Math.sin(a - 2 * c)) - 2 * Math.sin(gap) * (d * d + b * b * Math.cos(gap))) / share;
  slopes[at + 2] = d;
  slopes[at + 3] = (2 * Math.sin(gap) * (2 * b * b + 2 * GRAVITY * Math.cos(a) + d * d * Math.cos(gap))) / share;
}

function step(h) {
  rates(th1, w1, th2, w2, 0);
  rates(th1 + (h * slopes[0]) / 2, w1 + (h * slopes[1]) / 2, th2 + (h * slopes[2]) / 2, w2 + (h * slopes[3]) / 2, 4);
  rates(th1 + (h * slopes[4]) / 2, w1 + (h * slopes[5]) / 2, th2 + (h * slopes[6]) / 2, w2 + (h * slopes[7]) / 2, 8);
  rates(th1 + h * slopes[8], w1 + h * slopes[9], th2 + h * slopes[10], w2 + h * slopes[11], 12);
  const before = th2;
  th1 += (h / 6) * (slopes[0] + 2 * slopes[4] + 2 * slopes[8] + slopes[12]);
  w1 += (h / 6) * (slopes[1] + 2 * slopes[5] + 2 * slopes[9] + slopes[13]);
  th2 += (h / 6) * (slopes[2] + 2 * slopes[6] + 2 * slopes[10] + slopes[14]);
  w2 += (h / 6) * (slopes[3] + 2 * slopes[7] + 2 * slopes[11] + slopes[15]);
  let turn = th2 - before;
  if (turn > Math.PI) turn -= TAU;
  else if (turn < -Math.PI) turn += TAU;
  travel += turn; // unwrapped, so whole revolutions of the outer arm can be counted
  trailX[head] = Math.sin(th1) + Math.sin(th2);
  trailY[head] = Math.cos(th1) + Math.cos(th2);
  head = (head + 1) % TRACE;
  if (trailCount < TRACE) trailCount++;
}

let width = 1;
let height = 1;
let unit = 1;
let pivotX = 0;
let pivotY = 0;
let armLength = 1;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.6, Math.min(1.4, Math.min(width / 1280, height / 720)));
  pivotX = width * (width < 900 ? 0.5 : 0.68);
  pivotY = height * (width < 900 ? 0.52 : 0.43);
  armLength = height * ARM;
}

const degrees = (radians) => {
  let value = Math.round((radians * 180) / Math.PI) % 360;
  if (value > 180) value -= 360;
  if (value < -180) value += 360;
  return `${value < 0 ? '−' : '+'}${String(Math.abs(value)).padStart(3, '0')}°`;
};

function render() {
  ctx.globalAlpha = 1;
  ctx.fillStyle = PALETTE.bg;
  ctx.fillRect(0, 0, width, height);

  // Reach of each arm, and the mount the first one hangs from.
  ctx.strokeStyle = PALETTE.guide;
  ctx.lineWidth = 1;
  ctx.setLineDash([4 * unit, 7 * unit]);
  for (let ring = 1; ring <= 2; ring++) {
    ctx.beginPath();
    ctx.arc(pivotX, pivotY, armLength * ring, 0, TAU);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.fillStyle = PALETTE.mount;
  ctx.fillRect(pivotX - 70 * unit, pivotY - 34 * unit, 140 * unit, 10 * unit);
  ctx.fillRect(pivotX - 5 * unit, pivotY - 26 * unit, 10 * unit, 26 * unit);

  // The trail, oldest slice first, each slice a little brighter than the one before it.
  const per = TRACE / SLICES;
  const oldest = (head - trailCount + TRACE) % TRACE;
  ctx.strokeStyle = PALETTE.accent;
  ctx.lineJoin = 'round';
  ctx.lineWidth = 1.8 * unit;
  ctx.globalCompositeOperation = 'lighter';
  for (let slice = 0; slice < SLICES; slice++) {
    const from = slice * per;
    if (from >= trailCount) break;
    const to = Math.min(trailCount, from + per + 1);
    ctx.globalAlpha = 0.03 + 0.8 * ((slice + 1) / SLICES) ** 2;
    ctx.beginPath();
    for (let item = from; item < to; item++) {
      const index = (oldest + item) % TRACE;
      if (item === from) ctx.moveTo(pivotX + trailX[index] * armLength, pivotY + trailY[index] * armLength);
      else ctx.lineTo(pivotX + trailX[index] * armLength, pivotY + trailY[index] * armLength);
    }
    ctx.stroke();
  }

  // Arms and bobs.
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  const x1 = pivotX + Math.sin(th1) * armLength;
  const y1 = pivotY + Math.cos(th1) * armLength;
  const x2 = x1 + Math.sin(th2) * armLength;
  const y2 = y1 + Math.cos(th2) * armLength;
  ctx.strokeStyle = PALETTE.arm;
  ctx.lineCap = 'round';
  ctx.lineWidth = 5 * unit;
  ctx.beginPath();
  ctx.moveTo(pivotX, pivotY);
  ctx.lineTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.bg;
  ctx.beginPath();
  ctx.arc(pivotX, pivotY, 9 * unit, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = PALETTE.arm;
  ctx.lineWidth = 2 * unit;
  ctx.stroke();
  ctx.fillStyle = PALETTE.arm;
  ctx.beginPath();
  ctx.arc(x1, y1, 11 * unit, 0, TAU);
  ctx.fill();
  ctx.fillStyle = PALETTE.accent;
  ctx.beginPath();
  ctx.arc(x2, y2, 13 * unit, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#fff3ec';
  ctx.beginPath();
  ctx.arc(x2, y2, 4 * unit, 0, TAU);
  ctx.fill();

  // Readouts. Energy is shown relative to the energy of the release, so it should stay at 1.
  const energy = (w1 * w1 + (w2 * w2) / 2 + w1 * w2 * Math.cos(th1 - th2) - GRAVITY * (2 * Math.cos(th1) + Math.cos(th2))) / restEnergy;
  outs[0].textContent = degrees(th1);
  outs[1].textContent = degrees(th2);
  outs[2].textContent = String(Math.floor(Math.abs(travel) / TAU)).padStart(3, '0');
  outs[3].textContent = energy.toFixed(4);
}

new ResizeObserver(layout).observe(hero);
layout();
lift(0);
for (let time = 0; time < WARMUP; time += STEP) step(STEP);

let last = 0;
let carry = 0;
let elapsed = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  carry += dt;
  elapsed += dt;
  let solves = 0;
  while (carry >= STEP && solves < 20) {
    step(STEP);
    carry -= STEP;
    solves++;
  }
  if (solves === 20) carry = 0;
  if (elapsed > RESET_SECONDS) {
    elapsed = 0;
    pose = (pose + 1) % STARTS.length;
    lift(pose);
  }
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
