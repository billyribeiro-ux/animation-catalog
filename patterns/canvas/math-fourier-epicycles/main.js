/**
 * Fourier epicycles. The target silhouette (the butterfly curve) is sampled into N points,
 * transformed once into its complex Fourier coefficients at load, and the largest
 * NEPICYCLES of them are drawn as a chain of rotating circles, biggest first. The pen rides
 * on the last circle and inks the trail; when a pass completes, the finished drawing becomes
 * a fading ghost under the next pass, so the machine never stops or blanks.
 */

// --- Tunables ---------------------------------------------------------------------------------
const N = 1200; // samples of the target silhouette
const NEPICYCLES = 44; // circles in the chain (largest Fourier terms kept)
const DRAW_SECONDS = 13; // seconds for one full pass of the pen
const FADE_SECONDS = 1.9; // seconds the previous pass takes to fade away
const TRAIL_MAX = 1600; // stored points of the current trail
const GRID_STEP = 44; // px between faint drafting-grid lines
const VIEW = 0.4; // silhouette radius as a share of the min dimension
const CENTER_X = 0.38; // silhouette centre as a share of the width
const PAPER = '#f3efe6';
const GRID = 'rgba(45, 56, 74, 0.06)';
const CONSTRUCTION = 'rgba(84, 104, 148, 0.38)';
const RADIUS_LINE = 'rgba(84, 104, 148, 0.5)';
const INK = 'rgba(38, 43, 53, 0.92)';
const GHOST_CURVE = 'rgba(38, 43, 53, 0.08)';
const ACCENT = '#b8451a';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const passReadout = document.querySelector('[data-pass]');

const TURN = Math.PI * 2;
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// Sample and normalise the butterfly curve: r = e^sin(t) - 2cos(4t) + sin((2t-pi)/24)^5.
const px = new Float64Array(N);
const py = new Float64Array(N);
{
  let sx = 0;
  let sy = 0;
  for (let i = 0; i < N; i++) {
    const th = (i / N) * TURN * 12; // twelve turns close the curve
    const r = Math.exp(Math.sin(th)) - 2 * Math.cos(4 * th) + Math.pow(Math.sin((2 * th - Math.PI) / 24), 5);
    const x = r * Math.cos(th);
    const y = -r * Math.sin(th); // canvas y grows downward
    px[i] = x;
    py[i] = y;
    sx += x;
    sy += y;
  }
  sx /= N;
  sy /= N;
  let maxR = 0;
  for (let i = 0; i < N; i++) {
    px[i] -= sx;
    py[i] -= sy;
    const m = Math.hypot(px[i], py[i]);
    if (m > maxR) maxR = m;
  }
  for (let i = 0; i < N; i++) {
    px[i] /= maxR;
    py[i] /= maxR;
  }
}

// Discrete Fourier transform of the normalised samples, with a trig lookup table.
const cosT = new Float64Array(N);
const sinT = new Float64Array(N);
for (let i = 0; i < N; i++) {
  cosT[i] = Math.cos((TURN * i) / N);
  sinT[i] = Math.sin((TURN * i) / N);
}
const all = [];
for (let k = 1; k <= N >> 1; k++) {
  let re = 0;
  let im = 0;
  for (let n = 0; n < N; n++) {
    const idx = (k * n) % N;
    const c = cosT[idx];
    const s = sinT[idx];
    re += px[n] * c + py[n] * s;
    im += py[n] * c - px[n] * s;
  }
  re /= N;
  im /= N;
  all.push({ k, re, im, mag: Math.hypot(re, im) });
}
all.sort((a, b) => b.mag - a.mag);
const chain = all.slice(0, NEPICYCLES);

const circleX = new Float64Array(NEPICYCLES + 1);
const circleY = new Float64Array(NEPICYCLES + 1);
const trail = new Float32Array(TRAIL_MAX * 2);
const ghost = new Float32Array(TRAIL_MAX * 2);
let trailHead = 0;
let trailCount = 0;
let ghostCount = 0;
let ghostAge = 1e9;
let clock = 0;

let width = 2;
let height = 2;
let cx = 1;
let cy = 1;
let viewR = 100;

function layout() {
  const w = Math.max(2, stage.clientWidth);
  const h = Math.max(2, stage.clientHeight);
  if (w === width && h === height) return;
  width = w;
  height = h;
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  cx = width * CENTER_X;
  cy = height / 2;
  viewR = Math.min(width, height) * VIEW;
  trailCount = 0;
  trailHead = 0;
  ghostCount = 0;
}

function penAt(p) {
  let x = 0;
  let y = 0;
  for (let i = 0; i < chain.length; i++) {
    const c = chain[i];
    const ph = TURN * c.k * p;
    const co = Math.cos(ph);
    const si = Math.sin(ph);
    circleX[i] = x;
    circleY[i] = y;
    x += c.re * co - c.im * si;
    y += c.re * si + c.im * co;
  }
  circleX[chain.length] = x;
  circleY[chain.length] = y;
}

function pushTrail(x, y) {
  trail[trailHead * 2] = x;
  trail[trailHead * 2 + 1] = y;
  trailHead = (trailHead + 1) % TRAIL_MAX;
  if (trailCount < TRAIL_MAX) trailCount++;
}

function strokePoints(pts, count) {
  if (!count) return;
  ctx.beginPath();
  for (let i = 0; i < count; i++) {
    const x = pts[i * 2];
    const y = pts[i * 2 + 1];
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

function render(dt) {
  layout();
  const prevClock = clock;
  clock += dt;
  const p = (clock / DRAW_SECONDS) % 1;
  penAt(p);
  const penX = cx + circleX[NEPICYCLES] * viewR;
  const penY = cy + circleY[NEPICYCLES] * viewR;

  // A pass completes whenever clock crosses a multiple of DRAW_SECONDS.
  if (Math.floor(clock / DRAW_SECONDS) !== Math.floor(prevClock / DRAW_SECONDS)) {
    ghost.set(trail.subarray(0, trailCount * 2));
    ghostCount = trailCount;
    ghostAge = 0;
    trailCount = 0;
    trailHead = 0;
  }
  ghostAge += dt;
  pushTrail(penX, penY);

  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, width, height);

  // Drafting grid.
  ctx.strokeStyle = GRID;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = GRID_STEP + 0.5; x < width; x += GRID_STEP) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
  }
  for (let y = GRID_STEP + 0.5; y < height; y += GRID_STEP) {
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }
  ctx.stroke();

  // Ghost of the finished silhouette.
  ctx.strokeStyle = GHOST_CURVE;
  ctx.beginPath();
  for (let i = 0; i < N; i++) {
    const x = cx + px[i] * viewR;
    const y = cy + py[i] * viewR;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Fading ghost of the previous pass, then the live trail.
  if (ghostCount > 0 && ghostAge < FADE_SECONDS) {
    ctx.globalAlpha = Math.max(0, 1 - ghostAge / FADE_SECONDS) * 0.4;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.3;
    strokePoints(ghost, ghostCount);
    ctx.globalAlpha = 1;
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  strokePoints(trail, trailCount);

  // Construction circles, drawn as one path.
  ctx.strokeStyle = CONSTRUCTION;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < chain.length; i++) {
    const r = chain[i].mag * viewR;
    if (r < 1) continue;
    const x = cx + circleX[i] * viewR;
    const y = cy + circleY[i] * viewR;
    ctx.moveTo(x + r, y);
    ctx.arc(x, y, r, 0, TURN);
  }
  ctx.stroke();

  // Radius lines from each circle's centre to the next.
  ctx.strokeStyle = RADIUS_LINE;
  ctx.beginPath();
  for (let i = 0; i < chain.length; i++) {
    ctx.moveTo(cx + circleX[i] * viewR, cy + circleY[i] * viewR);
    ctx.lineTo(cx + circleX[i + 1] * viewR, cy + circleY[i + 1] * viewR);
  }
  ctx.stroke();

  // Pen tip.
  ctx.fillStyle = 'rgba(184, 69, 26, 0.18)';
  ctx.beginPath();
  ctx.arc(penX, penY, 7, 0, TURN);
  ctx.fill();
  ctx.fillStyle = ACCENT;
  ctx.beginPath();
  ctx.arc(penX, penY, 2.8, 0, TURN);
  ctx.fill();

  passReadout.textContent = String(Math.round(p * 100)).padStart(3, '0');
}

layout();
penAt(0);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.12, (now - last) / 1000);
  last = now;
  render(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', layout);
